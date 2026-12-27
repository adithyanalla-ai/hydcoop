import { T } from "@/components/T";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { bundle, grievanceSetup } from "@/data/member";
import { Avatar, Badge, Facts, PageHead, Select, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { GrievanceView } from "@/components/grievance-view";
import { fileUrl, show } from "@/components/records";
import { actOnGrievance, assignGrievance } from "@/app/actions/admin";
import { fmtDate } from "@/lib/rules";
import type { Grievance } from "@/data/types";

export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const me = await requireAdmin("grievances.manage");
  const g = await rpc<Grievance & { reviewedBy: string | null } | null>("grievance_detail", { p_ref: (await params).ref });
  if (!g) notFound();
  const data = me.perms.includes("members.read") ? await bundle(g.memberId) : null;
  const m = data?.member;
  const officers = await rpc<{ id: string; name: string }[]>("grievance_assignees");
  const financial = g.kind === "financial";
  const approver = me.perms.includes("grievances.approve") && g.reviewedBy !== me.uid;
  const open = !(await grievanceSetup()).statuses.find((s) => s.code === g.status)?.closed;
  const actions: [string, string, boolean, string?][] = [
    ["review", "Start review", ["Submitted", "Additional Information Required"].includes(g.status)],
    ["info", "Request information", g.status === "Under Review", "btn-2"],
    ["approve", g.change ? "Approve and apply correction" : "Approve", g.status === "Under Review" && approver],
    ["resolve", "Mark resolved", ["Under Review", "Approved"].includes(g.status)],
    ["reject", "Reject", ["Submitted", "Under Review", "Additional Information Required"].includes(g.status), "btn-2"],
    ["close", "Close", ["Resolved", "Rejected", "Approved"].includes(g.status), "btn-2"],
  ];
  return <div className="space-y-4"><PageHead title={g.subject} intro={g.ref}><Badge value={g.status} /></PageHead>
    {m && <section className="card flex flex-col gap-4 sm:flex-row"><Avatar name={m.name} src={fileUrl(m.photoId)} className="h-32 w-24 text-2xl" />
      <div className="flex-1"><h2 className="mb-2 font-bold"><Link className="link" href={`/admin/members/${m.id}`}>{m.name}</Link></h2>
        <Facts cols="sm:grid-cols-3" items={[["Society number", m.societyNo], ["Employee Code", show(m.employeeId)], ["General number", show(m.generalNo)], ["Rank", show(m.rank)], ["Mobile", show(m.mobile)], ["Address", show(m.address)]]} /></div></section>}
    <GrievanceView g={g} />
    {open && <ActionForm action={assignGrievance} className="card flex flex-wrap items-end gap-3"><input type="hidden" name="ref" value={g.ref} />
      <Select label="Assign to" name="user" options={officers.map((o): [string, string] => [o.id, o.name])} /><Submit className="btn-2"><T s="Assign" /></Submit></ActionForm>}
    {open && <ActionForm action={actOnGrievance} className="card space-y-3"><input type="hidden" name="ref" value={g.ref} /><h2 className="font-bold"><T s="Take action" /></h2>
      {g.assignee && <p className="text-sm text-muted"><T s="Assigned to" />{" "}{g.assignee}</p>}
      <div><label className="label" htmlFor="remark"><T s="Remarks the member will see" /></label><textarea id="remark" name="remark" className="input min-h-20" maxLength={500} /></div>
      <div><label className="label" htmlFor="internal"><T s="Internal remarks (not visible to the member)" /></label><textarea id="internal" name="internal" className="input min-h-20" maxLength={1000} /></div>
      {financial && <><p className="rounded-xl bg-cloud p-3"><T s="Financial discrepancy: reconcile it in Smart CBS first. Approving or resolving needs the reconciliation reference, and no balance is changed from this screen." /></p>
        <div><label className="label" htmlFor="cbs"><T s="Smart CBS reconciliation reference" /></label><input id="cbs" name="cbs" className="input" maxLength={80} /></div></>}
      <div className="flex flex-wrap gap-2">{actions.filter((a) => a[2]).map(([a, l, , c]) => <Submit key={a} name="action" value={a} className={c ?? "btn"}><T s={l} /></Submit>)}<Submit name="action" value="note" className="btn-2"><T s="Add remarks only" /></Submit></div>
      {g.status === "Under Review" && g.reviewedBy === me.uid && me.perms.includes("grievances.approve") && <p className="text-sm text-muted"><T s="You reviewed this request, so a different officer must approve it." /></p>}
    </ActionForm>}
    {m && m.history.length > 0 && <section><h2 className="mb-2 font-bold"><T s="Changes made to this member's records" /></h2><Table head={["Date", "Field", "Previous", "New", "By", "Approved by", "Reason"]}
      rows={[...m.history].reverse().slice(0, 15).map((h) => [fmtDate(h.date), h.field, h.old ?? "—", h.new ?? "—", h.by, h.approver ?? "—", h.reason])} /></section>}
  </div>;
}
