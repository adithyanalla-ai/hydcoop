import { notFound } from "next/navigation";
import { requireMember } from "@/lib/session";
import { applicationsOf } from "@/data/queries";
import { getT } from "@/lib/i18n";
import { Badge, Facts, PageHead, Timeline } from "@/components/ui";
import { formatINR } from "@/lib/money";
import { fmtDate } from "@/lib/rules";
export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const { member } = await requireMember();
  const { t } = await getT();
  const ref = (await params).ref;
  const a = applicationsOf(member.id).find((x) => x.ref === ref);
  if (!a) notFound();
  return <div className="space-y-4"><PageHead title={`Application ${a.ref}`}><Badge value={a.stage} label={t(a.stage)} /></PageHead>
    <div className="card"><Facts items={[["Scheme", a.scheme], ["Amount", formatINR(a.amount)], ["Tenure", `${a.months} months`], ["Purpose", a.purpose], ["Sureties", a.sureties.join(", ")], ["Documents", `${a.files.length} uploaded`]]} />
      <ul className="mt-3">{a.files.map((f, i) => <li key={f}><a className="link" href={`/api/files/${f}`}>Document {i + 1}</a></li>)}</ul></div>
    <div className="card"><h2 className="mb-3 text-lg font-bold">Progress</h2><Timeline items={a.history.map((h) => ({ title: t(h.stage), meta: `${fmtDate(h.at)} · ${h.by}` }))} /></div></div>;
}
