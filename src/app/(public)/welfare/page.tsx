import { Art } from "@/components/Art";
import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { published, loc } from "@/data/public";
import { PageHead, Facts } from "@/components/ui";
import { Prose } from "@/components/public";
export const metadata: Metadata = { title: "Welfare and Scholarships" };
export default async function Page() {
  const { t, lang } = await getT();
  return <Prose><PageHead art="welfare" title={t("Welfare and Scholarships")} intro="Programmes and their terms are set by the Society." />
    <div className="space-y-4">{(await published("welfare")).map((w) => <article key={w.id} id={/scholar/i.test(w.category) ? "scholarships" : undefined} className="card scroll-mt-28">{/scholar|education/i.test(`${w.category} ${w.title}`) && <Art name="scholarships" size={96} className="float-right ml-3 size-16 sm:size-24" />}<p className="eyebrow">{w.category}</p><h2 className="mb-2 text-xl font-bold">{loc(w, lang).title}</h2><p className="mb-4">{loc(w, lang).body}</p>
      <Facts items={[["Eligibility", w.meta?.eligibility || "To be published"], ["Required documents", w.meta?.documents || "To be published"], ["Application dates", w.meta?.dates || "To be published"], ["Benefit", w.meta?.benefit || "To be published"]]} />
      <Link className="btn mt-4" href={`/member/grievances/new?category=${encodeURIComponent("Welfare or Scholarship Request")}&related=${encodeURIComponent(w.title)}`}>Apply as a member</Link></article>)}</div></Prose>;
}
