import Link from "next/link";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { db } from "@/data/store";
import { requestsOf } from "@/data/queries";
import { Badge, PageHead, SectionHead, Table } from "@/components/ui";
import { fmtDate } from "@/lib/rules";
export default async function Page() {
  const { member } = await requireMember();
  const { t, lang } = await getT();
  const schemes = db().content.filter((c) => c.type === "welfare" && c.state === "Published");
  return <div className="space-y-6"><PageHead title={t("Welfare and Scholarships")} />
    <ul className="grid gap-3 md:grid-cols-3">{schemes.map((w) => <li key={w.id} className="card flex flex-col"><h2 className="font-bold">{lang === "te" && w.titleTe ? w.titleTe : w.title}</h2><p className="flex-1 text-muted">{w.body}</p><Link className="btn mt-3" href={`/member/services/new?category=${encodeURIComponent(w.category === "Scholarship" ? "Scholarship application" : "Welfare assistance")}`}>Apply</Link></li>)}</ul>
    <section><SectionHead title="Your applications" /><Table head={["Reference", "Type", "Submitted", "Status", "Decision"]} rows={requestsOf(member.id).filter((r) => /Welfare|Scholarship/.test(r.category)).map((r) => [<Link key="l" className="link" href={`/member/services/${r.ref}`}>{r.ref}</Link>, r.category, fmtDate(r.submitted), <Badge key="s" value={r.status} />, r.resolution ?? "Pending"])} /></section></div>;
}
