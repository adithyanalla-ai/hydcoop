import { T } from "@/components/T";
import { notFound } from "next/navigation";
import { myRecords } from "@/data/member";
import { getT } from "@/lib/i18n";
import { Badge, Facts, PageHead, Timeline } from "@/components/ui";
import { formatINR } from "@/lib/money";
import { fmtDate } from "@/lib/rules";
export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const data = await myRecords();
  const { t } = await getT();
  const ref = (await params).ref;
  const a = data.applications.find((x) => x.ref === ref);
  if (!a) notFound();
  return <div className="space-y-4"><PageHead title={`${t("Application")} ${a.ref}`}><Badge value={a.stage} label={t(a.stage)} /></PageHead>
    <div className="card"><Facts items={[["Scheme", a.scheme], ["Amount", formatINR(a.amount)], ["Tenure", `${a.months} months`], ["Purpose", a.purpose], ["Sureties", a.sureties.join(", ")], ["Documents", `${a.files.length} uploaded`]]} />
      <ul className="mt-3">{a.files.map((f, i) => <li key={f}><a className="link" href={`/api/files/${f}`}><T s="Document" />{" "}{i + 1}</a></li>)}</ul></div>
    <div className="card"><h2 className="mb-3 text-lg font-bold"><T s="Progress" /></h2><Timeline items={a.history.map((h) => ({ title: t(h.stage), meta: `${fmtDate(h.at)} · ${h.by}` }))} /></div></div>;
}
