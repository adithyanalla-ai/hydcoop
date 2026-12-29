import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { published, loc } from "@/data/public";
import { PageShell, Block } from "@/components/public";
import { Facts } from "@/components/ui";
import { hasBackend } from "@/lib/config";
export const metadata: Metadata = { title: "Welfare and Scholarships" };
export default async function Page() {
  const { t, lang } = await getT();
  const items = await published("welfare");
  let anchored = false;
  return <PageShell title={t("Welfare and Scholarships")} intro={t("Programmes and their terms are set by the Society.")}>
    {items.map((w) => {
      const facts = ([["Eligibility", w.meta?.eligibility], ["Required documents", w.meta?.documents], ["Application dates", w.meta?.dates], ["Benefit", w.meta?.benefit]] as const).filter(([, v]) => v).map(([k, v]) => [t(k), v!] as [string, string]);
      const id = !anchored && /scholar/i.test(w.category) ? ((anchored = true), "scholarships") : undefined;
      return <Block key={w.id} id={id} title={loc(w, lang).title}><p>{loc(w, lang).body}</p>{facts.length > 0 && <Facts items={facts} />}
        {hasBackend && <Link className="btn" href={`/member/grievances/new?category=${encodeURIComponent("Welfare or Scholarship Request")}&related=${encodeURIComponent(w.title)}`}>{t("Apply as a member")}</Link>}</Block>;
    })}
    {!items.length && <>
      <Block title={t("Member Welfare")}><p>{t("Scheme details are published here after the Society approves them.")}</p></Block>
      <Block id="scholarships" title={t("Scholarships")}><p>{t("Scheme details are published here after the Society approves them.")}</p></Block>
    </>}
    <div id="assistance" className="mt-4 scroll-mt-28"><Block title={t("Member and family assistance")}><p>{t("A member or a member's family can ask the Society office for help. Every request is recorded and answered; whether assistance is given depends on the approved rules of each programme.")}</p>
      <Link className="link" href={hasBackend ? "/member/claims" : "/contact"}>{t(hasBackend ? "Benefit claims" : "Contact Society Office")}</Link></Block></div>
    <p className="mt-6"><Link className="btn-2" href="/contact">{t("Contact Society Office")}</Link></p>
  </PageShell>;
}
