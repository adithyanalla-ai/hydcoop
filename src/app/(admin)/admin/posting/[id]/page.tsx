import { T } from "@/components/T";
import Link from "next/link";
import { notFound } from "next/navigation";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Table, Facts, Field, Badge, Select } from "@/components/ui";
import { chooseRoute } from "@/app/actions/finance";
import { ActionForm, Submit } from "@/components/client";
import { decideVoucher, reverseVoucher } from "@/app/actions/posting";
import { COMPONENTS } from "@/lib/posting";
import { formatINR } from "@/lib/money";

interface V { id: string; reference: string; kind: string; status: string; date: string; month: string | null; narration: string; sourceRef: string; reason: string | null; mine: boolean;
  preparedBy: string; decidedBy: string | null; reversal: string | null; total: number; count: number;
  lines: { line: number; societyNo: string; name: string; component: string; amount: number; loanRef: string | null }[] }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin("finance.prepare", "finance.approve", "financial.read");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const v = await rpc<V | null>("voucher_detail", { p_id: id });
  if (!v) notFound();
  const r = await rpc<{ channel: string | null; bankAccount: string | null; name: string | null; required: boolean; accounts: { id: string; name: string }[]; approvals: { stage: number; by: string; at: string }[]; stages: number }>("voucher_route", { p_id: id });
  const pending = v.status === "Pending approval", endorsed = r.approvals.length > 0;
  return (
    <div className="space-y-4">
      <Link href="/admin/posting" className="text-sm font-semibold text-blue underline"><T s="All transactions" /></Link>
      <PageHead title={v.reference} intro={v.narration} />
      <div className="card"><Facts items={[["Status", <Badge key="s" value={v.status} />], ["Date", v.date], ["Source reference", v.sourceRef], ["Recovery month", v.month ?? "Not applicable"],
        ["Total", formatINR(v.total)], ["Lines", v.count], ["Prepared by", v.preparedBy], ["Decided by", v.decidedBy ?? "Waiting"]]} />
        {v.reason && <p className="mt-3 text-sm"><T s="Remark:" />{" "}{v.reason}</p>}
      </div>
      <Table head={["Line", "Membership no", "Member", "Component", "Loan", "Amount"]}
        rows={v.lines.map((l) => [l.line, l.societyNo, l.name, COMPONENTS.find(([k]) => k === l.component)?.[1], l.loanRef ?? "", formatINR(l.amount)])} />
      {v.count > v.lines.length && <p className="text-sm text-muted"><T s="Showing the first" />{" "}{v.lines.length} of {v.count}{" "}<T s="lines." /></p>}
      {(r.accounts.length > 0 || r.channel) && <div className="card space-y-3"><p><strong><T s="Paid through" />:</strong> {r.channel === "cash" ? "Cash" : r.name ?? "Not chosen"}</p>
        {pending && !endorsed && r.accounts.length > 0 && v.kind !== "adjustment" && v.kind !== "reversal" && <ActionForm action={chooseRoute} className="flex flex-wrap items-end gap-3"><input type="hidden" name="id" value={v.id} />
          <Select label="Bank account or cash" name="route" options={[...r.accounts.map((a): [string, string] => [a.id, a.name]), ["cash", "Cash"]]} defaultValue={r.bankAccount ?? (r.channel === "cash" ? "cash" : undefined)} /><Submit className="btn-2"><T s="Save" /></Submit></ActionForm>}</div>}
      {r.stages > 1 && <div className="card"><p className="font-bold">{r.approvals.length} of {r.stages}{" "}<T s="approvals recorded before posting" /></p><ul>{r.approvals.map((a) => <li key={a.stage}><T s="Stage" />{" "}{a.stage}: {a.by}</li>)}</ul></div>}
      {pending && me.perms.includes("finance.approve") && (v.mine
        ? <p className="card"><T s="You prepared this, so another officer must approve it." /></p>
        : <ActionForm action={decideVoucher} className="card space-y-3">
            <input type="hidden" name="id" value={v.id} />
            <Field label="Remark (required to reject)" name="reason" maxLength={200} />
            <div className="flex flex-wrap gap-2"><Submit name="decision" value="approve"><T s="Approve and post" /></Submit><Submit className="btn-2" name="decision" value="reject"><T s="Reject" /></Submit></div>
          </ActionForm>)}
      {v.status === "Posted" && v.kind !== "reversal" && !v.reversal && me.perms.includes("finance.prepare") && (
        <ActionForm action={reverseVoucher} className="card space-y-3">
          <input type="hidden" name="id" value={v.id} /><input type="hidden" name="key" value={randomUUID()} />
          <Field label="Reason for reversal" name="reason" required minLength={5} maxLength={160} />
          <Submit className="btn-2"><T s="Request reversal" /></Submit>
        </ActionForm>
      )}
      {v.reversal && <p className="card"><T s="Reversal voucher:" />{" "}{v.reversal}</p>}
    </div>
  );
}
