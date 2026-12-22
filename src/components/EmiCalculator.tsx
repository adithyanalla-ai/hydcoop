"use client";
import { useState } from "react";
import { computeEmi } from "@/lib/emi";
import { formatINR, parsePaise } from "@/lib/money";

export function EmiCalculator({ labels, defaults = { amount: "200000", rate: "10", months: "48" }, schemes }: {
  labels: Record<"amount" | "rate" | "months" | "emi" | "principal" | "interest" | "total" | "note", string>;
  defaults?: { amount: string; rate: string; months: string }; schemes?: { name: string; rate: string; maxMonths: number }[];
}) {
  const [v, setV] = useState(defaults);
  const amount = parsePaise(v.amount), rate = parsePaise(v.rate), months = Number(v.months);
  let r = null;
  try { if (amount && rate !== null) r = computeEmi(amount, rate, months); } catch { r = null; }
  const input = (k: "amount" | "rate" | "months", id: string) => (
    <div><label className="label" htmlFor={id}>{labels[k]}</label><input id={id} inputMode="decimal" className="input money" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></div>
  );
  return (
    <div className="card grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        {schemes && <div><label className="label" htmlFor="scheme">Scheme</label><select id="scheme" className="input" onChange={(e) => { const s = schemes[Number(e.target.value)]; if (s) setV({ ...v, rate: s.rate, months: String(Math.min(months || s.maxMonths, s.maxMonths)) }); }}>{schemes.map((s, i) => <option key={s.name} value={i}>{s.name}</option>)}</select></div>}
        {input("amount", "emi-amount")}{input("rate", "emi-rate")}{input("months", "emi-months")}
      </div>
      <div className="rounded-2xl bg-ivory p-5" aria-live="polite">
        {r ? <>
          <p className="text-muted">{labels.emi}</p><p className="money text-4xl font-extrabold text-society" data-testid="emi">{formatINR(r.emi)}</p>
          <dl className="mt-4 space-y-2">{([[labels.principal, r.totalPrincipal], [labels.interest, r.totalInterest], [labels.total, r.totalRepayment]] as const).map(([k, n]) => <div key={k} className="flex justify-between gap-3 border-b border-gold/30 pb-1"><dt>{k}</dt><dd className="money font-bold">{formatINR(n)}</dd></div>)}</dl>
        </> : <p className="font-semibold text-bronze-ink">Enter an amount, a rate from 0 to 40% and a tenure from 1 to 360 months.</p>}
        <p className="mt-4 text-sm text-muted"><strong>{labels.note}</strong> Basis: monthly reducing balance; monthly rate = annual rate ÷ 12; EMI rounded up to the next rupee; the last instalment absorbs rounding. Fees and insurance are not included.</p>
      </div>
    </div>
  );
}
