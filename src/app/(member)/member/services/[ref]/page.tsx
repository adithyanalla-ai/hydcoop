import { notFound } from "next/navigation";
import { requireMember } from "@/lib/session";
import { requestsOf } from "@/data/queries";
import { db } from "@/data/store";
import { getT } from "@/lib/i18n";
import { Badge, Facts, PageHead, Timeline } from "@/components/ui";
import { fmtDate } from "@/lib/rules";
export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const { member } = await requireMember();
  const { t } = await getT();
  const ref = (await params).ref;
  const r = requestsOf(member.id).find((x) => x.ref === ref);
  if (!r) notFound();
  return <div className="space-y-4"><PageHead title={r.category} intro={r.ref}><Badge value={r.status} label={t(r.status)} /></PageHead>
    <div className="card"><Facts cols="sm:grid-cols-3" items={[["Submitted", fmtDate(r.submitted)], ["Assigned to", db().staff.find((s) => s.id === r.assignee)?.name ?? "Not yet assigned"], ["Final resolution", r.resolution ?? "Pending"]]} /><p className="mt-4 whitespace-pre-line">{r.details}</p>
      {r.files.map((f, i) => <a key={f} className="link mr-4" href={`/api/files/${f}`}>Attachment {i + 1}</a>)}</div>
    <div className="card"><h2 className="mb-3 text-lg font-bold">Progress</h2><Timeline items={r.history.map((h) => ({ title: t(h.status), meta: `${fmtDate(h.at)} · ${h.by}`, note: h.remark }))} /></div></div>;
}
