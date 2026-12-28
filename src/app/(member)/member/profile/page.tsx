import { getT } from "@/lib/i18n";
import { myRecords, myCorrections } from "@/data/member";
import { Avatar, Badge, Facts, PageHead, Table, Timeline } from "@/components/ui";
import { show, fileUrl } from "@/components/records";
import Link from "next/link";
import { age, duration, fmtDate, mask } from "@/lib/rules";

export const metadata = { title: "My Profile" };
export default async function Page() {
  const m = (await myRecords()).member!;
  const { t } = await getT();
  const d = (v: string | null) => show(v && fmtDate(v));
  const pending = (await myCorrections()).filter((c) => c.status !== "Decided");
  const sec = (title: string, items: [string, React.ReactNode][]) => (
    <section className="card"><h2 className="mb-3 text-lg font-bold">{t(title)}</h2>
      <Facts cols="sm:grid-cols-3" items={items.map(([k, v]) => [t(k), v])} /></section>);
  return (
    <div className="space-y-4">
      <PageHead art="membership" title={t("My Profile")} intro="These are your verified records and cannot be edited here. To change something, send a correction request.">
        <Link className="btn" href="/member/profile/corrections/new">{t("Request Correction")}</Link><Link className="btn-2" href="/member/profile/corrections">{t("Correction history")}</Link></PageHead>
      {pending.length > 0 && <Link href="/member/profile/corrections" className="card flex flex-wrap items-center justify-between gap-2 !border-l-4 !border-l-blue" data-testid="pending-correction"><p className="font-semibold">{t("Waiting for the Society office")}: {pending.map((c) => c.ref).join(", ")}</p><Badge value={pending[0].status} label={t(pending[0].status)} /></Link>}
      <section className="card flex flex-col gap-4 sm:flex-row sm:items-center"><Avatar name={m.name} src={fileUrl(m.photoId)} className="h-36 w-28 text-3xl" />
        <div className="flex-1"><h2 className="text-2xl font-bold">{m.name}</h2><p className="text-muted">{m.rank} · {m.societyNo}</p><Badge value={m.status} label={t(m.status)} /></div></section>
      {sec("Personal information", [["Full name", m.name], ["Father/Husband name", show(m.relativeName)], ["Gender", show(m.gender)], ["Date of birth", d(m.dob)], ["Age", show(m.dob ? age(m.dob, new Date()) : null)]])}
      {sec("Contact information", [["Mobile number", show(m.mobile)], ["Email", show(m.email)], ["Residential address", show(m.address)]])}
      {sec("Membership information", [["GL ID", m.glId], ["Society number", m.societyNo], ["Admission date", d(m.joinedSociety)], ["Membership status", m.status], ["Membership duration", show(m.joinedSociety && duration(m.joinedSociety, new Date()))]])}
      {sec("Police service information", [["Employee Code", show(m.employeeId)], ["General number", show(m.generalNo)], ["Police rank", show(m.rank)], ["Place of work", show(m.posting)], ["Current unit", show(m.unit)], ["Police service joining date", d(m.joinedService)], ["Retirement date", d(m.retirement)], ["Remaining service", m.service === "Retired" ? "—" : show(m.retirement && duration(new Date().toISOString(), new Date(m.retirement)))], ["Service status", m.service]])}
      {sec("Banking information", [["Bank", show(m.bank?.name)], ["Account number", show(m.bank && mask(m.bank.last4))], ["IFSC", show(m.bank?.ifsc)], ["Verification", m.bank ? <Badge key="v" value={m.bank.verified ? "Verified" : "Pending"} /> : show(null)]])}
      <section><h2 className="mb-2 text-lg font-bold">{t("Documents on record")}</h2><Table head={["Document", "Category", "Status"]} empty="No documents on record." rows={m.documents.map((x) => [x.fileId ? <a key="l" className="link" href={`/api/files/${x.fileId}`}>{x.name}</a> : x.name, x.category, <Badge key={x.name} value={x.verified ? "Verified" : "Pending"} />])} /></section>
      {(m.history.length > 0 || m.photoHistory.length > 0) && <section className="card"><h2 className="mb-3 text-lg font-bold">{t("Record changes")}</h2>
        <Timeline items={[...m.photoHistory.map((h) => ({ title: "Photograph replaced", meta: fmtDate(h.at) })), ...[...m.history].reverse().map((h) => ({ title: h.text, meta: fmtDate(h.date), note: h.reason }))]} /></section>}
    </div>
  );
}
