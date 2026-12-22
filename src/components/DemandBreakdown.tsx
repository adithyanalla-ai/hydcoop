import type { Demand } from "@/data/types";
import { formatINR } from "@/lib/money";

export const LINE_LABEL: Record<keyof Demand["lines"], string> = { principal: "Loan EMI principal", interest: "Loan EMI interest", share: "Share contribution", thrift: "Thrift contribution", voluntary: "Voluntary thrift", mbf: "MBF contribution", surety: "Surety recovery", entrance: "Entrance fee", other: "Other deductions" };
const COLORS = ["#086B3B", "#A96917", "#18362B", "#3f9b6c", "#D4A64A", "#8aa596", "#c58f52", "#52655C", "#b9c7bd"];

export function DemandBreakdown({ demand, total, pending, t }: { demand: Demand; total: number; pending: number; t: (s: string) => string }) {
  const lines = (Object.keys(LINE_LABEL) as (keyof Demand["lines"])[]).map((k, i) => ({ k, v: demand.lines[k], c: COLORS[i] })).filter((l) => l.v > 0);
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Total demand", total], ["Actual recovered", demand.recovered], ["Pending recovery", pending], ["Adjustments", demand.adjustments]].map(([k, v]) => (
          <div key={k as string} className="rounded-xl bg-sage p-3"><p className="text-sm text-muted">{t(k as string)}</p><p className={`money text-xl font-extrabold ${k === "Pending recovery" && (v as number) > 0 ? "text-bronze-ink" : ""}`}>{formatINR(v as number)}</p></div>
        ))}
      </div>
      {total > 0 && <div className="my-4 flex h-4 overflow-hidden rounded-full" aria-hidden>{lines.map((l) => <div key={l.k} className="grow-bar" style={{ width: `${(l.v / total) * 100}%`, background: l.c }} />)}</div>}
      <ul className="grid gap-x-8 sm:grid-cols-2">{lines.map((l) => <li key={l.k} className="flex items-center justify-between gap-3 border-b border-line py-2"><span className="flex items-center gap-2"><span className="size-3 shrink-0 rounded-sm" style={{ background: l.c }} aria-hidden />{t(LINE_LABEL[l.k])}</span><span className="money font-bold">{formatINR(l.v)}</span></li>)}</ul>
    </div>
  );
}
