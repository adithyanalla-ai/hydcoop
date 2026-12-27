import { T } from "@/components/T";
import { Badge, Facts, Timeline } from "./ui";
import { fmtDate } from "@/lib/rules";
import type { Grievance } from "@/data/types";

export const FIELD_LABEL: Record<string, string> = { name: "Full name", mobile: "Mobile number", address: "Address", rank: "Rank", posting: "Posting", bank: "Bank details", photo: "Member photograph", nominee_photo: "Nominee photograph" };
export function proposedText(change: Grievance["change"]) {
  if (!change) return null;
  if (change.field === "photo" || change.field === "nominee_photo") return "New photograph attached below";
  if (change.field === "bank") { const v = change.value as { name: string; ifsc: string; last4: string }; return `${v.name}, ${v.ifsc}, account ending ${v.last4}`; }
  return String(change.value);
}
/** Shared by both sides. Internal remarks are never sent to a member by the database. */
export function GrievanceView({ g }: { g: Grievance }) {
  const proposed = proposedText(g.change);
  return (
    <>
      <section className="card">
        <Facts cols="sm:grid-cols-3" items={[["Category", g.category], ["Status", <Badge key="s" value={g.status} />], ["Submitted", fmtDate(g.submitted)], ["Related record", g.related || "—"], ["Resolved on", g.resolved ? fmtDate(g.resolved) : "—"], ["Smart CBS reference", g.cbsReference || "—"]]} />
        <h2 className="mt-4 font-bold"><T s="Description" /></h2><p className="whitespace-pre-line break-words">{g.details}</p>
        {g.remarks && <><h2 className="mt-3 font-bold"><T s="Member remarks" /></h2><p className="break-words">{g.remarks}</p></>}
        {proposed && <p className="mt-3 rounded-xl bg-cloud p-3"><strong><T s="Requested correction —" />{" "}{FIELD_LABEL[g.change!.field] ?? g.change!.field}:</strong> {proposed}</p>}
        {g.resolution && <p className="mt-3 rounded-xl bg-cloud p-3"><strong><T s="Response:" /></strong> {g.resolution}</p>}
      </section>
      <section className="card"><h2 className="mb-2 font-bold"><T s="Documents and photographs" /></h2>
        {g.files.length ? <ul>{g.files.map((f) => <li key={f.id}><a className="link" href={`/api/files/${f.id}`}>{f.name}</a> <span className="text-sm text-muted"><T s="added" />{" "}{fmtDate(f.at)}</span></li>)}</ul> : <p className="text-muted"><T s="None attached." /></p>}
        <p className="mt-2 text-sm text-muted"><T s="Submitted files are kept as part of the record and cannot be replaced or removed." /></p></section>
      {g.messages.length > 0 && <section className="card space-y-3"><h2 className="font-bold"><T s="Messages" /></h2>{g.messages.map((m, i) => <div key={i} className={`rounded-xl p-3 ${m.internal ? "border border-dashed border-blue bg-cloud" : "bg-cloud"}`}><p className="text-sm text-muted">{m.author} · {fmtDate(m.at)}{m.internal ? " · Internal, not visible to the member" : ""}</p><p className="break-words">{m.body}</p></div>)}</section>}
      <section className="card"><h2 className="mb-3 font-bold"><T s="Timeline" /></h2><Timeline items={g.history.map((h) => ({ title: h.status, meta: fmtDate(h.at), note: h.remark ?? undefined }))} /></section>
    </>
  );
}
