import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Table, SectionHead } from "@/components/ui";
import { RecoveryChart } from "@/components/Charts";
import { fmtMonth } from "@/lib/rules";
export default async function Page() {
  await requireAdmin("reports");
  const r = await rpc<{ members: [string, number][]; grievances: [string, number][]; demand: { month: string; demand: number; recovered: number }[] }>("admin_reports");
  return <div className="space-y-5"><PageHead title="Reports" />
    <div className="flex flex-wrap gap-2">{[["recovery", "Demand and recovery (CSV)"], ["requests", "Requests (CSV)"], ["failed-imports", "Failed import records (CSV)"]].map(([k, l]) => <a key={k} className="btn-2" href={`/api/export/${k}`}>{l}</a>)}</div>
    {r.demand.length > 0 && <section className="card"><h2 className="mb-3 font-bold">Demand against recovery</h2><RecoveryChart data={r.demand.map((d) => ({ month: fmtMonth(d.month), Demand: d.demand / 100, Recovered: d.recovered / 100 }))} /></section>}
    <div className="grid gap-5 lg:grid-cols-2"><section><SectionHead title="Members by unit" /><Table head={["Unit", "Members"]} rows={r.members} /></section>
      <section><SectionHead title="Requests by status" /><Table head={["Status", "Count"]} empty="No requests." rows={r.grievances} /></section></div></div>;
}
