import { T } from "@/components/T";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Table, Field, Select, Area, Badge } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { submitClaim, actClaim, payClaim } from "@/app/actions/finance";
import { CLAIM_KINDS, today } from "@/lib/finance";
import { formatINR } from "@/lib/money";
import type { Claim } from "@/data/types";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; kind?: string }> }) {
  const me = await requireAdmin("claims.process", "claims.approve", "finance.prepare", "finance.approve");
  const q = await searchParams;
  const all = await rpc<Claim[]>("claim_list");
  const rows = all.filter((c) => (!q.status || c.status === q.status) && (!q.kind || c.kind === q.kind));
  const can = (p: string) => me.perms.includes(p);
  return (
    <div className="space-y-6">
      <PageHead title="Welfare and retirement claims" intro="Staff verify, the Manager sanctions, Accounts records the payment and a second officer posts it. No benefit is calculated automatically." />
      <form className="card grid gap-3 sm:grid-cols-3 sm:items-end">
        <Select label="Status" name="status" options={[["", "All"], ...["Submitted", "Verified", "Approved", "Paid", "Rejected"].map((x): [string, string] => [x, x])]} defaultValue={q.status ?? ""} />
        <Select label="Type" name="kind" options={[["", "All"], ...CLAIM_KINDS]} defaultValue={q.kind ?? ""} /><button className="btn"><T s="Filter" /></button>
      </form>
      {can("claims.process") && <details className="card"><summary className="min-h-11 cursor-pointer font-bold"><T s="Record a claim received on paper" /></summary>
        <ActionForm action={submitClaim} className="mt-4 grid gap-3 sm:grid-cols-3">
          <Field label="Membership number" name="memberNo" required /><Select label="Type" name="kind" options={CLAIM_KINDS} /><Field label="Amount requested (₹)" name="requested" inputMode="decimal" />
          <div className="sm:col-span-3"><Area label="Details" name="details" rows={3} required /></div><div><Submit><T s="Submit claim" /></Submit></div></ActionForm></details>}
      <Table head={["Claim", "Member", "Type", "Details", "Requested", "Sanctioned", "Status", "Next step"]} empty="No claims."
        rows={rows.map((c) => [
          <span key="r">{c.reference}<br /><span className="text-sm text-muted">{c.date}</span></span>, c.member, CLAIM_KINDS.find(([k]) => k === c.kind)?.[1] ?? c.kind,
          <span key="d">{c.details}{c.files.map((f) => <a key={f} className="link block" href={`/api/files/${f}`}><T s="Attachment" /></a>)}<span className="block text-sm text-muted">{c.history.map((h) => `${h.status} ${h.at} ${h.by ?? ""}`).join(" · ")}</span></span>,
          c.requested ? formatINR(c.requested) : "—", c.sanctioned ? formatINR(c.sanctioned) : "—", <Badge key="s" value={c.status} />,
          c.payment ? <Link key="p" className="link" href={`/admin/posting/${c.payment.id}`}>{c.payment.reference}: {c.payment.status}</Link>
            : c.status === "Approved" && can("finance.prepare") ? <ActionForm key="a" action={payClaim} className="space-y-2"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="key" value={randomUUID()} />
                <Field label="Paid on" name="paidOn" type="date" max={today()} defaultValue={today()} required /><Select label="Mode" name="mode" options={[["Bank transfer", "Bank transfer"], ["Cheque", "Cheque"], ["Cash", "Cash"]]} /><Field label="Payment reference" name="reference" required /><Submit><T s="Record payment" /></Submit></ActionForm>
            : (c.status === "Submitted" && can("claims.process")) || (c.status === "Verified" && can("claims.approve")) ? <ActionForm key="a" action={actClaim} className="space-y-2"><input type="hidden" name="id" value={c.id} />
                {c.status === "Verified" && <Field label="Sanctioned amount (₹)" name="amount" inputMode="decimal" />}<Field label="Remark" name="remark" />
                <div className="flex gap-2"><Submit name="decision" value={c.status === "Submitted" ? "verify" : "approve"}>{c.status === "Submitted" ? "Verify" : "Sanction"}</Submit><Submit className="btn-2" name="decision" value="reject"><T s="Reject" /></Submit></div></ActionForm> : "—",
        ])} />
    </div>
  );
}
