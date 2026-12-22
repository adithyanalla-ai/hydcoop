import Link from "next/link";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { published, loc } from "@/data/public";
import { requestsOf } from "@/data/queries";
import { Badge, PageHead, SectionHead, Table } from "@/components/ui";
import { SearchBar } from "@/components/SearchBar";
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { member } = await requireMember();
  const { t, lang } = await getT();
  const { q = "" } = await searchParams;
  const faqs = published("faq").map((f) => ({ id: f.id, ...loc(f, lang) })).filter((f) => `${f.title} ${f.body}`.toLowerCase().includes(q.toLowerCase()));
  return <div className="space-y-6"><PageHead title={t("Help and Support")}><Link className="btn" href="/member/services/new?category=General%20grievance">Raise a grievance</Link></PageHead>
    <section><SearchBar q={q} /><div className="space-y-2">{faqs.map((f) => <details key={f.id} className="card !py-3"><summary className="min-h-8 cursor-pointer font-bold">{f.title}</summary><p className="mt-2 text-muted">{f.body}</p></details>)}{!faqs.length && <p className="text-muted">No matching article.</p>}</div></section>
    <section><SectionHead title="Your grievances" /><Table head={["Reference", "Status", "Response"]} empty="You have not raised any grievance." rows={requestsOf(member.id).filter((r) => r.category === "General grievance").map((r) => [<Link key="l" className="link" href={`/member/services/${r.ref}`}>{r.ref}</Link>, <Badge key="s" value={r.status} />, r.resolution ?? "Awaiting response"])} /></section>
    <p className="card">Office telephone and email: <em>to be supplied by the Society</em>. See <Link className="font-semibold text-society underline" href="/contact">{t("Contact and Helpdesk")}</Link>.</p></div>;
}
