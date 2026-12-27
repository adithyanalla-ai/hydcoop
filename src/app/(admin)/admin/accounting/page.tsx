import { T } from "@/components/T";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, SectionHead, Table, Field, Select, Badge } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { saveLedgerAccount, saveBankAccount, decideBankAccount, proposeMapping, decideMapping, prepareJournal, actJournal, backfillBooks, closeYear } from "@/app/actions/finance";
import { formatINR } from "@/lib/money";
import { today } from "@/lib/finance";
import { Term } from "@/components/Term";
import { getT } from "@/lib/i18n";

interface Books {
  accounts: { id: string; code: string; name: string; type: string; money: string | null; active: boolean; test: boolean }[];
  mappings: { id: string; kind: string; component: string; debit: string; credit: string; from: string; status: string; mine: boolean }[];
  journals: { id: string; reference: string; kind: string; status: string; date: string; narration: string; fromVoucher: boolean; mine: boolean; total: number; lines: { account: string; debit: number; credit: number }[] }[];
  unbooked: number;
}
const WHAT: [string, string][] = [
  ...["contribution", "salary_recovery", "withdrawal", "adjustment"].flatMap((k) => ["share", "thrift", "voluntary", "mbf"].map((c): [string, string] => [`${k}:${c}`, `${k.replace("_", " ")} — ${c}`])),
  ...["salary_recovery", "loan_repayment"].flatMap((k) => ["loan_principal", "loan_interest"].map((c): [string, string] => [`${k}:${c}`, `${k.replace("_", " ")} — ${c.replace("_", " ")}`])),
  ["loan_disbursement:loan_principal", "loan disbursement — principal"], ["benefit_payment:benefit", "claim payment"],
];

export default async function Page() {
  const me = await requireAdmin("finance.prepare", "finance.approve", "financial.read");
  const b = await rpc<Books>("books_overview");
  const { lang } = await getT();
  const banks = await rpc<{ id: string; name: string; bank: string; last4: string; ifsc: string | null; code: string; status: string; mine: boolean }[]>("bank_account_list");
  const prepare = me.perms.includes("finance.prepare"), approve = me.perms.includes("finance.approve");
  const options = b.accounts.filter((a) => a.active).map((a): [string, string] => [a.id, `${a.code} ${a.name}`]);
  return (
    <div className="space-y-6">
      <PageHead title="Accounting" intro="Double-entry books. The Society's chart of accounts and mappings have not been confirmed, so none are built in."><Link className="btn-2" href="/admin/books"><T s="Books and registers" /></Link></PageHead>
      {b.unbooked > 0 && <div className="card flex flex-wrap items-center justify-between gap-3"><p>{b.unbooked}{" "}<T s="posted transaction(s) are not yet in the books because a mapping was missing when they were approved." /></p>{approve && <ActionForm action={backfillBooks}><Submit className="btn-2"><T s="Add them now" /></Submit></ActionForm>}</div>}
      <section><SectionHead title="Journals" term={<Term id="journal" lang={lang} />} />
        {prepare && <details className="card mb-3"><summary className="min-h-11 cursor-pointer font-bold"><T s="New receipt, payment, contra or adjustment voucher" /></summary>
          <ActionForm action={prepareJournal} className="mt-4 grid gap-3 sm:grid-cols-4">
            <input type="hidden" name="key" value={randomUUID()} />
            <Select label="Voucher type" name="kind" options={[["receipt", "Receipt"], ["payment", "Payment"], ["contra", "Contra"], ["adjustment", "Adjustment"], ["journal", "Journal"]]} />
            <Field label="Date" name="date" type="date" defaultValue={today()} max={today()} required />
            <Field label="Reference" name="sourceRef" maxLength={60} />
            <Field label="Narration" name="narration" required minLength={3} maxLength={200} />
            {[0, 1, 2, 3].map((i) => <div key={i} className="grid gap-3 sm:col-span-4 sm:grid-cols-4">
              <div className="sm:col-span-2"><Field label={`Line ${i + 1} account code`} name={`account${i}`} list="gl-codes" /></div>
              <Field label={`Line ${i + 1} debit (₹)`} name={`debit${i}`} inputMode="decimal" /><Field label={`Line ${i + 1} credit (₹)`} name={`credit${i}`} inputMode="decimal" /></div>)}
            <datalist id="gl-codes">{b.accounts.map((a) => <option key={a.id} value={a.code}>{a.name}</option>)}</datalist>
            <div className="sm:col-span-4"><Submit><T s="Send for approval" /></Submit></div>
          </ActionForm></details>}
        <Table head={["Journal", "Date", "Type", "Narration", "Entries", "Amount", "Status", "Action"]} empty="No journals yet."
          rows={b.journals.map((j) => [j.reference, j.date, j.kind, j.narration, <ul key="l" className="text-sm">{j.lines.map((l, i) => <li key={i}>{l.debit ? "Dr" : "Cr"} {l.account} {formatINR(l.debit || l.credit)}</li>)}</ul>, formatINR(j.total), <Badge key="s" value={j.status} />,
            j.status === "Pending approval" && approve && !j.mine ? <ActionForm key="a" action={actJournal} className="space-y-2"><input type="hidden" name="id" value={j.id} /><Field label="Reason (to reject)" name="reason" /><div className="flex gap-2"><Submit name="decision" value="approve"><T s="Approve" /></Submit><Submit className="btn-2" name="decision" value="reject"><T s="Reject" /></Submit></div></ActionForm>
              : j.status === "Posted" && prepare && !j.fromVoucher && j.kind !== "reversal" && j.kind !== "closing" ? <ActionForm key="a" action={actJournal} className="space-y-2"><input type="hidden" name="id" value={j.id} /><Field label="Reason" name="reason" required minLength={5} /><Submit className="btn-2" name="decision" value="reverse"><T s="Reverse" /></Submit></ActionForm> : ""])} />
      </section>
      <section><SectionHead title="Chart of accounts" term={<Term id="ledgerAccount" lang={lang} />} />
        {approve && <details className="card mb-3"><summary className="min-h-11 cursor-pointer font-bold"><T s="Add a ledger account" /></summary>
          <ActionForm action={saveLedgerAccount} className="mt-4 grid gap-3 sm:grid-cols-4">
            <Field label="Code" name="code" required maxLength={20} /><Field label="Name" name="name" required maxLength={80} />
            <Select label="Type" name="type" options={[["asset", "Asset"], ["liability", "Liability"], ["equity", "Equity"], ["income", "Income"], ["expense", "Expense"]]} />
            <Select label="Cash or bank" name="money" options={[["", "Neither"], ["cash", "Cash"], ["bank", "Bank"]]} />
            <label className="flex items-center gap-2 sm:col-span-4"><input type="checkbox" name="official" /> This is the Society&apos;s confirmed classification (leave unticked for test entries)</label>
            <div><Submit><T s="Save" /></Submit></div></ActionForm></details>}
        <Table head={["Code", "Name", "Type", "Cash or bank", "Basis"]} empty="No ledger accounts. They must be entered from the Society's own chart." rows={b.accounts.map((a) => [a.code, a.name, a.type, a.money ?? "", a.test ? "Test only" : "Confirmed"])} />
      </section>
      <section id="banks"><SectionHead title="Bank accounts" term={<Term id="bankBalance" lang={lang} />} />
        {prepare && <details className="card mb-3"><summary className="min-h-11 cursor-pointer font-bold"><T s="Add a bank account" /></summary>
          <ActionForm action={saveBankAccount} className="mt-4 grid gap-3 sm:grid-cols-3">
            <Field label="Account nickname" name="name" required minLength={3} maxLength={60} /><Field label="Bank name" name="bank" required maxLength={60} />
            <Field label="Last four digits only" name="last4" required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} /><Field label="IFSC (optional)" name="ifsc" maxLength={11} />
            <Field label="Ledger account code" name="code" required list="gl-codes" hint="A ledger account marked as bank" /><div><Submit><T s="Propose" /></Submit></div></ActionForm></details>}
        <Table head={["Account", "Bank", "Ledger account code", "Status", "Action"]} empty="No bank accounts. Transactions are not tied to an account until one is approved."
          rows={banks.map((x) => [`${x.name} (…${x.last4})`, `${x.bank}${x.ifsc ? ` · ${x.ifsc}` : ""}`, x.code, <Badge key="s" value={x.status} />,
            approve && x.status !== "Closed" ? <ActionForm key="a" action={decideBankAccount} className="flex gap-2"><input type="hidden" name="id" value={x.id} />{x.status === "Draft" && !x.mine && <Submit name="decision" value="approve"><T s="Approve" /></Submit>}<Submit className="btn-2" name="decision" value="close"><T s="Close" /></Submit></ActionForm> : ""])} />
      </section>
      <section><SectionHead title="Posting mappings" term={<Term id="postingMapping" lang={lang} />} />
        {prepare && options.length > 1 && <details className="card mb-3"><summary className="min-h-11 cursor-pointer font-bold"><T s="Propose a mapping" /></summary>
          <ActionForm action={proposeMapping} className="mt-4 grid gap-3 sm:grid-cols-4">
            <Select label="Transaction" name="what" options={WHAT} /><Select label="Debit account" name="debit" options={options} /><Select label="Credit account" name="credit" options={options} />
            <Field label="Effective from" name="from" type="date" defaultValue={today()} required /><div><Submit><T s="Propose" /></Submit></div></ActionForm></details>}
        <Table head={["Transaction", "Debit", "Credit", "From", "Status", "Action"]} empty="No mappings. Posted transactions stay out of the books until one is approved."
          rows={b.mappings.map((m) => [`${m.kind.replace("_", " ")} — ${m.component.replace("_", " ")}`, m.debit, m.credit, m.from, <Badge key="s" value={m.status} />,
            approve ? <ActionForm key="a" action={decideMapping} className="flex gap-2"><input type="hidden" name="id" value={m.id} />{m.status === "Draft" && !m.mine && <Submit name="decision" value="approve"><T s="Approve" /></Submit>}<Submit className="btn-2" name="decision" value="retire"><T s="Retire" /></Submit></ActionForm> : ""])} />
      </section>
      {approve && <details className="card"><summary className="min-h-11 cursor-pointer font-bold"><T s="Close a financial year" /></summary>
        <ActionForm action={closeYear} className="mt-4 grid gap-3 sm:grid-cols-2"><Field label="First day of the financial year" name="start" type="date" required /><Field label="Equity account code for surplus or deficit" name="surplus" required />
          <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" name="confirm" />{" "}<T s="I understand that all twelve months will be locked" /></label><div><Submit><T s="Close year" /></Submit></div></ActionForm></details>}
    </div>
  );
}
