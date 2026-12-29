import { ArrowRight, Download, Landmark, PiggyBank, CircleHelp, BookOpen, LifeBuoy, MessageSquarePlus, Search, Scale } from "lucide-react";
import Image from "next/image";
import { SOCIETY_PHOTOS } from "@/lib/society-photos";
import { PUBLIC_PAGE } from "@/lib/service-info";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { published, publicBundle, pageBlock, board, loc } from "@/data/public";
import { BoardGrid } from "@/components/board";
import { SectionHead } from "@/components/ui";
import { NoticeList, ActivityCards } from "@/components/public";
import { ServiceTiles } from "@/components/ServiceTiles";
import { Term } from "@/components/Term";
import { QUICK } from "@/lib/services";
import { homeMedia } from "@/data/home";
import { Hero } from "@/components/Hero";
import { formatINR } from "@/lib/money";
import { isLaunchPresentation } from "@/lib/presentation";
import { hasBackend } from "@/lib/config";

export default async function Home() {
  const { t, lang } = await getT();
  const [statistics, welfare, notices, activities, documents, hero, about, bundle, media] = await Promise.all([published("statistic"), published("welfare"), published("notice"), published("activity"), published("document"), pageBlock("home"), pageBlock("about"), publicBundle(), homeMedia()]);
  const launch = isLaunchPresentation();
  // Only what the Society has published is shown; an unconfigured block is left out rather than left empty.
  const stats = ["Total members", "Serving members", "Retired members", "Years of service"].flatMap((k) => { const v = statistics.find((s) => s.title === k)?.body; return v ? [{ k, v }] : []; });
  const { schemes } = bundle;
  // The homepage shows the top row only; the whole directory is on the Board page.
  const leads = (await board()).filter((m) => m.tier === 1);
  const wrap = "wrap section";
  // Without a member backend the protected journeys lead to their public information pages instead.
  const to = (href: string) => (!hasBackend && launch ? PUBLIC_PAGE[href] ?? href : href);
  const groups = [
    { title: "Loan services", icon: Landmark, items: [["Loan schemes", "Approved schemes, when published.", "/loan-schemes"], ["Loan applications", "Apply and follow each stage.", "/member/loans/apply", "eligibility"], ["Repayment information", "Outstanding amounts and recoveries.", "/member/loans", "principalRecovery"], ["Surety information", "Sureties you have given or received.", "/member/sureties", "surety"]] },
    { title: "Savings and contributions", icon: PiggyBank, items: [["Share capital", "A member's holding in the Society.", "/member/accounts/share", "shareCapital"], ["Regular thrift", "The monthly saving recorded against each member.", "/member/accounts/thrift", "regularThrift"], ["Voluntary thrift", "Additional saving a member chooses to make.", "/member/accounts/voluntary", "voluntaryThrift"], ["Member Benefit Fund", "Welfare contribution, not a withdrawable saving", "/member/accounts/mbf", "mbf"]] },
  ] as const;
  const assist = [
    ["Frequently Asked Questions", "/faq", CircleHelp], ["Financial Glossary", "/faq#glossary", BookOpen], ["Forms and Downloads", "/downloads", Download], ["Contact Helpdesk", "/contact", LifeBuoy],
    ...(hasBackend ? [["Raise a Grievance", "/member/grievances/new?category=General%20Grievance", MessageSquarePlus] as const, ["Track My Request", "/member/grievances", Search] as const] : []),
  ] as const;
  const photo = SOCIETY_PHOTOS[1];
  return (
    <>
      <Hero media={media} body={hero ? loc(hero, lang).body : undefined} />

      <section id="services" className="scroll-mt-24">
        <div className={wrap}>
          <SectionHead title={t("Quick digital services")} href="/services" link={t("View All Services")} />
          <ServiceTiles items={QUICK} t={t} className="grid grid-cols-[repeat(auto-fill,minmax(min(9.5rem,100%),1fr))] gap-2.5 lg:grid-cols-5" more={{ href: "/services", label: t("All services") }} />
        </div>
      </section>

      <section className="border-t border-line"><div className={`${wrap} grid gap-6 lg:grid-cols-[2fr_3fr] lg:items-center`}>
        <Image src={photo.src} alt={t(photo.alt)} width={photo.width} height={photo.height} sizes="(min-width:1024px) 40vw, 100vw" className="aspect-[3/2] w-full rounded-xl object-cover max-lg:max-h-64" />
        <div>
          <SectionHead title={t("About the Society")} />
          <p className="text-muted">{about ? loc(about, lang).body : t("The Society is a member-owned co-operative serving police personnel, retired members and their families through thrift, credit and welfare.")}</p>
          {stats.length > 0 && <dl aria-label={t("Society at a glance")} className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{stats.map((s) => <div key={s.k} className="border-l-4 border-navy pl-3"><dt className="text-sm text-muted">{t(s.k)}</dt><dd className="money text-2xl font-bold text-navy">{s.v}</dd></div>)}</dl>}
          <p className="mt-3"><Link className="link" href="/about">{t("Read about the Society")}<ArrowRight size={16} aria-hidden /></Link></p>
        </div>
      </div></section>

      <section className="border-t border-line bg-cloud"><div className={wrap}>
        <SectionHead title={t("Member resources and official documents")} href="/transparency" link={t("Transparency and Governance")} />
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {[["Forms and Downloads", "/downloads"], ...(!launch || documents.length > 0 ? ["Annual report", "Audit summary", "Society bylaws", "Financial disclosure"].map((d) => [d, `/transparency?q=${encodeURIComponent(d)}`]) : [["Privacy and policies", "/privacy"]])].map(([d, href]) =>
            <li key={d}><Link href={href} className="card art-card flex h-full min-h-14 items-center gap-3 !p-3 text-sm font-semibold"><span className="tile-icon">{href === "/downloads" ? <Download size={20} aria-hidden /> : <Scale size={20} aria-hidden />}</span>{t(d)}</Link></li>)}
        </ul>
      </div></section>

      <section className="border-t border-line"><div className={wrap}>
        <SectionHead title={t("Loans, savings and thrift")} />
        {schemes.length > 0 && <div className="mb-4 overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full text-left text-sm max-sm:block sm:min-w-[20rem]">
            <thead className="bg-cloud max-sm:block"><tr className="max-sm:grid max-sm:grid-cols-[1fr_1.5fr_1fr]"><th scope="col" className="px-3 py-2.5 max-sm:sr-only">{t("Scheme")}</th><th scope="col" className="px-3 py-2.5">{t("Rate")} <Term id="interestRate" lang={lang} /></th><th scope="col" className="px-3 py-2.5">{t("Up to")} <Term id="sanctionAmount" lang={lang} /></th><th scope="col" className="px-3 py-2.5">{t("Months")}</th></tr></thead>
            <tbody className="max-sm:block">{schemes.map((s) => <tr key={s.slug} className="border-t border-line max-sm:grid max-sm:grid-cols-[1fr_1.5fr_1fr]"><th scope="row" className="px-3 py-2.5 font-semibold max-sm:col-span-3 max-sm:pb-0">{s.name}</th><td className="money px-3 py-2.5">{s.rateBps / 100}%</td><td className="money px-3 py-2.5">{formatINR(s.maxAmount)}</td><td className="money px-3 py-2.5">{s.maxMonths}</td></tr>)}</tbody>
          </table>
        </div>}
        <div className="grid gap-3 lg:grid-cols-2">
          {groups.map(({ title, icon: Icon, items }) => <div key={title} className="card !p-4">
            <h3 className="mb-1 flex items-center gap-3 font-bold"><span className="tile-icon"><Icon size={20} strokeWidth={1.75} aria-hidden /></span>{t(title)}</h3>
            <ul className="divide-y divide-line">{items.map(([h, b, href, term]) => <li key={h} className="flex items-center gap-2 py-1">
              <Link href={to(href)} className="group flex min-h-12 min-w-0 flex-1 items-center justify-between gap-3"><span className="min-w-0"><span className="block font-semibold group-hover:underline">{t(h)}</span><span className="block text-sm text-muted">{t(b)}</span></span><ArrowRight size={16} aria-hidden className="shrink-0 text-blue" /></Link>
              <span className="grid w-11 shrink-0 place-items-center">{term && <Term id={term} lang={lang} />}</span></li>)}</ul>
          </div>)}
        </div>
      </div></section>

      {leads.length > 0 && <section className="border-t border-line"><div className={wrap}><SectionHead title={t("Board of Co-op Credit Society")} href="/board" link={t("View details")} /><BoardGrid members={leads} /></div></section>}

      {welfare.length > 0 && <section className="border-t border-line bg-cloud"><div className={wrap}>
        <SectionHead title={t("Welfare and Scholarships")} href="/welfare" link={t("View details")} />
        <ul className="auto-grid">{welfare.map((w) => <li key={w.id} className="card"><p className="eyebrow">{w.category}</p><h3 className="mt-1 text-lg font-bold">{loc(w, lang).title}</h3><p className="text-sm text-muted">{loc(w, lang).body}</p></li>)}</ul>
      </div></section>}

      {notices.length > 0 && <section className="border-t border-line"><div className={wrap}><SectionHead title={t("Notices and Circulars")} href="/notices" link={t("View all")} /><NoticeList items={notices.slice(0, 3)} /></div></section>}
      {activities.length > 0 && <section className="border-t border-line"><div className={wrap}><SectionHead title={t("Recent society activities")} href="/gallery" link={t("Photo Gallery")} /><ActivityCards items={activities.slice(0, 3)} /></div></section>}

      <section aria-labelledby="assist" data-testid="assistance">
        <div className="wrap section">
          <h2 id="assist" className="title-section mb-3 font-bold">{t("Member assistance")}</h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(9.5rem,100%),1fr))] gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {assist.map(([l, href, Icon]) => <li key={l}><Link href={href} className="card art-card flex h-full min-h-14 items-center gap-2 !p-3 text-sm font-semibold leading-snug"><Icon size={20} aria-hidden className="shrink-0 text-blue" />{t(l)}</Link></li>)}
          </ul>
        </div>
      </section>
    </>
  );
}
