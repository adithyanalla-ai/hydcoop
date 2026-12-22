import { requireStaff } from "@/lib/session";
import { db } from "@/data/store";
import { Field, PageHead, Select, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { addTask, toggleTask } from "@/app/actions/staff";
import { fmtDate } from "@/lib/rules";
export default async function Page() {
  await requireStaff("tasks");
  return <div className="space-y-4"><PageHead title="Tasks" />
    <ActionForm action={addTask} className="card space-y-3"><div className="grid gap-3 md:grid-cols-3"><Field label="Task" name="title" required /><Select label="Assignee" name="assignee" options={db().staff.map((s) => s.name)} /><Field label="Due date" name="due" type="date" required /></div><Submit>Add task</Submit></ActionForm>
    <Table head={["Task", "Assignee", "Due", "Status"]} rows={db().tasks.map((t) => [t.title, t.assignee, fmtDate(t.due), <form key={t.id} action={toggleTask}><input type="hidden" name="id" value={t.id} /><button className="btn-2">{t.done ? "Done · reopen" : "Mark done"}</button></form>])} /></div>;
}
