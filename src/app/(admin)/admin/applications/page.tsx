import { T } from "@/components/T";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, Field, PageHead, Select, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { ApplicantFields } from "@/components/ApplicantFields";
import { recordApplication } from "@/app/actions/registry";
import { fmtDate } from "@/lib/rules";
import type { Application } from "@/data/types";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; source?: string; from?: string; to?: string; officer?: string }> }) {
  const me = await requireAdmin("members.read");
  const p = await searchParams, status = p.status ?? "";
  const all = await rpc<Application[]>("admin_applications", { p_status: status });
  const officers = [...new Set(all.flatMap((a) => (a.assignedTo ? [a.assignedTo] : [])))];
  const rows = all.filter((a) => (!p.source || a.channel === p.source) && (!p.from || a.submitted >= p.from) && (!p.to || a.submitted <= p.to) && (!p.officer || a.assignedTo === p.officer));
  return <div className="space-y-4"><PageHead title="Membership Applications" intro="Every new member is verified in person at the office, then approved by a different officer." />
    <nav aria-label="Status" className="flex flex-wrap gap-2">{["", "Submitted", "Verified", "Approved", "Rejected"].map((x) => <Link key={x} className={status === x ? "btn" : "btn-2"} href={`?status=${x}`}>{x === "" ? "All" : x === "Submitted" ? "Awaiting verification" : x === "Verified" ? "Awaiting approval" : x}</Link>)}</nav>
    <form className="card grid items-end gap-3 md:grid-cols-5"><input type="hidden" name="status" value={status} />
      <Select label="Source" name="source" defaultValue={p.source ?? ""} options={[["", "All"], ["online", "Online"], ["office", "Office"], ["scanned", "Scanned"]]} />
      <Field label="Received from" name="from" type="date" defaultValue={p.from} /><Field label="Received to" name="to" type="date" defaultValue={p.to} />
      <Select label="Assigned officer" name="officer" defaultValue={p.officer ?? ""} options={[["", "Anyone"], ...officers.map((o) => [o, o] as [string, string])]} />
      <button className="btn-2"><T s="Filter" /></button></form>
    <Table head={["Reference", "Applicant", "Employee Code", "Received", "Source", "Officer", "Status"]} empty="No applications." rows={rows.map((a) => [
      <Link key="l" className="link" href={`/admin/applications/${a.ref}`}>{a.ref}</Link>, a.name, a.employeeId, fmtDate(a.submitted), a.channel === "online" ? "Online" : a.channel === "scanned" ? "Scanned" : "Office", a.assignedTo ?? "—", <Badge key="s" value={a.accountProvisioned ? "Account Provisioned" : a.status} />])} />
    {me.perms.includes("members.write") && <details id="add" className="card"><summary className="min-h-11 cursor-pointer text-lg font-bold"><T s="Record an office (paper) application" /></summary>
      <ActionForm action={recordApplication}><ApplicantFields /><Submit><T s="Record application" /></Submit></ActionForm></details>}
  </div>;
}
