import Link from "next/link";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { requestsOf } from "@/data/queries";
import { CATEGORIES } from "@/data/categories";
import { Badge, PageHead, SectionHead, Table } from "@/components/ui";
import { fmtDate } from "@/lib/rules";
export default async function Page() {
  const { member } = await requireMember();
  const { t } = await getT();
  const extra = [["New loan application", "/member/loans/apply"], ["Official forms", "/downloads"], ["Digital Member ID", "/member/id-card"]];
  return <div className="space-y-6"><PageHead title="Services Centre" intro="Every request gets a reference number and a progress trail." />
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[...extra, ...CATEGORIES.map((c) => [c, c === "Photograph update" ? "/member/profile#photo" : c === "Nominee addition or correction" ? "/member/nominees#form" : c === "Bank details update" ? "/member/verify" : `/member/services/new?category=${encodeURIComponent(c)}`])].map(([l, h]) => <li key={l}><Link href={h} className="card flex h-full min-h-20 items-center !p-4 font-bold hover:border-society">{t(l)}</Link></li>)}</ul>
    <section><SectionHead title={t("Applications and requests")} /><Table head={["Reference", "Category", "Submitted", "Status", ""]} rows={requestsOf(member.id).map((r) => [r.ref, r.category, fmtDate(r.submitted), <Badge key="s" value={r.status} label={t(r.status)} />, <Link key="l" className="link" href={`/member/services/${r.ref}`}>Track</Link>])} /></section></div>;
}
