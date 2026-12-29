import { T } from "@/components/T";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, Empty, PageHead } from "@/components/ui";
import { PeriodFilter } from "@/components/PeriodFilter";
import { periodQuery } from "@/lib/period";
import { chosenPeriod } from "@/lib/chosen-period";
import { RememberPeriod } from "@/components/RememberPeriod";
import { METRICS, type Row } from "@/lib/metrics";
import { formatINR } from "@/lib/money";
import { getT } from "@/lib/i18n";
import { fmtDate } from "@/lib/rules";

interface Drill { count: number; amount: number | null; unavailable: string | null; categories: string[]; accounts: string[]; statuses: string[]; rows: Row[] }
type Q = { range?: string; from?: string; to?: string; q?: string; category?: string; account?: string; status?: string; sort?: string; dir?: string; page?: string };
export const metadata = { title: "Dashboard detail" };
export default async function Page({ params, searchParams }: { params: Promise<{ metric: string }>; searchParams: Promise<Q> }) {
  await requireAdmin();
  const { t } = await getT();
  const { metric } = await params, sp = await searchParams, m = METRICS[metric];
  if (!m) notFound();
  const p = await chosenPeriod(sp), sort = sp.sort ?? "date", dir = sp.dir === "asc" ? "asc" : "desc", page = Math.max(1, Number(sp.page) || 1);
  const filters = { q: (sp.q ?? "").slice(0, 80), category: sp.category ?? "", account: sp.account ?? "", status: sp.status ?? "" };
  const d = await rpc<Drill>("admin_drill", { p_metric: metric, p_from: p.from, p_to: p.to, p_q: filters.q, p_category: filters.category, p_account: filters.account, p_status: filters.status, p_sort: sort, p_dir: dir, p_page: page });
  const base = `/admin/dashboard/${metric}`;
  const qs = (over: Record<string, string>) => { const u = new URLSearchParams(periodQuery(p)); for (const [k, v] of Object.entries({ ...filters, sort, dir, ...over })) if (v) u.set(k, v); return u.toString(); };
  const head = (label: string, key?: string) => <th key={label} className="px-3 py-2 text-left" aria-sort={key === sort ? (dir === "asc" ? "ascending" : "descending") : undefined}>{key ? <Link className="inline-block py-2.5 hover:underline" href={`${base}?${qs({ sort: key, dir: key === sort && dir === "desc" ? "asc" : "desc" })}`}>{t(label)}{key === sort ? (dir === "asc" ? " ↑" : " ↓") : ""}</Link> : t(label)}</th>;
  const has = (k: keyof Row) => d.rows.some((r) => r[k] !== null && r[k] !== "");
  const pick = (name: "category" | "account" | "status", label: string, options: string[]) => options.length > 1 && <label className="block"><span className="label">{t(label)}</span><select name={name} className="input !w-auto" defaultValue={filters[name]}><option value="">{t("All")}</option>{options.sort().map((o) => <option key={o} value={o}>{t(o)}</option>)}</select></label>;
  const pages = Math.max(1, Math.ceil(d.count / 25));
  return <div className="space-y-4">
    <Link className="link" href={`/admin/dashboard?${periodQuery(p)}`}>← {t("Back to dashboard")}</Link>
    <RememberPeriod query={periodQuery(p)} />
    <PageHead title={t(m.label)} intro={m.kind === "point" ? `${t("As of")} ${fmtDate(p.to)}` : m.kind === "period" ? `${fmtDate(p.from)} to ${fmtDate(p.to)}` : t("As recorded now")} />
    {m.kind !== "now" && <PeriodFilter p={p} action={base} extra={filters} />}
    <p className="card !py-3 text-lg" data-testid="drill-summary"><strong>{d.count}</strong> {t(d.count === 1 ? "record" : "records")}{m.money && d.amount !== null && <> · {t("total")} <strong className="money">{formatINR(d.amount, { paise: true })}</strong></>}{metric === "transactions" && <span className="block text-sm text-muted"><T s="Mixed kinds of entry are not added into one total. Posted entries cannot be edited here; corrections go through reversal." /></span>}</p>
    {d.unavailable && <p className="card text-muted"><T s="Unavailable:" />{" "}{d.unavailable}</p>}
    <form method="get" className="filters flex flex-wrap items-end gap-2">
      <input type="hidden" name="range" value={p.range} /><input type="hidden" name="from" value={p.from} /><input type="hidden" name="to" value={p.to} /><input type="hidden" name="sort" value={sort} /><input type="hidden" name="dir" value={dir} />
      <label className="block min-w-0 flex-1 basis-56"><span className="label">{t("Search name, number or reference")}</span><input className="input" name="q" defaultValue={filters.q} /></label>
      {pick("category", "Category", d.categories)}{pick("account", "Account", d.accounts)}{pick("status", "Status", d.statuses)}
      <button className="btn-2">{t("Filter")}</button>
      <a className="btn-2" href={`/api/dashboard-export?metric=${metric}&${qs({})}&format=csv`}><T s="CSV" /></a><a className="btn-2" href={`/api/dashboard-export?metric=${metric}&${qs({})}&format=xlsx`}><T s="Excel" /></a><a className="btn-2" href={`/api/dashboard-export?metric=${metric}&${qs({})}&format=pdf`}><T s="PDF" /></a>
    </form>
    {d.rows.length ? <div className="card overflow-x-auto !p-0"><table className="w-full text-sm">
      <thead><tr>{head("Name", "name")}{head("Reference", "ref")}{has("employee_code") && head("Employee Code")}{has("category") && head("Category")}{has("account") && head("Account")}{has("direction") && head("Money")}{head("Date", "date")}{has("amount") && head("Amount", "amount")}{head("Status", "status")}{has("detail") && head("Detail")}</tr></thead>
      <tbody>{d.rows.map((r) => <tr key={r.id} className="border-t border-line">
        <td className="px-3 py-2"><Link className="link" href={r.link}>{r.name}</Link>{r.society_no && <span className="block text-muted">{r.society_no}</span>}</td><td className="px-3 py-2">{r.ref}</td>
        {has("employee_code") && <td className="px-3 py-2">{r.employee_code}</td>}{has("category") && <td className="px-3 py-2">{r.category}</td>}{has("account") && <td className="px-3 py-2">{r.account}</td>}{has("direction") && <td className="px-3 py-2">{r.direction}</td>}
        <td className="whitespace-nowrap px-3 py-2">{r.on_date ? fmtDate(r.on_date) : "—"}</td>{has("amount") && <td className="money px-3 py-2 text-right">{r.amount === null ? "—" : formatINR(r.amount, { paise: true })}</td>}
        <td className="px-3 py-2">{r.status && <Badge value={r.status} />}</td>{has("detail") && <td className="px-3 py-2 text-muted">{r.detail}</td>}
      </tr>)}</tbody></table></div> : <Empty text={t("No records match.")} />}
    {pages > 1 && <nav aria-label="Pages" className="flex items-center gap-2">{page > 1 && <Link className="btn-2" href={`${base}?${qs({ page: String(page - 1) })}`}>{t("Previous")}</Link>}<span><T s="Page" />{" "}{page} of {pages}</span>{page < pages && <Link className="btn-2" href={`${base}?${qs({ page: String(page + 1) })}`}>{t("Next")}</Link>}</nav>}
  </div>;
}
