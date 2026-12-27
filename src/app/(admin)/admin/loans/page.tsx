import { T } from "@/components/T";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, PageHead, SectionHead, Table, Empty, Facts, Field, Select } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { advanceLoan } from "@/app/actions/admin";
import { prepareDisbursement } from "@/app/actions/posting";
import { nextLoanStages, type LoanStage } from "@/lib/rules";
import { formatINR } from "@/lib/money";

interface R { applications: { id: string; ref: string; member: string; societyNo: string; scheme: string; amount: number; months: number; sureties: string[]; files: string[]; stage: LoanStage }[]; loans: { ref: string; member: string; amount: number; outstanding: number; closed: boolean }[] }
export default async function Page() {
  const me = await requireAdmin("loans.process", "loans.approve");
  const r = await rpc<R>("admin_loans");
  const paid = await rpc<{ applicationId: string; id: string; reference: string; status: string }[]>("disbursement_list");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return <div className="space-y-5"><PageHead title="Loans" intro="A sanctioned loan is disbursed once the payment made is recorded and a second officer approves it." />
    <section className="space-y-3"><SectionHead title="Applications" />{!r.applications.length && <Empty text="No applications." />}
      {r.applications.map((a) => {
        const voucher = paid.findLast((v) => v.applicationId === a.id);
        const allowed = nextLoanStages(a.stage).filter((to) => to !== "Disbursed" && me.perms.includes(a.stage === "Pending approval" ? "loans.approve" : "loans.process"));
        return <article key={a.id} className="card space-y-3"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-bold">{a.ref} · {a.member} <span className="text-muted">({a.societyNo})</span></h2><Badge value={a.stage} /></div>
          <Facts items={[["Scheme", a.scheme], ["Amount", formatINR(a.amount)], ["Tenure", `${a.months} months`], ["Sureties", a.sureties.join(", ") || "—"]]} />
          <div className="flex flex-wrap gap-3">{a.files.map((f, i) => <a key={f} className="link" href={`/api/files/${f}`}><T s="Document" />{" "}{i + 1}</a>)}</div>
          {allowed.length > 0 && <ActionForm action={advanceLoan} className="flex flex-wrap gap-2"><input type="hidden" name="id" value={a.id} />{allowed.map((s) => <Submit key={s} name="to" value={s} className={s === "Rejected" ? "btn-2" : "btn"}>{s === "Rejected" ? "Reject" : `Move to: ${s}`}</Submit>)}</ActionForm>}
          {voucher && <p className="text-sm"><T s="Disbursement" />{" "}{voucher.status === "Posted" ? "posted" : "awaiting approval"}: <Link className="link" href={`/admin/posting/${voucher.id}`}>{voucher.reference}</Link></p>}
          {a.stage === "Disbursed" && !voucher && <p className="text-sm font-semibold"><T s="Marked as disbursed earlier, with no loan account or payment recorded. The Society must check this application." /></p>}
          {a.stage === "Approved" && !voucher && me.perms.includes("finance.prepare") && <details><summary className="min-h-11 cursor-pointer font-semibold"><T s="Record the disbursement" /></summary>
            <ActionForm action={prepareDisbursement} className="mt-2 grid gap-3 md:grid-cols-3">
              <input type="hidden" name="application" value={a.id} /><input type="hidden" name="key" value={randomUUID()} />
              <Field label="Date paid" name="paidOn" type="date" max={today} defaultValue={today} required />
              <Select label="Paid by" name="mode" options={[["Bank transfer", "Bank transfer"], ["Cheque", "Cheque"], ["Cash", "Cash"]]} />
              <Field label="Payment reference" name="reference" required minLength={2} maxLength={60} hint="UTR, cheque or cash voucher number" />
              <p className="text-sm text-muted md:col-span-3"><T s="Record this only after the money has actually been paid. This system does not send payments." /></p>
              <div className="md:col-span-3"><Submit><T s="Send for approval" /></Submit></div>
            </ActionForm></details>}</article>;
      })}</section>
    <section><SectionHead title="Loan accounts" /><Table head={["Reference", "Member", "Sanctioned", "Outstanding", "Status"]} empty="No loan accounts." rows={r.loans.map((l) => [l.ref, l.member, formatINR(l.amount), formatINR(l.outstanding), <Badge key="s" value={l.closed ? "Closed" : "Active"} />])} /></section></div>;
}
