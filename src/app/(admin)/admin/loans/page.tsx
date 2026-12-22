import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, PageHead, SectionHead, Table, Empty, Facts } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { advanceLoan } from "@/app/actions/admin";
import { nextLoanStages, type LoanStage } from "@/lib/rules";
import { formatINR } from "@/lib/money";

interface R { applications: { id: string; ref: string; member: string; societyNo: string; scheme: string; amount: number; months: number; sureties: string[]; files: string[]; stage: LoanStage }[]; loans: { ref: string; member: string; amount: number; outstanding: number; closed: boolean }[] }
export default async function Page() {
  const me = await requireAdmin("loans.process", "loans.approve");
  const r = await rpc<R>("admin_loans");
  return <div className="space-y-5"><PageHead title="Loans" intro="Application workflow only. Sanction and ledger posting remain in Smart CBS." />
    <section className="space-y-3"><SectionHead title="Applications" />{!r.applications.length && <Empty text="No applications." />}
      {r.applications.map((a) => {
        const allowed = nextLoanStages(a.stage).filter(() => me.perms.includes(a.stage === "Pending approval" ? "loans.approve" : "loans.process"));
        return <article key={a.id} className="card space-y-3"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-bold">{a.ref} · {a.member} <span className="text-muted">({a.societyNo})</span></h2><Badge value={a.stage} /></div>
          <Facts items={[["Scheme", a.scheme], ["Amount", formatINR(a.amount)], ["Tenure", `${a.months} months`], ["Sureties", a.sureties.join(", ") || "—"]]} />
          <div className="flex flex-wrap gap-3">{a.files.map((f, i) => <a key={f} className="link" href={`/api/files/${f}`}>Document {i + 1}</a>)}</div>
          {allowed.length > 0 && <ActionForm action={advanceLoan} className="flex flex-wrap gap-2"><input type="hidden" name="id" value={a.id} />{allowed.map((s) => <Submit key={s} name="to" value={s} className={s === "Rejected" ? "btn-2" : "btn"}>{s === "Rejected" ? "Reject" : `Move to: ${s}`}</Submit>)}</ActionForm>}</article>;
      })}</section>
    <section><SectionHead title="Loan accounts" /><Table head={["Reference", "Member", "Sanctioned", "Outstanding", "Status"]} empty="No loan accounts." rows={r.loans.map((l) => [l.ref, l.member, formatINR(l.amount), formatINR(l.outstanding), <Badge key="s" value={l.closed ? "Closed" : "Active"} />])} /></section></div>;
}
