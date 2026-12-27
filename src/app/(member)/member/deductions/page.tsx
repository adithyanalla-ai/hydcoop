import { T } from "@/components/T";
import { myRecords } from "@/data/member";
import { AsOf, CorrectionLink } from "@/components/records";
import { getT } from "@/lib/i18n";
import { demandTotal, demandPending } from "@/data/queries";
import { Badge, Empty, Facts, PageHead, Table } from "@/components/ui";
import { DemandBreakdown } from "@/components/DemandBreakdown";
import { RecoveryChart } from "@/components/Charts";
import { formatINR } from "@/lib/money";
import { fmtDate, fmtMonth } from "@/lib/rules";
export default async function Page({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const data = await myRecords();
  const member = data.member!;
  const { t } = await getT();
  const all = data.demands;
  const { month } = await searchParams;
  const d = all.find((x) => x.month === month) ?? all[0];
  if (!d) return <><PageHead art="deductions" title={t("Monthly Deductions")} /><Empty text={member.demandStopped ? "Demand is stopped for this membership, so there are no monthly deductions." : "No monthly demand record is available yet."} /></>;
  return <div className="space-y-5"><PageHead art="deductions" title={t("Monthly Deductions")} intro="What was asked, what was recovered, and what is still pending." />
    <div className="flex flex-wrap items-center justify-between gap-2"><AsOf date={data.asOf} /><CorrectionLink category="Monthly Deduction Discrepancy" related={fmtMonth(d.month)} label="Report a discrepancy" /></div>
    <form method="get" className="flex gap-2"><select name="month" defaultValue={d.month} className="input max-w-56" aria-label="Month">{all.map((x) => <option key={x.month} value={x.month}>{fmtMonth(x.month)}</option>)}</select><button className="btn"><T s="Show" /></button></form>
    <section className="card"><h2 className="mb-3 text-lg font-bold">{fmtMonth(d.month)}</h2><DemandBreakdown demand={d} t={t} total={demandTotal(d)} pending={demandPending(d)} />
      <div className="mt-4"><Facts items={[["Loan instalment number", d.instalmentNo || "—"], ["Surety inward", formatINR(d.suretyInward)], ["Exceptional recoveries", formatINR(d.lines.surety + d.lines.other)], ["Last demand date", fmtDate(all[0].generated)], ["Demand stoppage", <Badge key="s" value={member.demandStopped ? "Inactive" : "Active"} label={member.demandStopped ? "Stopped" : "Not stopped"} />]]} /></div></section>
    <section className="card"><h2 className="mb-3 text-lg font-bold"><T s="Six-month view" /></h2><RecoveryChart data={[...all].reverse().map((x) => ({ month: fmtMonth(x.month), Demand: demandTotal(x) / 100, Recovered: x.recovered / 100 }))} /></section>
    <div className="flex flex-wrap gap-2">{["pdf", "xlsx", "csv"].map((f) => <a key={f} className="btn-2" href={`/api/statements/deductions?format=${f}`}><T s="Download" />{" "}{f.toUpperCase()}</a>)}</div>
    <Table head={["Month", "Demand", "Recovered", "Pending", "Adjustments"]} rows={all.map((x) => [fmtMonth(x.month), formatINR(demandTotal(x)), formatINR(x.recovered), formatINR(demandPending(x)), formatINR(x.adjustments)])} /></div>;
}
