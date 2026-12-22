import { requireStaff } from "@/lib/session";
import { db } from "@/data/store";
import { demandTotal, demandPending } from "@/data/queries";
import { PageHead, Table } from "@/components/ui";
import { Stat } from "@/components/StatCard";
import { formatINR, sum } from "@/lib/money";
import { fmtMonth } from "@/lib/rules";
export default async function Page({ searchParams }: { searchParams: Promise<{ month?: string; pending?: string }> }) {
  await requireStaff("demand.read");
  const months = [...new Set(db().demands.map((d) => d.month))].sort().reverse();
  const sp = await searchParams; const month = months.includes(sp.month ?? "") ? sp.month! : months[0];
  const rows = db().demands.filter((d) => d.month === month);
  return <div className="space-y-4"><PageHead title="Demand and recovery" />
    <form method="get" className="flex flex-wrap items-center gap-3"><select name="month" defaultValue={month} className="input max-w-52" aria-label="Month">{months.map((m) => <option key={m} value={m}>{fmtMonth(m)}</option>)}</select><label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="pending" defaultChecked={!!sp.pending} className="size-5" />Exceptions only</label><button className="btn">Show</button></form>
    <div className="grid gap-3 sm:grid-cols-3"><Stat label="Demand" value={formatINR(sum(rows.map(demandTotal)))} /><Stat label="Recovered" value={formatINR(sum(rows.map((d) => d.recovered)))} /><Stat label="Pending" value={formatINR(sum(rows.map(demandPending)))} /></div>
    <Table head={["Member", "Demand", "Recovered", "Pending"]} rows={rows.filter((d) => !sp.pending || demandPending(d) > 0).map((d) => { const m = db().members.find((x) => x.id === d.memberId)!; return [`${m.name} (${m.societyNo})`, formatINR(demandTotal(d)), formatINR(d.recovered), formatINR(demandPending(d))]; })} /></div>;
}
