import { T } from "@/components/T";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { FinanceMetrics } from "@/components/FinanceMetrics";
import { rpc } from "@/data/rpc";
import { publicExtras } from "@/data/public";
import { PageHead, SectionHead, Empty, Badge } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { addTask, toggleTask } from "@/app/actions/admin";
import { getT } from "@/lib/i18n";
import { Figures, MonthBars, ShareBars } from "@/components/dashboard";
import { DashboardRefresh } from "@/components/DashboardRefresh";
import { PeriodFilter } from "@/components/PeriodFilter";
import { periodQuery } from "@/lib/period";
import { chosenPeriod } from "@/lib/chosen-period";
import { RememberPeriod } from "@/components/RememberPeriod";
import { isDemo, SUPABASE_URL } from "@/lib/config";
import { formatINR } from "@/lib/money";
import { fmtDate } from "@/lib/rules";
import type { Card, Row } from "@/lib/metrics";

interface Dashboard {
  from: string; to: string; today: string; generatedAt: string; importedAsOf: string | null; cards: Record<string, Card>;
  charts: { monthly?: { month: string; disbursed: number; principal: number; interest: number; demand: number; recovered: number }[]; components?: Record<string, number>; units?: { unit: string; demand: number; recovered: number }[]; schemes?: { name: string; loans: number; outstanding: number }[]; joins?: [number, number][]; byUnit?: [string, number][] };
  recent: Row[] | null; activity: { at: string; action: string; actor: string }[] | null;
}
export const metadata = { title: "Overview" };
export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  const me = await requireAdmin();
  const { t } = await getT();
  const p = await chosenPeriod(await searchParams), query = periodQuery(p);
  const [d, extras, o] = await Promise.all([rpc<Dashboard>("admin_dashboard", { p_from: p.from, p_to: p.to }), publicExtras(), rpc<{ tasks: { id: string; title: string; due: string | null; done: boolean }[] | null }>("admin_overview")]);
  const can = (x: string) => me.perms.includes(x), c = d.cards, ch = d.charts;
  const source = isDemo ? "Demonstration data built into the site. Not connected to Supabase." : extras.fictional || process.env.VERCEL_ENV === "preview" ? `Supabase staging (${new URL(SUPABASE_URL).hostname.split(".")[0]}) · fictional data` : "Supabase · live society records";
  const month = (m: string) => { const [y, mm] = m.split("-").map(Number); const end = new Date(Date.UTC(y, mm, 0)).toISOString().slice(0, 10); return `range=custom&from=${m}-01&to=${end > d.today ? d.today : end}`; };
  const efficiency = c.demand && c.demand_recovered && c.demand.amount ? Math.round((c.demand_recovered.amount! / c.demand.amount) * 1000) / 10 : null;
  const actions: [string, string, string][] = [["Add member", "/admin/members#add", "members.write"], ["Review requests", "/admin/grievances?view=new", "grievances.manage"], ["Digitise a form", "/admin/documents", "documents.process"], ["Upload Smart CBS file", "/admin/imports", "imports.stage"], ["Reports", "/admin/reports", "reports"], ["Add a notice", "/admin/content/new", "content.edit"], ["Manage Board", "/admin/board", "content.edit"]];
  const money = !!c.bal_share;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-2"><div><PageHead title={t("Overview")} /><p className="flex flex-wrap items-center gap-2 text-sm"><span className={`size-2.5 rounded-full ${isDemo ? "bg-blue" : "bg-navy"}`} aria-hidden /><span data-testid="data-source" className="min-w-0 grow basis-56 font-semibold">{t(source)}</span><span className="text-muted"><T s="· Signed in as" />{" "}{me.name} ({me.roles.join(", ")}){d.importedAsOf ? ` · Records imported up to ${fmtDate(d.importedAsOf)}` : ""}</span></p></div>
      <DashboardRefresh stamp={d.generatedAt} labels={{ updated: t("Last updated"), refresh: t("Refresh"), refreshing: t("Refreshing…"), retry: t("Retry"), offline: t("You are offline. These figures may be out of date."), stale: t("The last refresh did not finish. These figures may be out of date.") }} /></div>
    <PeriodFilter p={p} action="/admin/dashboard" /><RememberPeriod query={query} />
    {!money && <p className="card text-muted"><T s="Financial figures are shown to officers with financial access. Your role does not include it." /></p>}

    {money && <section id="financial" className="space-y-2.5"><SectionHead title={t("Financial overview")} />
      <h3 className="text-sm font-bold text-muted">{t("Balances as of")} {fmtDate(d.to)}</h3>
      <Figures big cards={c} query={query} ids={["bal_savings", "bal_share", "bal_thrift", "bal_voluntary", "bal_mbf", "loan_outstanding", "loan_interest_due"]} />
      <h3 className="pt-1 text-sm font-bold text-muted">{t("During the period")}</h3>
      <Figures big cards={c} query={query} ids={["loans_sanctioned", "loans_disbursed", "principal_recovered", "interest_recovered", "recovery", "settlements"]} />
      <Figures cards={c} query={query} ids={["loans_overdue", "loans_closed_period"]} />
    </section>}

    <section id="membership" className="space-y-2.5"><SectionHead title={t("Membership")} />
      <Figures cards={c} query={query} ids={["members", "members_active", "members_inactive", "members_serving", "members_retired", "members_new", "members_closed", "photo_with", "photo_without", "nominee_with", "nominee_without", "acct_provisioned", "acct_activated", "acct_pending", "acct_none"]} />
      <p className="text-xs text-muted"><T s="Categories overlap: a retired member can be active, and the photograph, nominee and account figures each cover all members." /></p>
      {ch.joins && <div className="grid gap-3 lg:grid-cols-2"><ShareBars title={t("Members admitted by year")} rows={ch.joins.map(([y, n]) => ({ label: String(y), value: n, text: String(n), href: c.members_new?.open ? `/admin/dashboard/members_new?range=custom&from=${y}-01-01&to=${`${y}-12-31` > d.today ? d.today : `${y}-12-31`}` : undefined }))} />
        <ShareBars title={t("Members by unit")} rows={(ch.byUnit ?? []).slice(0, 8).map(([u, n]) => ({ label: u, value: n, text: String(n) }))} /></div>}
    </section>

    {money && <section id="recovery" className="space-y-2.5"><SectionHead title={t("Monthly demand and recovery")} />
      <Figures cards={c} query={query} ids={["demand", "demand_recovered", "demand_pending", "unreconciled"]} />
      <p className="card !py-2">{t("Recovery efficiency")}: <strong className="money">{efficiency === null ? "no demand in this period" : `${efficiency}%`}</strong> <span className="text-sm text-muted"><T s="(recovered against demand ÷ demand, for demand months in the period)" /></span></p>
      <div className="grid items-start gap-3 lg:grid-cols-3">
        <div className="lg:col-span-2"><MonthBars title={t("Demand and recovery, 12 months")} series={[t("Demand"), t("Recovered")]} rows={(ch.monthly ?? []).map((m) => ({ month: m.month, values: [m.demand, m.recovered], hrefs: c.demand?.open ? [`/admin/dashboard/demand?${month(m.month)}`, `/admin/dashboard/demand_recovered?${month(m.month)}`] : [null, null] }))} /></div>
        <ShareBars title={t("Demand by component")} rows={Object.entries(ch.components ?? {}).filter(([, v]) => v).map(([k, v]) => ({ label: k, value: v, text: formatINR(v) }))} />
      </div>
      <details className="card"><summary className="cursor-pointer font-bold">{t("By unit")}</summary><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th className="text-left"><T s="Unit" /></th><th className="text-right"><T s="Demand" /></th><th className="text-right"><T s="Recovered" /></th></tr></thead>
        <tbody>{(ch.units ?? []).map((u) => <tr key={u.unit}><td>{u.unit}</td><td className="money text-right">{formatINR(u.demand)}</td><td className="money text-right">{formatINR(u.recovered)}</td></tr>)}</tbody></table></div></details>
      <p className="text-xs text-muted"><T s="Recoveries are recorded as one amount per demand, so they are not split into share, thrift or MBF. Loan principal and interest received are shown under Financial overview." /></p>
    </section>}

    {(c.loans_all || money) && <section id="loans" className="space-y-2.5"><SectionHead title={t("Loan portfolio")} />
      <Figures cards={c} query={query} ids={["loans_all", "loans_active", "loans_closed", "loan_apps_pending", "loan_apps_approved", "loans_disbursed"]} />
      {money && <div className="grid items-start gap-3 lg:grid-cols-3">
        <div className="lg:col-span-2"><MonthBars title={t("Disbursed and recovered, 12 months")} series={[t("Disbursed"), t("Principal"), t("Interest")]} rows={(ch.monthly ?? []).map((m) => ({ month: m.month, values: [m.disbursed, m.principal, m.interest], hrefs: c.loans_disbursed?.open ? [`/admin/dashboard/loans_disbursed?${month(m.month)}`, `/admin/dashboard/principal_recovered?${month(m.month)}`, `/admin/dashboard/interest_recovered?${month(m.month)}`] : [null, null, null] }))} /></div>
        <ShareBars title={t("Outstanding by loan scheme (today)")} rows={(ch.schemes ?? []).map((s) => ({ label: `${s.name} (${s.loans})`, value: s.outstanding, text: formatINR(s.outstanding), href: c.loans_active?.open ? `/admin/dashboard/loans_active?${query}&category=${encodeURIComponent(s.name)}` : undefined }))} />
      </div>}
    </section>}

    {d.recent && <section id="transactions" className="space-y-2.5"><SectionHead title={t("Recent transactions")} href={`/admin/dashboard/transactions?${query}`} link={t("Open register")} />
      {d.recent.length ? <div className="card overflow-x-auto !p-0"><table className="w-full text-sm"><thead><tr>{["Date", "Reference", "Member", "Type", "Account", "Money", "Amount", "Status"].map((h) => <th key={h} className="px-3 py-2 text-left">{h}</th>)}</tr></thead>
        <tbody>{d.recent.map((r) => <tr key={r.id} className="border-t border-line"><td className="px-3 py-2 whitespace-nowrap">{r.on_date && fmtDate(r.on_date)}</td><td className="px-3 py-2"><Link className="link" href={r.link}>{r.ref}</Link></td><td className="px-3 py-2">{r.name} · {r.society_no}</td><td className="px-3 py-2">{r.category}</td><td className="px-3 py-2">{r.account}</td><td className="px-3 py-2">{r.direction}</td><td className="money px-3 py-2 text-right">{formatINR(r.amount ?? 0, { paise: true })}</td><td className="px-3 py-2"><Badge value={r.status ?? ""} /></td></tr>)}</tbody></table></div> : <Empty text="No posted transaction in this period." />}
    </section>}

    <section id="queues" className="space-y-2.5"><SectionHead title={t("Pending approvals and work queues")} />
      <Figures cards={c} query={query} ids={["loan_apps_pending", "loan_apps_approve", "loans_to_disburse", "nomination_pending", "corrections", "content_pending"]} /></section>
    {c.app_open && <section className="space-y-2.5"><SectionHead title={t("Membership applications")} /><Figures cards={c} query={query} ids={["app_new", "app_verified", "app_open", "app_period"]} /></section>}
    {c.grv_pending && <section className="space-y-2.5"><SectionHead title={t("Grievances and service requests")} /><Figures cards={c} query={query} ids={["grv_pending", "grv_unassigned", "grv_review", "grv_period"]} /></section>}
    {c.docs_uploaded && <section className="space-y-2.5"><SectionHead title={t("Document digitisation")} /><Figures cards={c} query={query} ids={["docs_uploaded", "docs_ocr_pending", "docs_extracted", "docs_review", "docs_verification", "docs_approved", "docs_failed"]} /></section>}
    {(c.import_failed || c.unreconciled) && <section className="space-y-2.5"><SectionHead title={t("Data quality and reconciliation")} /><Figures cards={c} query={query} ids={["import_failed", "unreconciled", "photo_without", "nominee_without"]} /></section>}

    <FinanceMetrics perms={me.perms} />

    <div className="grid items-start gap-4 lg:grid-cols-2">
      {d.activity && <section className="card"><h2 className="mb-2 font-bold">{t("Recent administrative activity")}</h2>{d.activity.length ? <ul className="divide-y divide-line">{d.activity.map((r, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-1.5"><span><strong>{r.action}</strong> <span className="text-muted">by {r.actor}</span></span><span className="text-sm text-muted">{fmtDate(r.at)}</span></li>)}</ul> : <p className="text-muted"><T s="No activity yet." /></p>}<Link className="link" href="/admin/audit-logs">{t("View all")}</Link></section>}
      {o.tasks && <section className="card"><h2 className="mb-2 font-bold">{t("Tasks")}</h2>
        {o.tasks.length ? <ul>{o.tasks.map((t) => <li key={t.id} className="flex items-center justify-between gap-2 border-b border-line py-1.5"><span className={t.done ? "text-muted line-through" : ""}>{t.title}{t.due ? ` · due ${fmtDate(t.due)}` : ""}</span>
          <form action={toggleTask}><input type="hidden" name="id" value={t.id} /><button className="btn-2 !min-h-11 text-sm">{t.done ? "Reopen" : "Done"}</button></form></li>)}</ul> : <p className="text-muted"><T s="No tasks." /></p>}
        <ActionForm action={addTask} className="mt-3 flex flex-wrap gap-2"><input className="input min-w-0 basis-full sm:basis-0 sm:flex-1" name="title" placeholder="New task" aria-label="New task" required /><input className="input w-44" type="date" name="due" aria-label="Due date" /><Submit className="btn-2"><T s="Add" /></Submit></ActionForm></section>}
    </div>
    <section><SectionHead title={t("Reports and quick actions")} /><div className="flex flex-wrap gap-2">{actions.filter(([, , x]) => can(x)).map(([l, h]) => <Link key={l} className="btn-2" href={h}>{t(l)}</Link>)}</div></section>
  </div>;
}
