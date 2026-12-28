import { T } from "@/components/T";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Area, Badge, Facts, Field, PageHead, Select, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { attachApplicationDoc, decideApplication, verifyApplication } from "@/app/actions/registry";
import { takeApplication } from "@/app/actions/documents";
import { fmtDate } from "@/lib/rules";
import type { Application } from "@/data/types";

const KIND: Record<string, string> = { "member-photo": "Member photograph", "nominee-photo": "Nominee photograph", "signed-form": "Signed application form", identity: "Identity document", "service-proof": "Service proof", other: "Other" };
const CHECKS = [["present", "The applicant attended the office in person"], ["identity", "Original identity document seen"], ["service", "Original police service proof seen"], ["signature", "Signed the application form in front of me"]];

export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const me = await requireAdmin("members.read");
  const [a] = await rpc<Application[]>("admin_applications", { p_ref: (await params).ref.slice(0, 30) || "-" });
  if (!a) notFound();
  const write = me.perms.includes("members.write"), approve = me.perms.includes("members.approve"), open = a.status === "Submitted" || a.status === "Verified";
  return <div className="space-y-4"><PageHead title={a.name} intro={`${a.ref} · ${a.channel === "online" ? "Online" : a.channel === "scanned" ? "Scanned" : "Office"} application`} />
    <div className="flex flex-wrap items-center gap-3"><Badge value={a.accountProvisioned ? "Account Provisioned" : a.status} /><span className="text-sm text-muted">{a.assignedTo ? `Assigned to ${a.assignedTo}` : "Not assigned"}</span>
      {write && open && <ActionForm action={takeApplication}><input type="hidden" name="ref" value={a.ref} /><Submit className="btn-2"><T s="Assign to me" /></Submit></ActionForm>}</div>
    <div className="card"><Facts items={[["Employee Code", a.employeeId], ["Date of birth", fmtDate(a.dob)], ["Mobile", a.mobile], ["E-mail", a.email || "—"], ["Father's or spouse's name", a.relativeName || "—"], ["Gender", a.gender || "—"],
      ["Rank", a.rank || "—"], ["Unit", a.unit || "—"], ["General number", a.generalNo || "—"], ["Joined police", a.joined ? fmtDate(a.joined) : "—"], ["Address", a.address], ["Received", fmtDate(a.submitted)]]} /></div>
    {!!a.nominees?.length && <section className="card"><h2 className="mb-2 text-lg font-bold"><T s="Nominees stated on the application" /></h2>
      <Table head={["Name", "Relationship", "Date of birth", "Share"]} rows={a.nominees.map((n) => [n.name, n.relation || "—", n.dob || "—", n.share ? `${n.share}%` : "—"])} />
      <p className="mt-2 text-sm text-muted"><T s="These are not yet nominations. Record them under Nominees after membership is approved." /></p></section>}
    <section className="card space-y-3"><h2 className="text-lg font-bold"><T s="Documents" /></h2>
      <ul>{a.documents.map((d) => <li key={d.id}><a className="link" href={`/api/files/${d.id}`}><T s={KIND[d.kind]} />: {d.name}</a></li>)}{!a.documents.length && <li className="text-muted"><T s="No document yet." /></li>}</ul>
      {write && a.status === "Submitted" && <ActionForm action={attachApplicationDoc} className="grid gap-3 md:grid-cols-3"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="ref" value={a.ref} />
        <Select label="Kind" name="kind" defaultValue="signed-form" options={Object.entries(KIND)} /><Field label="File (PDF or image, under 4 MB)" name="document" type="file" accept="application/pdf,image/*" required /><div className="self-end"><Submit className="btn-2"><T s="Upload" /></Submit></div></ActionForm>}</section>
    {a.verifiedBy && <div className="card"><h2 className="font-bold"><T s="Physical verification" /></h2><p>{a.verifiedBy} on {fmtDate(a.verifiedAt!)}: {a.verificationNote}</p></div>}
    {write && a.status === "Submitted" && <section className="card"><h2 className="mb-2 text-lg font-bold"><T s="Record physical verification" /></h2>
      <ActionForm action={verifyApplication}><input type="hidden" name="ref" value={a.ref} />
        {CHECKS.map(([k, l]) => <label key={k} className="flex min-h-11 items-center gap-2"><input type="checkbox" name={k} className="size-5 accent-blue" /><T s={l} /></label>)}
        <Area label="Original documents seen" name="note" required /><Submit><T s="Record verification" /></Submit></ActionForm></section>}
    {approve && open && <section className="card"><h2 className="mb-2 text-lg font-bold"><T s="Decision" /></h2>
      {a.status === "Submitted" && <p className="mb-2 text-muted"><T s="Approval becomes possible after physical verification." /></p>}
      {a.status === "Verified" && !a.canDecide && <p className="mb-2 text-muted"><T s="You recorded or verified this application, so another officer must approve it." /></p>}
      <ActionForm action={decideApplication}><input type="hidden" name="ref" value={a.ref} />
        {a.status === "Verified" && a.canDecide && <Field label="New society number" name="societyNo" />}<Field label="Note (required to reject or return)" name="note" />
        <div className="flex flex-wrap gap-2">{a.status === "Verified" && a.canDecide && <Submit name="action" value="approve"><T s="Approve membership" /></Submit>}
          {a.status === "Verified" && <Submit className="btn-2" name="action" value="return"><T s="Return for re-verification" /></Submit>}<Submit className="btn-2" name="action" value="reject"><T s="Reject" /></Submit></div></ActionForm></section>}
    {a.decisionNote && <p className="card"><T s="Decision note:" />{" "}{a.decisionNote}</p>}
    {a.memberId && <p className="card flex flex-wrap gap-3"><Link className="link" href={`/admin/members/${a.memberId}`}><T s="Open member record" /></Link>{me.perms.includes("accounts.manage") && <Link className="link" href={`/admin/accounts?q=${encodeURIComponent(a.employeeId)}`}><T s="Activate online access" /></Link>}</p>}
  </div>;
}
