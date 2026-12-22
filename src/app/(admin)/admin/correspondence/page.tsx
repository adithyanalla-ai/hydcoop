import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Field, PageHead, Select, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { addCorrespondence } from "@/app/actions/admin";
import { fmtDate } from "@/lib/rules";
export default async function Page() {
  await requireAdmin("correspondence");
  const rows = await rpc<{ direction: string; reference: string; party: string; subject: string; at: string }[]>("admin_correspondence");
  return <div className="space-y-4"><PageHead title="Correspondence" />
    <ActionForm action={addCorrespondence} className="card space-y-3"><div className="grid gap-3 md:grid-cols-3"><Select label="Direction" name="direction" options={["Inward", "Outward"]} /><Field label="From or to" name="party" required /><Field label="Subject" name="subject" required /></div><Submit>Register</Submit></ActionForm>
    <Table head={["Reference", "Direction", "Party", "Subject", "Date"]} empty="Nothing registered." rows={rows.map((r) => [r.reference, r.direction, r.party, r.subject, fmtDate(r.at)])} /></div>;
}
