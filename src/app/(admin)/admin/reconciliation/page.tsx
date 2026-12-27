import { T } from "@/components/T";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Empty, Field, Select } from "@/components/ui";
import { Term } from "@/components/Term";
import { getT } from "@/lib/i18n";
import { ActionForm, Submit } from "@/components/client";
import { importStatement, actBankLine } from "@/app/actions/finance";
import { formatINR } from "@/lib/money";

interface Line { bankAccount: string | null; id: string; statement: string; date: string; description: string; reference: string; amount: number; matched: number; note: string | null; exceptionSince: string | null;
  suggestions: { reference: string; sourceRef: string; date: string; open: number; sameRef: boolean }[]; matches: { id: number; voucher: string; amount: number }[] }

export default async function Page() {
  const me = await requireAdmin("finance.prepare", "finance.approve", "financial.read");
  const lines = await rpc<Line[]>("bank_open");
  const prepare = me.perms.includes("finance.prepare");
  const { lang } = await getT();
  const banks = (await rpc<{ id: string; name: string; last4: string; status: string }[]>("bank_account_list").catch(() => [])).filter((b) => b.status === "Approved");
  return (
    <div className="space-y-5">
      <PageHead title="Bank reconciliation" intro="Matching links a statement line to a posted transaction. It never posts or changes any balance.">
        <div className="flex flex-wrap gap-2"><Link className="btn-2" href="/admin/books?report=reconciliation"><T s="Reconciliation report" /></Link><Link className="btn-2" href="/admin/books?report=payroll_recovery"><T s="Salary recovery report" /></Link><Term id="bankReconciliation" lang={lang} /></div></PageHead>
      {prepare && <details className="card"><summary className="min-h-11 cursor-pointer font-bold"><T s="Import a bank statement" /></summary>
        <ActionForm action={importStatement} className="mt-4 grid gap-3 sm:grid-cols-2"><Field label="Statement name" name="label" required minLength={3} />{banks.length > 0 && <Select label="Bank account" name="bank" options={banks.map((b): [string, string] => [b.id, `${b.name} (…${b.last4})`])} />}<Field label="CSV or Excel file" name="file" type="file" accept=".csv,.xlsx" required />
          <p className="text-sm text-muted sm:col-span-2"><T s="Columns: Date, Description, Reference, and either Amount (money out is negative) or Credit and Debit." /></p><div><Submit><T s="Import" /></Submit></div></ActionForm></details>}
      {!lines.length && <Empty text="No unmatched statement lines." />}
      {lines.map((l) => (
        <article key={l.id} className="card space-y-3">
          <div className="flex flex-wrap justify-between gap-2"><div><h2 className="font-bold">{l.date} · {l.reference || "No reference"}</h2><p className="text-muted">{l.description} · {l.statement}{l.bankAccount ? ` · ${l.bankAccount}` : ""}</p></div>
            <p className="money text-right font-bold">{formatINR(l.amount)}<span className="block text-sm font-normal text-muted"><T s="Matched" />{" "}{formatINR(l.matched)}</span></p></div>
          {l.note && <p><T s="Exception since" />{" "}{l.exceptionSince}: {l.note}</p>}
          {l.matches.map((m) => <ActionForm key={m.id} action={actBankLine} className="flex flex-wrap items-center gap-2"><input type="hidden" name="match" value={m.id} /><span>{m.voucher}: {formatINR(m.amount)}</span>{me.perms.includes("finance.approve") && <Submit className="btn-2" name="decision" value="unmatch"><T s="Remove match" /></Submit>}</ActionForm>)}
          {prepare && <>
            {l.suggestions.map((s) => <ActionForm key={s.reference} action={actBankLine} className="flex flex-wrap items-center gap-2"><input type="hidden" name="id" value={l.id} /><input type="hidden" name="voucher" value={s.reference} />
              <span><T s="Suggested" />{" "}{s.reference} ({s.date}, {formatINR(s.open)}{" "}<T s="open" />{s.sameRef ? ", same reference" : ""})</span><Submit className="btn-2" name="decision" value="match"><T s="Match" /></Submit></ActionForm>)}
            <ActionForm action={actBankLine} className="grid gap-3 sm:grid-cols-3 sm:items-end"><input type="hidden" name="id" value={l.id} /><Field label="Voucher reference" name="voucher" /><Field label="Part amount (₹, optional)" name="amount" inputMode="decimal" /><Submit className="btn-2" name="decision" value="match"><T s="Match manually" /></Submit></ActionForm>
            <ActionForm action={actBankLine} className="grid gap-3 sm:grid-cols-3 sm:items-end"><input type="hidden" name="id" value={l.id} /><div className="sm:col-span-2"><Field label="Exception note" name="note" /></div><Submit className="btn-2" name="decision" value="note"><T s="Record exception" /></Submit></ActionForm>
          </>}
        </article>
      ))}
    </div>
  );
}
