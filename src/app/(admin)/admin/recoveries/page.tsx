import { T } from "@/components/T";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Table, Facts } from "@/components/ui";
import { formatINR, sum } from "@/lib/money";
import { fmtMonth } from "@/lib/rules";

interface R { month: string | null; months: string[]; rows: { societyNo: string; member: string; demand: number; recovered: number; adjustments: number }[] }
export default async function Page({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await requireAdmin("financial.read");
  const r = await rpc<R>("admin_recoveries", { p_month: (await searchParams).month ?? "" });
  const pending = (x: R["rows"][number]) => Math.max(0, x.demand - x.recovered - x.adjustments);
  return <div className="space-y-4"><PageHead title="Recoveries" intro="Monthly demand against actual recovery, as imported." />
    {r.month && <form method="get" className="flex gap-2"><select name="month" className="input max-w-56" defaultValue={r.month} aria-label="Month">{[...r.months].reverse().map((m) => <option key={m} value={m}>{fmtMonth(m)}</option>)}</select><button className="btn"><T s="Show" /></button></form>}
    {r.rows.length > 0 && <div className="card"><Facts items={[["Total demand", formatINR(sum(r.rows.map((x) => x.demand)))], ["Recovered", formatINR(sum(r.rows.map((x) => x.recovered)))], ["Pending", formatINR(sum(r.rows.map(pending)))], ["Members", r.rows.length]]} /></div>}
    <Table head={["Society no", "Member", "Demand", "Recovered", "Pending"]} empty="No demand records are available." rows={r.rows.map((x) => [x.societyNo, x.member, formatINR(x.demand), formatINR(x.recovered), formatINR(pending(x))])} /></div>;
}
