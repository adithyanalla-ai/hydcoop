import { requireStaff } from "@/lib/session";
import { db } from "@/data/store";
import { Field, PageHead, Select, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { addCorrespondence } from "@/app/actions/staff";
import { fmtDate } from "@/lib/rules";
export default async function Page() {
  await requireStaff("correspondence");
  return <div className="space-y-4"><PageHead title="Inward and outward correspondence" />
    <ActionForm action={addCorrespondence} className="card space-y-3"><div className="grid gap-3 md:grid-cols-3"><Select label="Direction" name="dir" options={["Inward", "Outward"]} /><Field label="From or to" name="party" required /><Field label="Subject" name="subject" required /></div><Submit>Register</Submit></ActionForm>
    <Table head={["Reference", "Direction", "Party", "Subject", "Date"]} rows={db().correspondence.map((c) => [c.ref, c.dir, c.party, c.subject, fmtDate(c.date)])} /></div>;
}
