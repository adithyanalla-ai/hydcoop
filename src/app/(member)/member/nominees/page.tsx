import { getT } from "@/lib/i18n";
import { myRecords, grievanceSetup } from "@/data/member";
import { Avatar, Badge, Facts, PageHead, Table, Empty } from "@/components/ui";
import { CorrectionLink, show, fileUrl } from "@/components/records";
import { age, fmtDate } from "@/lib/rules";

export const metadata = { title: "My Nominees" };
export default async function Page() {
  const m = (await myRecords()).member!;
  const { t } = await getT();
  const { maxNominees } = await grievanceSetup();
  const active = m.nominees.filter((n) => n.active);
  const earlier = m.nominees.filter((n) => !n.active);
  return (
    <div className="space-y-6">
      <PageHead art="nominees" title={t("My Nominees")} intro={`Visible only to you and authorised administrators. Shares total 100%, with up to ${maxNominees} nominees. Changes are made by the Society after verification.`}>
        <CorrectionLink category="Add or Replace Nominee" label={t("Add or replace a nominee")} /></PageHead>
      {!active.length && <Empty text="No nominee is recorded." />}
      <ul className="grid gap-4 lg:grid-cols-2">{active.map((n) => (
        <li key={n.id} className="card">
          <div className="mb-4 flex flex-wrap gap-4"><Avatar name={n.name} src={fileUrl(n.photoId)} className="h-32 w-24 text-2xl" />
            <div className="min-w-0 flex-1 basis-32"><h2 className="text-xl font-bold">{n.name}</h2><p className="text-muted">{n.relation}</p><p className="money text-3xl font-bold text-blue">{n.share}%</p><Badge value={n.verified ? "Verified" : "Pending"} label={t(n.verified ? "Verified" : "Not verified")} /></div></div>
          <Facts cols="sm:grid-cols-3" items={[[t("Date of birth"), show(n.dob && fmtDate(n.dob))], [t("Age"), show(n.dob ? age(n.dob, new Date()) : null)], ["Contact", show(n.phone)], ["Guardian", n.guardian || "Not applicable"], ["Nominated on", fmtDate(n.nominatedOn)], ["Address", show(n.address)]]} />
          <div className="mt-4 flex flex-wrap gap-2"><CorrectionLink category="Nominee Information Correction" related={`Nominee: ${n.name}`} label={t("Request Correction")} />
            <CorrectionLink category="Nominee Photograph Update" related={`Nominee: ${n.name}`} label={t("Request photograph update")} /></div>
        </li>))}</ul>
      {earlier.length > 0 && <section><h2 className="mb-2 text-lg font-bold">{t("Nomination history")}</h2>
        <Table head={["Nominee", "Share", "Nominated on", "Record"]} rows={earlier.map((n) => [n.name, `${n.share}%`, fmtDate(n.nominatedOn), <Badge key={n.versionId + n.id} value={n.pending ? "Pending" : "Inactive"} label={n.pending ? "Awaiting approval" : "Historical"} />])} /></section>}
    </div>
  );
}
