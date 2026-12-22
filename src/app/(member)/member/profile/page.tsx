import Link from "next/link";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { Avatar, Badge, Facts, PageHead, Table, Timeline } from "@/components/ui";
import { PhotoEditor } from "@/components/PhotoEditor";
import { age, duration, fmtDate, mask } from "@/lib/rules";
import { requestsOf } from "@/data/queries";

export default async function Page() {
  const { member: m } = await requireMember();
  const { t } = await getT();
  const sec = (title: string, items: [string, React.ReactNode][]) => <section className="card"><h2 className="mb-3 text-lg font-bold">{title}</h2><Facts cols="sm:grid-cols-3" items={items.map(([k, v]) => [t(k), v])} /></section>;
  const photoReqs = requestsOf(m.id).filter((r) => r.change?.kind === "photo");
  return (
    <div className="space-y-4">
      <PageHead title={t("My Profile")} intro="These are your approved records. Changes apply only after staff verification and approval."><Link className="btn" href="/member/services/new?category=Member%20profile%20correction">Request a correction</Link></PageHead>
      <section className="card flex flex-col gap-4 sm:flex-row sm:items-center"><Avatar name={m.name} src={m.photoId && `/api/files/${m.photoId}`} className="h-36 w-28 text-3xl" /><div><h2 className="text-2xl font-bold">{m.name}</h2><p className="text-muted">{m.rank} · {m.societyNo}</p><Badge value={m.status} label={t(m.status)} /></div></section>
      {sec("Personal information", [["Full name", m.name], ["Father/Husband name", m.relativeName], ["Gender", m.gender], ["Date of birth", fmtDate(m.dob)], ["Age", age(m.dob, new Date())], ["Community", m.community ?? "Not recorded"], ["Mobile number", m.mobile], ["Email", m.email], ["Residential address", m.address]])}
      {sec("Membership information", [["GL ID", m.glId], ["Society number", m.societyNo], ["Admission date", fmtDate(m.joinedSociety)], ["Membership status", m.status], ["Account status", "Activated"], ["Membership duration", duration(m.joinedSociety, new Date())]])}
      {sec("Police service information", [["Employee ID", m.employeeId], ["General number", m.generalNo], ["Police rank", m.rank], ["Place of work", m.posting], ["Current unit", m.unit], ["Police service joining date", fmtDate(m.joinedService)], ["Retirement date", fmtDate(m.retirement)], ["Remaining service", m.service === "Retired" ? "—" : duration(new Date().toISOString(), new Date(m.retirement))], ["Service status", m.service]])}
      <section className="card"><h2 className="mb-3 text-lg font-bold">Banking information</h2><Facts cols="sm:grid-cols-4" items={[["Bank", m.bank.name], ["Account number", mask(m.bank.last4)], ["IFSC", m.bank.ifsc], ["Verification", <Badge key="v" value={m.bank.verified ? "Verified" : "Pending"} />]]} /><Link className="link" href="/member/verify">Change bank details (needs a fresh one-time code)</Link></section>
      <section><h2 className="mb-2 text-lg font-bold">Documents on record</h2><Table head={["Document", "Category", "Status"]} rows={m.documents.map((d) => [d.name, d.category, <Badge key={d.name} value={d.verified ? "Verified" : "Pending"} />])} /></section>
      <section className="card"><h2 className="mb-3 text-lg font-bold">Membership history</h2><Timeline items={m.history.map((h) => ({ title: h.text, meta: fmtDate(h.date) }))} /></section>
      <section className="card" id="photo"><h2 className="mb-1 text-lg font-bold">Photograph update</h2><p className="mb-3 text-muted">Upload or take a photograph, adjust the crop, then submit it for verification.</p><PhotoEditor />
        {(photoReqs.length > 0 || m.photoHistory.length > 0) && <ul className="mt-4 text-sm text-muted">{photoReqs.map((r) => <li key={r.id}>{r.ref}: {r.status} ({fmtDate(r.submitted)})</li>)}{m.photoHistory.map((h) => <li key={h.id}>Previous photograph replaced on {fmtDate(h.at)}</li>)}</ul>}</section>
    </div>
  );
}
