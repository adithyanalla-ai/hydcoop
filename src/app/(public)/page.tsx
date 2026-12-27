import { ArrowRight, FileText } from "lucide-react";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { published, publicBundle, pageBlock, loc } from "@/data/public";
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
  const { schemes, board } = bundle;
  const wrap = "wrap section";
  return (
    <>
      <Hero media={media} body={hero ? loc(hero, lang).body : undefined} />

      <section id="services" className="scroll-mt-24">
        <div className={wrap}>
          <SectionHead title={t("Quick digital services")} href="/services" link={t("View All Services")} />
          <ServiceTiles items={QUICK} t={t} />
          <p className="mt-2"><Link className="link" href="/downloads"><FileText size={18} aria-hidden />{t("Forms and Downloads")}</Link></p>
        </div>
      </section>

      <section className="border-y border-line bg-cloud"><div className={`${wrap} grid gap-6 lg:grid-cols-2 lg:items-center`}>
        <div>
          <SectionHead title={t("About the Society")} href="/about" link={t("View details")} />
          <p className="text-muted">{about ? loc(about, lang).body : t("The Society is a member-owned co-operative serving police personnel, retired members and their families through thrift, credit and welfare.")}</p>
        </div>
        {stats.length > 0 && <dl aria-label={t("Society at a glance")} className="grid grid-cols-2 gap-3">{stats.map((s) => <div key={s.k} className="card !p-4"><dt className="text-sm text-muted">{t(s.k)}</dt><dd className="money text-2xl font-bold text-navy sm:text-3xl">{s.v}</dd></div>)}</dl>}
      </div></section>

      {board.length > 0 && <section className={wrap}><SectionHead title={t("Board of Co-op Credit Society")} href="/board" link={t("View details")} /><BoardGrid members={board} /></section>}

      <section className="border-t border-line"><div className={wrap}>
        <SectionHead title={t("Loans, savings and thrift")} href="/loan-schemes" link={t("Loan Schemes")} />
        {schemes.length > 0 && <div className="mb-4 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[20rem] text-left text-sm">
            <thead className="bg-cloud"><tr><th scope="col" className="px-3 py-2.5">{t("Scheme")}</th><th scope="col" className="px-3 py-2.5">{t("Rate")} <Term id="interestRate" lang={lang} /></th><th scope="col" className="px-3 py-2.5">{t("Up to")} <Term id="sanctionAmount" lang={lang} /></th><th scope="col" className="px-3 py-2.5">{t("Months")}</th></tr></thead>
            <tbody>{schemes.map((s) => <tr key={s.slug} className="border-t border-line"><th scope="row" className="px-3 py-2.5 font-semibold">{s.name}</th><td className="money px-3 py-2.5">{s.rateBps / 100}%</td><td className="money px-3 py-2.5">{formatINR(s.maxAmount)}</td><td className="money px-3 py-2.5">{s.maxMonths}</td></tr>)}</tbody>
          </table>
        </div>}
        <ul className="grid gap-3 sm:grid-cols-3">
          {([["Regular thrift", "The monthly saving recorded against each member.", "regularThrift"], ["Voluntary thrift", "Additional saving a member chooses to make.", "voluntaryThrift"], ["Share capital", "A member's holding in the Society.", "shareCapital"]] as const).map(([h, b, id]) => <li key={h} className="card !p-4"><h3 className="font-bold">{t(h)} <Term id={id} lang={lang} /></h3><p className="text-sm text-muted">{t(b)}</p></li>)}
        </ul>
        <p className="mt-2"><Link className="link" href="/savings">{t("Savings and Deposits")}<ArrowRight size={16} aria-hidden /></Link></p>
      </div></section>

      {welfare.length > 0 && <section className="border-t border-line bg-cloud"><div className={wrap}>
        <SectionHead title={t("Welfare and Scholarships")} href="/welfare" link={t("View details")} />
        <ul className="auto-grid">{welfare.map((w) => <li key={w.id} className="card"><p className="eyebrow">{w.category}</p><h3 className="mt-1 text-lg font-bold">{loc(w, lang).title}</h3><p className="text-sm text-muted">{loc(w, lang).body}</p></li>)}</ul>
      </div></section>}

      {notices.length > 0 && <section className={wrap}><SectionHead title={t("Notices and Circulars")} href="/notices" link={t("View all")} /><NoticeList items={notices.slice(0, 3)} /></section>}
      {activities.length > 0 && <section className="border-t border-line"><div className={wrap}><SectionHead title={t("Recent society activities")} href="/gallery" link={t("Photo Gallery")} /><ActivityCards items={activities.slice(0, 3)} /></div></section>}

      {(!launch || documents.length > 0) && <section className="border-t border-line bg-cloud"><div className="wrap py-8">
        <SectionHead title={t("Transparency and Governance")} href="/transparency" link={t("View all")} />
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {["Annual report", "Audit summary", "Society bylaws", "Financial disclosure"].map((d) => <li key={d}><Link href={`/transparency?q=${encodeURIComponent(d)}`} className="card art-card flex min-h-14 items-center justify-between gap-3 !py-3 font-semibold">{t(d)}<ArrowRight className="shrink-0 text-blue" size={18} aria-hidden /></Link></li>)}
        </ul>
      </div></section>}

      <section aria-labelledby="assist" data-testid="assistance">
        <div className="wrap flex flex-col gap-4 py-7 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0"><h2 id="assist" className="title-section font-bold">{t("Member assistance")}</h2>
            <p className="max-w-xl text-muted">{hasBackend ? t("Raise a request online, contact the Society office, or follow a request you have made.") : t("Contact the Society office, or read the common questions and financial terms.")} <Link href="/faq" className="font-semibold text-blue underline">{t("Common questions")}</Link></p></div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
            {hasBackend ? <>
              <Link className="btn" href="/member/grievances/new?category=General%20Grievance">{t("Raise a Grievance")}</Link>
              <Link className="btn-2" href="/contact">{t("Contact Helpdesk")}</Link>
              <Link className="btn-2" href="/member/grievances">{t("Track My Request")}</Link>
            </> : <>
              <Link className="btn" href="/contact">{t("Contact Helpdesk")}</Link>
              <Link className="btn-2" href="/faq#glossary">{t("Financial Glossary")}</Link>
            </>}
          </div>
        </div>
      </section>
    </>
  );
}
