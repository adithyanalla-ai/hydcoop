import { T } from "@/components/T";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Field, PageHead, Select, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { addRegisterEntry, cancelRegisterEntry } from "@/app/actions/registry";
import { range } from "@/lib/history";
import { fmtDate } from "@/lib/rules";
import type { RegisterRow } from "@/data/types";

export default async function Page({ searchParams }: { searchParams: Promise<{ direction?: string; from?: string; to?: string; q?: string }> }) {
  await requireAdmin("correspondence");
  const f = await searchParams;
  const rows = await rpc<RegisterRow[]>("register_list", { p_direction: f.direction ?? "", ...range(f.from, f.to), p_q: f.q?.slice(0, 60) ?? "" });
  const csv = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
  return <div className="space-y-4"><PageHead title="Inward & Outward Registers" intro="Each register is numbered in sequence for the year. Entries cannot be edited or deleted; a wrong entry is cancelled with a reason." />
    <details id="add" className="card"><summary className="min-h-11 cursor-pointer text-lg font-bold"><T s="New entry" /></summary>
      <ActionForm action={addRegisterEntry}><div className="grid gap-3 md:grid-cols-3"><Select label="Register" name="direction" options={["Inward", "Outward"]} /><Field label="Date received or sent" name="date" type="date" /><Field label="From or to" name="party" required />
        <Field label="Subject" name="subject" required /><Select label="Mode" name="mode" options={["By hand", "Post", "Registered post", "Courier", "E-mail"]} /><Field label="Their letter number" name="theirReference" /><Field label="Handled by" name="handledBy" /><Field label="Remarks" name="remarks" /></div><Submit><T s="Register" /></Submit></ActionForm></details>
    <form className="card flex flex-wrap items-end gap-3"><Select label="Show" name="direction" defaultValue={f.direction} options={[["", "Both registers"], "Inward", "Outward"]} /><Field label="From" name="from" type="date" defaultValue={f.from} /><Field label="To" name="to" type="date" defaultValue={f.to} /><Field label="Search" name="q" defaultValue={f.q} /><button className="btn"><T s="Search" /></button><a className="btn-2" href={`/api/registers?${csv}`}><T s="Download CSV" /></a></form>
    <Table head={["Number", "Date", "From or to", "Subject", "Details", "Status"]} empty="Nothing registered." rows={rows.map((r) => [r.reference, fmtDate(r.date), r.party, r.subject,
      [r.mode, r.their_reference, r.handled_by, r.remarks].filter(Boolean).join(" · ") || "—",
      r.cancel_reason ? `Cancelled: ${r.cancel_reason}` : <details key="c"><summary className="link cursor-pointer"><T s="Cancel" /></summary><ActionForm action={cancelRegisterEntry}><input type="hidden" name="ref" value={r.reference} /><Field label="Reason" name="reason" required /><Submit className="btn-2"><T s="Confirm cancel" /></Submit></ActionForm></details>])} /></div>;
}
