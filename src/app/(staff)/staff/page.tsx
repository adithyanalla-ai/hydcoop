import { requireStaff } from "@/lib/session";
import { db } from "@/data/store";
import { PageHead, SectionHead, Table } from "@/components/ui";
import { Stat } from "@/components/StatCard";
import { fmtDate } from "@/lib/rules";
export default async function Page() {
  await requireStaff("members.read");
  const d = db();
  return <div className="space-y-6"><PageHead title="Operations" intro="Today's queue." />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="To verify" value={d.requests.filter((r) => r.status === "Submitted").length} href="/staff/requests" />
      <Stat label="Awaiting approval" value={d.requests.filter((r) => r.status === "Verified").length} href="/staff/requests" />
      <Stat label="Open loan applications" value={d.applications.filter((a) => !["Rejected", "Closed", "Disbursed"].includes(a.stage)).length} href="/staff/loans" />
      <Stat label="Open tasks" value={d.tasks.filter((t) => !t.done).length} href="/staff/tasks" />
    </div>
    <section><SectionHead title="My tasks" href="/staff/tasks" link="All tasks" /><Table head={["Task", "Assignee", "Due"]} rows={d.tasks.filter((t) => !t.done).map((t) => [t.title, t.assignee, fmtDate(t.due)])} /></section></div>;
}
