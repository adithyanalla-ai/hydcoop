import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Field, PageHead, SectionHead, Empty } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { addTask, toggleTask } from "@/app/actions/admin";
import { formatINR } from "@/lib/money";
import { fmtDate } from "@/lib/rules";

interface Overview {
  members: number; active: number; retired: number; withPhoto: number; withNominees: number; pendingGrievances: number; newRequests: number; underReview: number; resolved: number;
  activeLoans: number; pendingContent: number; pendingNominations: number; lastImport: { file: string; status: string; at: string; kind: string } | null;
  money: { share: number | null; thrift: number | null; loans: number | null; asOf: string } | null;
  recent: { at: string; action: string; target: string | null; actor: string }[] | null; tasks: { id: string; title: string; due: string | null; done: boolean; assignee: string | null }[] | null;
}
export const metadata = { title: "Overview" };
interface Analytics {
  from: string; to: string; inactive: number; closed: number; withoutPhoto: number; withNominees: number; activated: number; awaitingFirstSignIn: number; suspended: number; noAccount: number;
  received: number; resolvedInPeriod: number; failedRows: number; unreconciled: number; imports: { file: string; kind: string; status: string; at: string }[]; byStatus: [string, number][];
}
const day = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const [o, a] = await Promise.all([rpc<Overview>("admin_overview"), rpc<Analytics>("admin_analytics", { p_from: day(sp.from), p_to: day(sp.to) })]);
  const can = (p: string) => me.perms.includes(p);
  const stats: [string, number, string?][] = [
    ["Total members", o.members, "/admin/members"], ["Active members", o.active, "/admin/members?status=Active"], ["Retired members", o.retired, "/admin/members?service=Retired"],
    ["Inactive members", a.inactive, "/admin/members?status=Inactive"], ["With photographs", o.members - a.withoutPhoto, "/admin/members?photo=with"], ["Without photographs", a.withoutPhoto, "/admin/members?photo=without"],
    ["With nominee records", a.withNominees, "/admin/members?nominee=with"], ["Activated accounts", a.activated, "/admin/members?account=activated"], ["Awaiting first sign-in", a.awaitingFirstSignIn, "/admin/members?account=pending"],
    ["Members without accounts", a.noAccount, "/admin/members?account=none"], ["Pending grievances", o.pendingGrievances, "/admin/grievances?view=pending"], ["New requests", o.newRequests, "/admin/grievances?view=new"],
    ["Under review", o.underReview, "/admin/grievances?view=review"], ["Resolved requests", o.resolved, "/admin/grievances?view=resolved"], ["Active loans", o.activeLoans, "/admin/loans"],
    ["Pending content approvals", o.pendingContent, "/admin/content"], ["Failed import rows", a.failedRows, "/admin/imports"], ["Unreconciled items", a.unreconciled, "/admin/imports"],
  ];
  const linkable = (h?: string) => h && (h.startsWith("/admin/grievances") ? can("grievances.manage") : h.startsWith("/admin/members") ? can("members.read") : h === "/admin/loans" ? can("loans.process") || can("loans.approve") : h === "/admin/imports" ? can("imports.stage") || can("imports.approve") : can("content.edit") || can("content.publish"));
  const actions: [string, string, string][] = [["Add member", "/admin/members#add", "members.write"], ["Review requests", "/admin/grievances?view=new", "grievances.manage"], ["Upload Smart CBS file", "/admin/imports", "imports.stage"], ["Add a notice", "/admin/content/new", "content.edit"], ["Manage Board", "/admin/board", "content.edit"]];
  return <div className="space-y-5"><PageHead title="Overview" intro="Counts come from the records in this system." />
    <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">{stats.map(([k, v, h]) => {
      const body = <><dt className="text-sm leading-snug text-muted">{k}</dt><dd className="money text-2xl font-bold text-society" data-testid={`stat-${k}`}>{v}</dd></>;
      return linkable(h) ? <Link key={k} href={h!} className="card !p-3 hover:border-society">{body}</Link> : <div key={k} className="card !p-3">{body}</div>;
    })}</dl>
    {o.money && <section><SectionHead title="Financial position" /><p className="mb-2 text-sm text-muted">From imported records as of {fmtDate(o.money.asOf)}</p>
      <dl className="grid gap-3 sm:grid-cols-3">{([["Share capital", o.money.share], ["Regular thrift", o.money.thrift], ["Loans outstanding", o.money.loans]] as const).map(([k, v]) => <div key={k} className="card !bg-ivory"><dt className="text-muted">{k}</dt><dd className="money text-2xl font-bold">{v === null ? "Not available" : formatINR(v)}</dd></div>)}</dl></section>}
    <section><SectionHead title="Quick actions" /><div className="flex flex-wrap gap-2">{actions.filter(([, , p]) => can(p)).map(([l, h]) => <Link key={l} className="btn-2" href={h}>{l}</Link>)}</div></section>
    <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
      <section className="card"><h2 className="mb-2 font-bold">Activity between two dates</h2>
      <form method="get" className="mb-3 flex flex-wrap items-end gap-2"><Field label="From" name="from" type="date" defaultValue={a.from} /><Field label="To" name="to" type="date" defaultValue={a.to} /><button className="btn-2">Show</button></form>
      <p>{a.received} request(s) received and {a.resolvedInPeriod} resolved.{a.byStatus.length > 0 && ` Received requests now stand at: ${a.byStatus.map(([k, v]) => `${k} ${v}`).join(", ")}.`}</p>
      {a.imports.length > 0 && <ul className="mt-2 text-sm text-muted">{a.imports.map((i, n) => <li key={n}>{i.file} · {i.status} · {fmtDate(i.at)}</li>)}</ul>}</section>
      <section className="card"><h2 className="mb-2 font-bold">Waiting for attention</h2><ul className="space-y-1">
        <li>{o.newRequests} new request(s) to pick up</li><li>{o.pendingNominations} nomination change(s) awaiting approval</li><li>{o.pendingContent} website item(s) awaiting approval or publication</li>
        <li>Last import: {o.lastImport ? `${o.lastImport.file} (${o.lastImport.status}, ${fmtDate(o.lastImport.at)})` : "no file has been imported"}</li></ul></section>
      {o.tasks && <section className="card"><h2 className="mb-2 font-bold">Tasks</h2>
        {o.tasks.length ? <ul>{o.tasks.map((t) => <li key={t.id} className="flex items-center justify-between gap-2 border-b border-line py-1.5"><span className={t.done ? "text-muted line-through" : ""}>{t.title}{t.due ? ` · due ${fmtDate(t.due)}` : ""}</span>
          <form action={toggleTask}><input type="hidden" name="id" value={t.id} /><button className="btn-2 !min-h-11 text-sm">{t.done ? "Reopen" : "Done"}</button></form></li>)}</ul> : <p className="text-muted">No tasks.</p>}
        <ActionForm action={addTask} className="mt-3 flex flex-wrap gap-2"><input className="input min-w-0 basis-full sm:basis-0 sm:flex-1" name="title" placeholder="New task" aria-label="New task" required /><input className="input w-44" type="date" name="due" aria-label="Due date" /><Submit className="btn-2">Add</Submit></ActionForm></section>}
    </div>
    {o.recent && <section><SectionHead title="Recent activity" href="/admin/audit-logs" link="View all" />{o.recent.length ? <ul className="card divide-y divide-line !py-1">{o.recent.map((r, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2"><span><strong>{r.action}</strong> <span className="text-muted">by {r.actor}</span></span><span className="text-sm text-muted">{fmtDate(r.at)}</span></li>)}</ul> : <Empty text="No activity yet." />}</section>}
  </div>;
}
