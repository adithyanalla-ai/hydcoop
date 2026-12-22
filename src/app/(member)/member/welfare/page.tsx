import Link from "next/link";
import { getT } from "@/lib/i18n";
import { myRecords } from "@/data/member";
import { published, loc } from "@/data/public";
import { Badge, Empty, PageHead, SectionHead, Table } from "@/components/ui";
import { CorrectionLink } from "@/components/records";
import { fmtDate } from "@/lib/rules";

export default async function Page() {
  const data = await myRecords();
  const { t, lang } = await getT();
  const schemes = await published("welfare");
  return <div className="space-y-6"><PageHead art="welfare" title={t("Welfare and Scholarships")}><CorrectionLink category="Welfare or Scholarship Request" label="Apply or enquire" /></PageHead>
    {schemes.length ? <ul className="grid gap-3 md:grid-cols-3">{schemes.map((w) => <li key={w.id} className="card"><h2 className="font-bold">{loc(w, lang).title}</h2><p className="text-muted">{loc(w, lang).body}</p></li>)}</ul> : <Empty text="Welfare schemes will be listed once published." />}
    <section><SectionHead title="Your applications" /><Table head={["Reference", "Subject", "Submitted", "Status", "Remarks"]} empty="No applications."
      rows={data.grievances.filter((r) => r.category === "Welfare or Scholarship Request").map((r) => [<Link key="l" className="link" href={`/member/grievances/${r.ref}`}>{r.ref}</Link>, r.subject, fmtDate(r.submitted), <Badge key="s" value={r.status} />, r.remark ?? "—"])} /></section></div>;
}
