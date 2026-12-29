import { T } from "@/components/T";
import Link from "next/link";
import { Field, Table } from "./ui";
import { formatINR } from "@/lib/money";
import { fmtDate } from "@/lib/rules";
import { filterHistory, fyLabel, fyOf, paginate, type HistoryQuery } from "@/lib/history";
import type { HistoryRow } from "@/data/types";

const money = (v: number | null) => (v === null || v === undefined ? "—" : formatINR(v));
const KEYS = ["from", "to", "q", "account", "source", "fy", "month"] as const;

function Choice({ label, name, value, options }: { label: string; name: string; value?: string; options: [string, string][] }) {
  return <label className="block"><span className="mb-1 block text-sm font-semibold">{label}</span>
    <select name={name} defaultValue={value ?? ""} className="min-h-11 w-full rounded-xl border border-line bg-white px-3"><option value=""><T s="All" /></option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
}

export function History({ rows, query, member }: { rows: HistoryRow[]; query: HistoryQuery; member?: string }) {
  const found = filterHistory(rows, query);
  const { at, pages, slice } = paginate(found, query.page);
  const params = new URLSearchParams([...KEYS.filter((k) => query[k]).map((k) => [k, query[k]!]), ...(member ? [["member", member]] : [])]);
  const link = (extra: Record<string, string>) => new URLSearchParams([...params, ...Object.entries(extra)]).toString();
  const distinct = (pick: (r: HistoryRow) => string, from = rows) => [...new Set(from.map(pick))].sort().map((v): [string, string] => [v, v]);
  const years = [...new Set(rows.map((r) => fyOf(r.date)))].sort((a, b) => b - a).map((y): [string, string] => [String(y), fyLabel(y)]);
  return <div className="space-y-4">
    <form className="filters card grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">{member && <input type="hidden" name="member" value={member} />}
      <Field label="Search" name="q" defaultValue={query.q} />
      <Choice label="Account or loan" name="account" value={query.account} options={distinct((r) => r.account, rows.filter((r) => r.source !== "Salary recovery"))} />
      <Choice label="Category" name="source" value={query.source} options={distinct((r) => r.source)} />
      <Choice label="Financial year" name="fy" value={query.fy} options={years} />
      <Field label="Month" name="month" type="month" defaultValue={query.month} />
      <Field label="From" name="from" type="date" defaultValue={query.from} />
      <Field label="To" name="to" type="date" defaultValue={query.to} />
      <div className="flex flex-wrap gap-2"><button className="btn"><T s="Show" /></button><Link className="btn-2" href={member ? `?member=${member}` : "?"}><T s="Clear" /></Link></div>
    </form>
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{found.length} of {rows.length}{" "}<T s="entries" /></p>
      <div className="flex gap-2"><a className="btn-2" href={`/api/history?${link({})}`}><T s="Download CSV" /></a><a className="btn-2" href={`/api/history?${link({ format: "pdf" })}`}><T s="Download PDF" /></a></div></div>
    <Table head={["Reference", "Recorded on", "Effective date", "Category", "Account", "Description", "Debit / Credit", "Amount", "Balance", "Status"]} primary={["Effective date", "Category", "Description", "Amount", "Status"]} empty="No transactions match these filters."
      rows={slice.map((r) => [r.id, r.recorded ? fmtDate(r.recorded) : "—", fmtDate(r.date), r.source, r.account, r.ref ? `${r.detail} · ${r.ref}` : r.detail, r.type, formatINR(r.amount), money(r.closing), r.status])} />
    {pages > 1 && <nav aria-label="Pages" className="flex items-center justify-between gap-3">
      {at > 1 ? <Link className="btn-2" href={`?${link({ page: String(at - 1) })}`}><T s="Previous" /></Link> : <span />}
      <span className="text-sm"><T s="Page" />{" "}{at} of {pages}</span>
      {at < pages ? <Link className="btn-2" href={`?${link({ page: String(at + 1) })}`}><T s="Next" /></Link> : <span />}</nav>}
    <p className="text-sm text-muted"><T s="A salary recovery and the account entries it pays for both appear, so amounts are not added together. Balances run separately for each account. Imported entries have no recording date. Transactions from before data was imported are not included." /></p></div>;
}
