import { requireStaff } from "@/lib/session";
import { db } from "@/data/store";
import { acct, demandTotal, demandPending, loanView } from "@/data/queries";
import { PageHead, SectionHead, Table } from "@/components/ui";
import { Stat } from "@/components/StatCard";
import { RecoveryChart } from "@/components/Charts";
import { formatINR, sum } from "@/lib/money";
import { fmtDate, fmtMonth } from "@/lib/rules";
/** Aggregates only: this page never names a member. */
export default async function Page() {
  await requireStaff("management.view");
  const d = db();
  const months = [...new Set(d.demands.map((x) => x.month))].sort();
  const byMonth = months.map((m) => { const r = d.demands.filter((x) => x.month === m); return { month: m, demand: sum(r.map(demandTotal)), recovered: sum(r.map((x) => x.recovered)), pending: sum(r.map(demandPending)) }; });
  const last = byMonth.at(-1)!, prev = byMonth.at(-2)!;
  const loans = d.loans.map(loanView);
  const count = (re: RegExp) => d.requests.filter((r) => re.test(r.category) && ["Submitted", "Verified"].includes(r.status)).length;
  return <div className="space-y-6"><PageHead title="Management overview" intro={`Demonstration data as of ${fmtDate(d.settings.dataAsOf)}.`} />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Total members" value={d.members.length} /><Stat label="Serving / retired" value={`${d.members.filter((m) => m.service === "Serving").length} / ${d.members.filter((m) => m.service === "Retired").length}`} />
      <Stat label="Share capital" value={formatINR(sum(d.members.map((m) => acct(m, "share"))))} /><Stat label="Thrift balances" value={formatINR(sum(d.members.map((m) => acct(m, "thrift") + acct(m, "voluntary"))))} />
      <Stat label="Loan portfolio" value={formatINR(sum(loans.map((l) => l.outstanding)))} /><Stat label="Loan applications open" value={d.applications.filter((a) => !["Rejected", "Closed", "Disbursed"].includes(a.stage)).length} />
      <Stat label={`Demand, ${fmtMonth(last.month)}`} value={formatINR(last.demand)} /><Stat label="Recovery rate" value={`${last.demand ? (Math.floor((last.recovered * 1000) / last.demand) / 10) : 0}%`} />
      <Stat label="Pending recovery" value={formatINR(last.pending)} /><Stat label="Welfare and scholarships open" value={count(/Welfare|Scholarship/)} />
      <Stat label="Settlement requests open" value={count(/settlement/)} /><Stat label="Pending approvals" value={d.requests.filter((r) => r.status === "Verified").length + d.applications.filter((a) => a.stage === "Pending approval").length} href="/staff/requests" />
    </div>
    <section className="card"><h2 className="mb-1 text-lg font-bold">Demand against recovery</h2><p className="mb-3 text-muted">Recovery changed by {formatINR(last.recovered - prev.recovered)} from {fmtMonth(prev.month)}.{last.pending > 0 ? ` ${formatINR(last.pending)} needs follow-up.` : ""}</p>
      <RecoveryChart data={byMonth.map((m) => ({ month: fmtMonth(m.month), Demand: m.demand / 100, Recovered: m.recovered / 100 }))} /></section>
    <section><SectionHead title="Service requests by category" /><Table head={["Category", "Open", "Total"]} rows={[...new Set(d.requests.map((r) => r.category))].map((c) => [c, d.requests.filter((r) => r.category === c && ["Submitted", "Verified"].includes(r.status)).length, d.requests.filter((r) => r.category === c).length])} /></section></div>;
}
