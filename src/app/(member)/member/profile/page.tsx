import { getT } from "@/lib/i18n";
import { myRecords } from "@/data/member";
import { Avatar, Badge, Facts, PageHead, Table, Timeline } from "@/components/ui";
import { CorrectionLink, show, fileUrl } from "@/components/records";
import { age, duration, fmtDate, mask } from "@/lib/rules";

export const metadata = { title: "My Profile" };
export default async function Page() {
  const m = (await myRecords()).member!;
  const { t } = await getT();
  const d = (v: string | null) => show(v && fmtDate(v));
  const sec = (title: string, category: string, items: [string, React.ReactNode][]) => (
    <section className="card"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{t(title)}</h2><CorrectionLink category={category} label={t("Request Correction")} /></div>
      <Facts cols="sm:grid-cols-3" items={items.map(([k, v]) => [t(k), v])} /></section>);
  return (
    <div className="space-y-4">
      <PageHead art="membership" title={t("My Profile")} intro="These are your verified records and cannot be edited here. To change something, send a correction request." />
      <section className="card flex flex-col gap-4 sm:flex-row sm:items-center"><Avatar name={m.name} src={fileUrl(m.photoId)} className="h-36 w-28 text-3xl" />
        <div className="flex-1"><h2 className="text-2xl font-bold">{m.name}</h2><p className="text-muted">{m.rank} · {m.societyNo}</p><Badge value={m.status} label={t(m.status)} /></div>
        <CorrectionLink category="Member Photograph Update" label={t("Request photograph update")} /></section>
      {sec("Personal information", "Personal Details Correction", [["Full name", m.name], ["Father/Husband name", show(m.relativeName)], ["Gender", show(m.gender)], ["Date of birth", d(m.dob)], ["Age", show(m.dob ? age(m.dob, new Date()) : null)]])}
      {sec("Contact information", "Mobile Number Correction", [["Mobile number", show(m.mobile)], ["Email", show(m.email)], ["Residential address", show(m.address)]])}
      <div className="flex flex-wrap gap-2"><CorrectionLink category="Address Correction" label={t("Correct address")} /></div>
      {sec("Membership information", "Membership Information Correction", [["GL ID", m.glId], ["Society number", m.societyNo], ["Admission date", d(m.joinedSociety)], ["Membership status", m.status], ["Membership duration", show(m.joinedSociety && duration(m.joinedSociety, new Date()))]])}
      {sec("Police service information", "Rank or Posting Correction", [["Employee Code", show(m.employeeId)], ["General number", show(m.generalNo)], ["Police rank", show(m.rank)], ["Place of work", show(m.posting)], ["Current unit", show(m.unit)], ["Police service joining date", d(m.joinedService)], ["Retirement date", d(m.retirement)], ["Remaining service", m.service === "Retired" ? "—" : show(m.retirement && duration(new Date().toISOString(), new Date(m.retirement)))], ["Service status", m.service]])}
      {sec("Banking information", "Bank Details Correction", [["Bank", show(m.bank?.name)], ["Account number", show(m.bank && mask(m.bank.last4))], ["IFSC", show(m.bank?.ifsc)], ["Verification", m.bank ? <Badge key="v" value={m.bank.verified ? "Verified" : "Pending"} /> : show(null)]])}
      <section><h2 className="mb-2 text-lg font-bold">{t("Documents on record")}</h2><Table head={["Document", "Category", "Status"]} empty="No documents on record." rows={m.documents.map((x) => [x.fileId ? <a key="l" className="link" href={`/api/files/${x.fileId}`}>{x.name}</a> : x.name, x.category, <Badge key={x.name} value={x.verified ? "Verified" : "Pending"} />])} /></section>
      {(m.history.length > 0 || m.photoHistory.length > 0) && <section className="card"><h2 className="mb-3 text-lg font-bold">{t("Record changes")}</h2>
        <Timeline items={[...m.photoHistory.map((h) => ({ title: "Photograph replaced", meta: fmtDate(h.at) })), ...[...m.history].reverse().map((h) => ({ title: h.text, meta: fmtDate(h.date), note: h.reason }))]} /></section>}
    </div>
  );
}
