import { T } from "@/components/T";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { grievanceSetup } from "@/data/member";
import { Badge, PageHead, Table, Field, Select } from "@/components/ui";
import { Pager, pageNo } from "@/components/admin";
import { fmtDate } from "@/lib/rules";

const VIEWS: [string, string][] = [["all", "All"], ["new", "New"], ["pending", "Pending"], ["review", "Under review"], ["info", "Information required"], ["approved", "Approved"], ["resolved", "Resolved"], ["rejected", "Rejected"], ["overdue", "Overdue"]];
interface Row { ref: string; subject: string; category: string; status: string; member: string; societyNo: string; submitted: string; due: string | null; overdue: boolean; assignee: string | null }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin("grievances.manage");
  const sp = await searchParams;
  const f = { view: VIEWS.some(([v]) => v === sp.view) ? sp.view! : "all", q: sp.q ?? "", category: sp.category ?? "", sort: sp.sort ?? "newest" };
  const page = pageNo(sp.page);
  const [r, setup] = await Promise.all([rpc<{ total: number; rows: Row[] }>("admin_grievances", { p_view: f.view, p_q: f.q, p_category: f.category, p_sort: f.sort, p_page: page }), grievanceSetup()]);
  return <div className="space-y-4"><PageHead title="Grievances & Requests" />
    <nav aria-label="Views" className="flex gap-2 overflow-x-auto pb-1">{VIEWS.map(([v, l]) => <Link key={v} className={`shrink-0 ${v === f.view ? "btn" : "btn-2"}`} aria-current={v === f.view ? "page" : undefined} href={`?${new URLSearchParams({ ...f, view: v })}`}>{l}</Link>)}</nav>
    <form method="get" role="search" className="filters card grid items-end gap-3 sm:grid-cols-4"><input type="hidden" name="view" value={f.view} />
      <Field label="Search reference, member or subject" name="q" type="search" defaultValue={f.q} />
      <Select label="Category" name="category" defaultValue={f.category} options={[["", "All categories"], ...setup.categories.map((c): [string, string] => [c.name, c.name])]} />
      <Select label="Sort by" name="sort" defaultValue={f.sort} options={[["newest", "Newest first"], ["oldest", "Oldest first"], ["due", "Due date"], ["updated", "Recently updated"]]} /><button className="btn"><T s="Apply" /></button></form>
    <Table head={["Reference", "Member", "Category", "Subject", "Submitted", "Due", "Status", "Assigned"]} empty="No requests in this view."
      rows={r.rows.map((g) => [<Link key="l" className="link" href={`/admin/grievances/${g.ref}`}>{g.ref}</Link>, `${g.member} (${g.societyNo})`, g.category, g.subject, fmtDate(g.submitted),
        g.due ? <span key="d" className={g.overdue ? "font-bold text-[#9b1c14]" : ""}>{fmtDate(g.due)}{g.overdue ? " · overdue" : ""}</span> : "—", <Badge key="s" value={g.status} />, g.assignee ?? "—"])} />
    <Pager page={page} total={r.total} size={20} params={f} /></div>;
}
