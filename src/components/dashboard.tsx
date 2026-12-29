import { T } from "@/components/T";
import Link from "next/link";
import { formatINR } from "@/lib/money";
import { METRICS, type Card } from "@/lib/metrics";
import { getT } from "@/lib/i18n";
import { Term } from "@/components/Term";
import type { TermId } from "@/lib/glossary";

/** One figure. It links to its rows only when this officer may see them. */
export async function Figure({ id, card, query }: { id: string; card: Card; query: string }) {
  const m = METRICS[id], { t, lang } = await getT();
  const term = termFor(id);
  const value = card.unavailable ? t("Unavailable") : m.money ? formatINR(card.amount ?? 0) : String(card.count ?? 0);
  const link = card.open && !card.unavailable;
  // Money scales with the width of its card, so a large figure never breaks in the middle.
  const amount = <span className={`money font-bold ${card.unavailable ? "block text-base text-muted" : m.money ? "amount text-navy" : "text-2xl text-navy"}`} data-testid={`stat-${m.label}`}>{value}</span>;
  // The link covers the whole card; the explanation button sits above it rather than inside it.
  return (
    <div className={`card @container relative !p-3 ${link ? "art-card" : ""}`}>
      <dt className="text-sm leading-snug text-muted">{t(m.label)} {term && <Term id={term} lang={lang} />}</dt>
      <dd>{link ? <Link href={`/admin/dashboard/${id}?${query}`} aria-label={`${t(m.label)}: ${value}`} className="after:absolute after:inset-0 after:rounded-xl">{amount}</Link> : amount}</dd>
      <dd className="text-xs leading-snug text-muted">{card.unavailable ? t(card.unavailable) : m.money && card.count !== undefined ? `${card.count} ${t(card.count === 1 ? "record" : "records")}${m.note ? ` · ${t(m.note)}` : ""}` : m.note && t(m.note)}</dd>
    </div>
  );
}
const TERMS: Record<string, TermId> = {
  bal_share: "shareCapital", bal_thrift: "regularThrift", bal_voluntary: "voluntaryThrift", bal_mbf: "mbf", bal_savings: "totalSavings",
  loan_outstanding: "outstandingLoan", loan_interest_due: "interestDue", loans_sanctioned: "loansSanctioned", loans_disbursed: "loansDisbursed",
  principal_recovered: "principalRecovery", interest_recovered: "interestRecovery", demand: "deductions", recovery: "deductions", demand_recovered: "deductions",
  demand_pending: "overdue", loans_overdue: "overdue", settlements: "retirementSettlement", unreconciled: "unreconciled", loan_apps_approve: "awaitingApproval",
};
const termFor = (id: string): TermId | undefined => TERMS[id];
export function Figures({ ids, cards, query, big, className = "" }: { ids: string[]; cards: Record<string, Card>; query: string; big?: boolean; className?: string }) {
  const shown = ids.filter((i) => cards[i]);
  return shown.length ? <dl className={`grid gap-2.5 ${big ? "grid-cols-[repeat(auto-fill,minmax(min(9.5rem,100%),1fr))] lg:grid-cols-3 2xl:grid-cols-6" : "grid-cols-[repeat(auto-fill,minmax(min(9.5rem,100%),1fr))] md:grid-cols-4 2xl:grid-cols-7"} ${className}`}>{shown.map((i) => <Figure key={i} id={i} card={cards[i]} query={query} />)}</dl> : null;
}

const SHADES = ["bg-blue", "bg-gold", "bg-navy"];
/** Paired bars by month, drawn with plain elements so they print, scale and can be clicked. The table below carries the same numbers for screen readers. */
export function MonthBars({ title, rows, series }: { title: string; rows: { month: string; values: number[]; hrefs: (string | null)[] }[]; series: string[] }) {
  const max = Math.max(1, ...rows.flatMap((r) => r.values));
  const name = (m: string) => new Date(m + "-01").toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
  return (
    <figure className="card">
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{title}</h3>
        <span className="flex gap-3 text-xs">{series.map((s, i) => <span key={s} className="flex items-center gap-1"><span aria-hidden className={`size-2.5 rounded-sm ${SHADES[i]}`} />{s}</span>)}</span></figcaption>
      <div className="flex h-40 items-end gap-1">{rows.map((r) => (
        <div key={r.month} className="flex h-full min-w-0 flex-1 items-end gap-px">{r.values.map((v, i) => {
          const bar = <span className={`block w-full rounded-t ${SHADES[i]}`} style={{ height: `${v ? Math.max(2, (v / max) * 100) : 0}%` }} />;
          const tip = `${series[i]}, ${name(r.month)}: ${formatINR(v)}`;
          return r.hrefs[i] && v ? <Link key={i} href={r.hrefs[i]!} title={tip} aria-label={tip} className="flex h-full flex-1 items-end hover:opacity-75">{bar}</Link> : <span key={i} title={tip} className="flex h-full flex-1 items-end">{bar}</span>;
        })}</div>))}</div>
      <div aria-hidden className="mt-1 flex gap-1 text-[10px] text-muted">{rows.map((r, i) => <span key={r.month} className={`min-w-0 flex-1 text-center leading-tight ${i % 2 ? "max-sm:invisible" : ""}`}>{name(r.month).split(" ").map((part) => <span key={part} className="flex justify-center whitespace-nowrap">{part}</span>)}</span>)}</div>
      <details className="mt-1 text-sm"><summary className="link cursor-pointer"><T s="Figures" /></summary><div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="text-left"><T s="Month" /></th>{series.map((s) => <th key={s} className="text-right">{s}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.month}><td>{name(r.month)}</td>{r.values.map((v, i) => <td key={i} className="money text-right">{formatINR(v)}</td>)}</tr>)}</tbody></table></div></details>
    </figure>
  );
}
export function ShareBars({ title, rows }: { title: string; rows: { label: string; value: number; text: string; href?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <figure className="card"><figcaption className="mb-2 font-bold">{title}</figcaption>
      {rows.length ? <ul className="space-y-1.5">{rows.map((r) => { const body = <><span className="flex justify-between gap-2 text-sm"><span className="min-w-0">{r.label}</span><span className="money shrink-0 font-semibold">{r.text}</span></span>
        <span className="block h-2 rounded-full bg-cloud"><span className="block h-2 rounded-full bg-navy" style={{ width: `${(r.value / max) * 100}%` }} /></span></>;
        return <li key={r.label}>{r.href ? <Link href={r.href} className="block hover:opacity-75">{body}</Link> : body}</li>; })}</ul> : <p className="text-muted"><T s="No records." /></p>}
    </figure>
  );
}
