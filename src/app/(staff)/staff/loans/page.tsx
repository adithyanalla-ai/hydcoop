import { requireStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { db } from "@/data/store";
import { loanView } from "@/data/queries";
import { Badge, Facts, PageHead, SectionHead, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { advanceLoan } from "@/app/actions/staff";
import { nextLoanStages } from "@/lib/rules";
import { formatINR } from "@/lib/money";
export default async function Page() {
  const { user } = await requireStaff("members.financial");
  const name = (id: string) => db().members.find((m) => m.id === id)!;
  return <div className="space-y-5"><PageHead title="Loan processing" />
    {db().applications.map((a) => <article key={a.id} className="card" data-testid={`app-${a.ref}`}><div className="mb-3 flex flex-wrap justify-between gap-2"><h2 className="font-bold">{a.ref} · {name(a.memberId).name}</h2><Badge value={a.stage} /></div>
      <Facts items={[["Scheme", a.scheme], ["Amount", formatINR(a.amount)], ["Tenure", `${a.months} months`], ["Sureties", a.sureties.join(", ")]]} />
      {a.files.map((f, i) => <a key={f} className="link mr-4" href={`/api/files/${f}`}>Document {i + 1}</a>)}
      <ActionForm action={advanceLoan} className="mt-3 flex flex-wrap items-center gap-2"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="from" value={a.stage} />
        {nextLoanStages(a.stage).filter(() => (a.stage === "Pending approval" ? can(user.role, "loans.approve") : can(user.role, "loans.process"))).map((to) => <Submit key={to} name="to" value={to} className={to === "Rejected" ? "btn-2" : "btn"}>{to === "Rejected" ? "Reject" : `Move to: ${to}`}</Submit>)}
      </ActionForm></article>)}
    <SectionHead title="Loan accounts (read-only)" />
    <Table head={["Reference", "Member", "Sanctioned", "Outstanding", "Status"]} rows={db().loans.map(loanView).map((l) => [l.ref, name(l.memberId).name, formatINR(l.amount), formatINR(l.outstanding), l.closed ? "Closed" : "Active"])} /></div>;
}
