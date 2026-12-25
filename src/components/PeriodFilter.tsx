import Link from "next/link";
import { PRESETS, type Period } from "@/lib/period";
import { fmtDate } from "@/lib/rules";

export function PeriodFilter({ p, action, extra }: { p: Period; action: string; extra?: Record<string, string> }) {
  return (
    <form method="get" action={action} className="card flex flex-wrap items-end gap-2 !p-3" aria-label="Reporting period">
      {Object.entries(extra ?? {}).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
      <label className="block"><span className="label">Period</span><select name="range" className="input !w-auto" defaultValue={p.range}>{PRESETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className="block"><span className="label">From</span><input className="input !w-40" type="date" name="from" defaultValue={p.from} /></label>
      <label className="block"><span className="label">To</span><input className="input !w-40" type="date" name="to" defaultValue={p.to} /></label>
      <button className="btn">Apply</button><Link className="btn-2" href={`${action}?range=fy`}>Reset</Link>
      <p className="basis-full text-sm text-muted">Showing {p.range === "all" ? "all records" : fmtDate(p.from)} to {fmtDate(p.to)}. Choose “Custom range” to use the From and To dates.</p>
    </form>
  );
}
