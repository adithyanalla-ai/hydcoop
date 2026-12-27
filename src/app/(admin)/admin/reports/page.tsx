import { T } from "@/components/T";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Table, SectionHead } from "@/components/ui";
import { REPORTS } from "@/lib/reports";
import { RecoveryChart } from "@/components/Charts";
import { fmtMonth } from "@/lib/rules";
export default async function Page() {
  const me = await requireAdmin("reports");
  const r = await rpc<{ members: [string, number][]; grievances: [string, number][]; demand: { month: string; demand: number; recovered: number }[] }>("admin_reports");
  return <div className="space-y-5"><PageHead title="Reports" />
    <ul className="grid gap-2 md:grid-cols-2">{REPORTS.filter((x) => !x.needs || me.perms.includes(x.needs)).map((x) => <li key={x.kind} className="card flex flex-wrap items-center justify-between gap-2 !py-3"><h2 className="font-bold">{x.label}</h2>
      <span className="flex gap-2">{(["csv", "xlsx"] as const).map((f) => <a key={f} className="btn-2" aria-label={`${x.label} as ${f}`} href={`/api/export/${x.kind}?format=${f}`}>{f.toUpperCase()}</a>)}</span></li>)}</ul>
    <p className="text-sm text-muted"><T s="Exports leave out mobile numbers, addresses, dates of birth and bank details. Each download is recorded in the audit log." /></p>
    {r.demand.length > 0 && <section className="card"><h2 className="mb-3 font-bold"><T s="Demand against recovery" /></h2><RecoveryChart data={r.demand.map((d) => ({ month: fmtMonth(d.month), Demand: d.demand / 100, Recovered: d.recovered / 100 }))} /></section>}
    <div className="grid gap-5 lg:grid-cols-2"><section><SectionHead title="Members by unit" /><Table head={["Unit", "Members"]} rows={r.members} /></section>
      <section><SectionHead title="Requests by status" /><Table head={["Status", "Count"]} empty="No requests." rows={r.grievances} /></section></div></div>;
}
