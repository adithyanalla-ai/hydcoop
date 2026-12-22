import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, PageHead, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { ApplicantFields } from "@/components/ApplicantFields";
import { recordApplication } from "@/app/actions/registry";
import { fmtDate } from "@/lib/rules";
import type { Application } from "@/data/types";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const me = await requireAdmin("members.read");
  const status = (await searchParams).status ?? "";
  const rows = await rpc<Application[]>("admin_applications", { p_status: status });
  return <div className="space-y-4"><PageHead title="Membership Applications" intro="Every new member is verified in person at the office, then approved by a different officer." />
    <nav aria-label="Status" className="flex flex-wrap gap-2">{["", "Submitted", "Verified", "Approved", "Rejected"].map((x) => <Link key={x} className={status === x ? "btn" : "btn-2"} href={`?status=${x}`}>{x === "" ? "All" : x === "Submitted" ? "Awaiting verification" : x === "Verified" ? "Awaiting approval" : x}</Link>)}</nav>
    <Table head={["Reference", "Applicant", "Employee Code", "Received", "Source", "Status"]} empty="No applications." rows={rows.map((a) => [
      <Link key="l" className="link" href={`/admin/applications/${a.ref}`}>{a.ref}</Link>, a.name, a.employeeId, fmtDate(a.submitted), a.channel === "online" ? "Online" : "Office", <Badge key="s" value={a.status} />])} />
    {me.perms.includes("members.write") && <details id="add" className="card"><summary className="min-h-11 cursor-pointer text-lg font-bold">Record an office (paper) application</summary>
      <ActionForm action={recordApplication}><ApplicantFields /><Submit>Record application</Submit></ActionForm></details>}
  </div>;
}
