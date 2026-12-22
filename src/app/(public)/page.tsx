import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { ServiceCard } from "@/components/Art";
import { HERO, type ArtName } from "@/lib/assets";
import { getT } from "@/lib/i18n";
import { published, board, pageBlock, loc } from "@/data/public";
import { BoardGrid } from "@/components/board";
import { SectionHead } from "@/components/ui";
import { NoticeList, ActivityCards, PageText } from "@/components/public";
import { Reveal } from "@/components/client";

const SERVICES: [ArtName, string, string, string][] = [
  ["membership", "Membership Services", "How to join and get access.", "/membership"],
  ["loans", "Loan Services", "Schemes, eligibility and documents.", "/loan-schemes"],
  ["savings", "Savings & Thrift", "Regular and voluntary thrift.", "/savings"],
  ["shareCapital", "Share Capital", "Your stake in the Society.", "/member/accounts/share"],
  ["nominees", "Nominee Services", "See your recorded nominees.", "/member/nominees"],
  ["welfare", "Member Welfare", "Support for members and families.", "/welfare"],
  ["scholarships", "Scholarships", "Education support for children.", "/welfare#scholarships"],
  ["retirement", "Retirement Services", "Settlement and retirement.", "/member/retirement"],
  ["deductions", "Monthly Deductions", "Demand and recovery each month.", "/member/deductions"],
  ["statements", "Financial Statements", "Download your statements.", "/member/statements"],
  ["surety", "Surety Details", "Loans you stand surety for.", "/member/sureties"],
  ["grievances", "Grievances & Requests", "Raise and track a request.", "/member/grievances"],
  ["transparency", "Transparency & Governance", "Approved reports and bylaws.", "/transparency"],
  ["notices", "Notices & Circulars", "Official announcements.", "/notices"],
  ["helpdesk", "Member Helpdesk", "Contact the Society office.", "/contact"],
  ["login", "Member Login", "Sign in with your employee code.", "/member/login"],
  ["digital", "Digital Society Services", "Member ID and online services.", "/member/id-card"],
  ["documents", "Forms & Downloads", "Blank forms and documents.", "/downloads"],
];

export default async function Home() {
  const { t, lang } = await getT();
  const sec = "wrap py-10 sm:py-14";
  const [statistics, welfare, notices, activities, faqs, hero, about, members] = await Promise.all([published("statistic"), published("welfare"), published("notice"), published("activity"), published("faq"), pageBlock("home"), pageBlock("about"), board()]);
  const stats = ["Total members", "Serving members", "Retired members", "Years of service"].map((k) => ({ k, v: statistics.find((s) => s.title === k)?.body }));
  return (
    <>
      <section className="border-b border-gold/30" style={{ background: HERO.background }}>
        <div className="wrap grid items-center gap-6 py-8 sm:py-10 lg:grid-cols-[1fr_1fr] lg:gap-10">
          <Reveal>
            <p className="eyebrow">{t("City Police Co-operative Credit Society Ltd., Hyderabad")}</p>
            <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl xl:text-5xl">{t("One Society. One Account. Every Service.")}</h1>
            <p className="mt-4 max-w-xl text-muted sm:text-lg">{hero ? loc(hero, lang).body : t("A co-operative home for the police fraternity: savings, credit and welfare services, in one trusted place.")}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link className="btn text-lg" href="/member/login">{t("Access Member Account")}<ArrowRight size={20} aria-hidden /></Link>
              <Link className="btn-2 text-lg" href="#services">{t("Explore Society Services")}</Link>
            </div>
          </Reveal>
          <Image src={HERO.src} width={HERO.width} height={HERO.height} priority sizes="(min-width: 1280px) 600px, (min-width: 1024px) 48vw, (min-width: 640px) 560px, 100vw"
            alt={t("Illustration of the Society building with members using its services")} className="mx-auto h-auto w-full max-w-[560px] lg:max-w-[600px]" />
        </div>
      </section>

      <section className={sec} aria-labelledby="glance">
        <h2 id="glance" className="mb-5 text-xl font-bold sm:text-2xl">{t("Society at a glance")}</h2>
        <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line lg:grid-cols-4">
          {stats.map((s) => <div key={s.k} className="border-b border-r border-line p-5"><dt className="text-muted">{t(s.k)}</dt><dd className={s.v ? "money text-3xl font-extrabold text-society" : "font-semibold text-bronze-ink"}>{s.v ?? t("To be published")}</dd></div>)}
        </dl>
      </section>

      <section id="services" className="scroll-mt-36 bg-sage">
        <div className={sec}>
          <SectionHead title={t("Quick digital services")} />
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {SERVICES.map(([art, label, text, href]) => <li key={art}><ServiceCard art={art} title={t(label)} text={t(text)} href={href} /></li>)}
          </ul>
        </div>
      </section>

      <section className={`${sec} grid gap-8 lg:grid-cols-2`}>
        <div>
          <SectionHead art="society" title={t("About the Society")} href="/about" link={t("View details")} />
          <p className="text-muted">The Society is a member-owned co-operative serving police personnel, retired members and their families through thrift, credit and welfare.</p>
          <div className="mt-4"><PageText block={about} lang={lang}>History, founding year and objectives will be published after the Society approves the text.</PageText></div>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {[["Thrift", "Regular saving that builds member security."], ["Mutual credit", "Loans under approved scheme rules."], ["Collective welfare", "Support for members and their families."], ["Transparency", "Approved reports and circulars, openly listed."]].map(([h, b]) => (
            <li key={h} className="card border-l-4 !border-l-gold"><h3 className="font-bold">{h}</h3><p className="text-muted">{b}</p></li>))}
        </ul>
      </section>

      <section className={sec} aria-labelledby="board"><SectionHead art="board" title={t("Board of Co-op Credit Society")} href="/board" link={t("View all")} /><BoardGrid members={members} /></section>

      <section className="bg-ivory"><div className={sec}>
        <SectionHead art="loans" title={t("Loan Schemes")} href="/loan-schemes" link={t("View details")} />
        <div className="grid gap-4 md:grid-cols-3">
          {["Eligibility", "Interest and tenure", "Required documents"].map((h) => <div key={h} className="card"><h3 className="font-bold">{h}</h3><p className="text-muted">Published for each scheme once approved by the Society.</p></div>)}
        </div>
      </div></section>

      <section className={sec}>
        <SectionHead art="welfare" title={t("Welfare and Scholarships")} href="/welfare" link={t("View details")} />
        <ul className="grid gap-4 md:grid-cols-3">{welfare.map((w) => <li key={w.id} className="card"><p className="eyebrow">{w.category}</p><h3 className="mt-1 text-lg font-bold">{loc(w, lang).title}</h3><p className="text-muted">{loc(w, lang).body}</p></li>)}</ul>
      </section>

      <section className={sec}><SectionHead art="notices" title={t("Notices and Circulars")} href="/notices" link={t("View all")} /><NoticeList items={notices.slice(0, 3)} /></section>
      <section className={sec}><SectionHead title={t("Recent society activities")} href="/activities" link={t("View all")} /><ActivityCards items={activities.slice(0, 3)} /></section>

      <section className="bg-deep text-ivory"><div className={sec}>
        <SectionHead title={t("Transparency and Governance")} />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {["Annual report", "Audit summary", "Society bylaws", "Financial disclosure"].map((d) => <li key={d}><Link href={`/transparency?q=${encodeURIComponent(d)}`} className="flex min-h-20 items-center justify-between gap-3 rounded-2xl border border-gold/40 p-4 font-bold hover:bg-white/10">{d}<ArrowRight className="shrink-0 text-gold" aria-hidden /></Link></li>)}
        </ul>
      </div></section>

      <section className={sec}>
        <SectionHead art="helpdesk" title={t("Member assistance")} href="/faq" link={t("View all")} />
        <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-2">{faqs.slice(0, 3).map((f) => <details key={f.id} className="card !py-3"><summary className="min-h-8 cursor-pointer font-bold">{loc(f, lang).title}</summary><p className="mt-2 text-muted">{loc(f, lang).body}</p></details>)}</div>
          <div className="card bg-ivory"><h3 className="text-lg font-bold">{t("Helpdesk")}</h3><p className="text-muted">Signed-in members can raise and track a grievance online.</p><div className="mt-4 flex flex-col gap-2"><Link className="btn" href="/member/grievances/new?category=General%20Grievance">Raise a grievance</Link><Link className="btn-2" href="/contact">{t("Contact and Helpdesk")}</Link></div></div>
        </div>
      </section>
    </>
  );
}
