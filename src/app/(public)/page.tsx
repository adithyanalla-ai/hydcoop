import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Art, ShortcutCard } from "@/components/Art";
import type { ArtName } from "@/lib/assets";
import { getT } from "@/lib/i18n";
import { published, publicBundle, pageBlock, loc } from "@/data/public";
import { BoardGrid } from "@/components/board";
import { SectionHead } from "@/components/ui";
import { NoticeList, ActivityCards, PageText } from "@/components/public";
import { HeroWord } from "@/components/HeroWord";
import { formatINR } from "@/lib/money";

const SERVICES: [ArtName, string, string][] = [
  ["membership", "Membership Services", "/membership"], ["loans", "Loan Services", "/loan-schemes"], ["savings", "Savings & Thrift", "/savings"],
  ["shareCapital", "Share Capital", "/member/accounts/share"], ["nominees", "Nominee Services", "/member/nominees"], ["welfare", "Member Welfare", "/welfare"],
  ["scholarships", "Scholarships", "/welfare#scholarships"], ["retirement", "Retirement Services", "/member/retirement"], ["deductions", "Monthly Deductions", "/member/deductions"],
  ["statements", "Financial Statements", "/member/statements"], ["surety", "Surety Details", "/member/sureties"], ["grievances", "Grievances & Requests", "/member/grievances"],
  ["transparency", "Transparency & Governance", "/transparency"], ["notices", "Notices & Circulars", "/notices"], ["helpdesk", "Member Helpdesk", "/contact"],
  ["login", "Member Login", "/member/login"], ["digital", "Digital Society Services", "/member/id-card"], ["documents", "Forms & Downloads", "/downloads"],
];
const WORDS = ["Society.", "Finances.", "Savings.", "Benefits.", "Future."];

export default async function Home() {
  const { t, lang } = await getT();
  const [statistics, welfare, notices, activities, hero, about, bundle] = await Promise.all([published("statistic"), published("welfare"), published("notice"), published("activity"), pageBlock("home"), pageBlock("about"), publicBundle()]);
  // Only figures the Society has published are shown; with none, the section is left out.
  const stats = ["Total members", "Serving members", "Retired members", "Years of service"].flatMap((k) => { const v = statistics.find((s) => s.title === k)?.body; return v ? [{ k, v }] : []; });
  const schemes = bundle.schemes;
  const wrap = "wrap section";
  return (
    <>
      <section className="relative overflow-hidden bg-mint">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-32 size-96 rounded-full bg-white/50" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 left-1/3 size-80 rounded-full bg-society/5" />
        <div className="wrap relative grid items-center gap-8 py-8 sm:py-10 lg:grid-cols-[1.45fr_.75fr] lg:py-12">
          <div>
            <p className="eyebrow mb-3">{t("City Police Co-operative Credit Society Ltd., Hyderabad")}</p>
            <HeroWord lead={t("Your")} words={WORDS.map((w) => t(w))} tail={t("Always Within Reach.")} pause={t("Pause animation")} play={t("Play animation")} />
            <p className="mt-2 max-w-xl text-muted sm:text-lg">{hero ? loc(hero, lang).body : t("Access your savings, loans, membership and welfare services through one convenient digital platform.")}</p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <Link className="btn" href="/member/login">{t("Access My Account")}<ArrowRight size={18} aria-hidden /></Link>
              <Link className="btn-2" href="#services">{t("Explore Services")}</Link>
            </div>
          </div>
          <figure className="mx-auto w-full max-w-md rounded-3xl border border-white bg-white p-4 shadow-raised sm:p-5" aria-label={t("Illustrative account preview with fictional figures")}>
            <div className="flex items-center gap-3 rounded-2xl bg-deep p-4 text-ivory">
              <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-ivory font-bold text-bronze-ink">AB</span>
              <span className="min-w-0"><span className="block font-bold">{t("Sample Member")}</span><span className="text-sm text-gold">{t("Membership · Active")}</span></span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              {([["savings", "Savings", "₹48,500"], ["loans", "Loan balance", "₹1,20,000"]] as const).map(([art, k, v]) => <div key={k} className="rounded-2xl bg-sage p-3"><Art name={art} size={48} className="size-10" /><dt className="mt-1 text-sm text-muted">{t(k)}</dt><dd className="money text-xl font-bold text-deep">{v}</dd></div>)}
            </dl>
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-line p-3"><Art name="statements" size={40} className="size-9" /><span className="min-w-0 flex-1 text-sm font-semibold">{t("Monthly statement")}</span><ArrowRight size={16} aria-hidden className="text-society" /></div>
            <figcaption className="mt-2 text-center text-xs text-muted">{t("Illustration only. These are not real figures.")}</figcaption>
          </figure>
        </div>
      </section>

      {stats.length > 0 && <section className="border-b border-line" aria-label={t("Society at a glance")}>
        <dl className="wrap auto-grid py-5 [--col:12rem]">{stats.map((s) => <div key={s.k}><dt className="text-sm text-muted">{t(s.k)}</dt><dd className="money text-3xl font-bold text-society">{s.v}</dd></div>)}</dl>
      </section>}

      <section id="services" className="scroll-mt-32">
        <div className={wrap}>
          <SectionHead title={t("Quick digital services")} />
          <ul className="grid grid-cols-1 gap-2.5 min-[350px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            {SERVICES.map(([art, label, href]) => <li key={art}><ShortcutCard art={art} title={t(label)} href={href} /></li>)}
          </ul>
        </div>
      </section>

      <section className="bg-sage"><div className={`${wrap} grid gap-6 lg:grid-cols-2 lg:items-center`}>
        <div>
          <SectionHead art="society" title={t("About the Society")} href="/about" link={t("View details")} />
          <p className="mb-3 text-muted">The Society is a member-owned co-operative serving police personnel, retired members and their families through thrift, credit and welfare.</p>
          <PageText block={about} lang={lang}>History, founding year and objectives will be published after the Society approves the text.</PageText>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {[["Thrift", "Regular saving that builds member security."], ["Mutual credit", "Loans under approved scheme rules."], ["Collective welfare", "Support for members and their families."], ["Transparency", "Approved reports and circulars, openly listed."]].map(([h, b]) => (
            <li key={h} className="card"><h3 className="font-bold">{h}</h3><p className="text-sm text-muted">{b}</p></li>))}
        </ul>
      </div></section>

      <section className={wrap}><SectionHead art="board" title={t("Board of Co-op Credit Society")} href="/board" link={t("View details")} /><BoardGrid members={bundle.board} /></section>

      <section className="bg-sage"><div className={wrap}>
        <SectionHead art="loans" title={t("Loan Schemes")} href="/loan-schemes" link={t("View details")} />
        {schemes.length ? <ul className="auto-grid">{schemes.map((s) => <li key={s.slug} className="card"><h3 className="text-lg font-bold">{s.name}</h3>
          <dl className="mt-2 grid grid-cols-3 gap-2 text-sm"><div><dt className="text-muted">{t("Rate")}</dt><dd className="money font-bold">{s.rateBps / 100}%</dd></div><div><dt className="text-muted">{t("Up to")}</dt><dd className="money font-bold">{formatINR(s.maxAmount)}</dd></div><div><dt className="text-muted">{t("Months")}</dt><dd className="money font-bold">{s.maxMonths}</dd></div></dl></li>)}</ul>
          : <p className="card text-muted">Eligibility, interest, tenure and documents are published for each scheme once the Society approves them.</p>}
      </div></section>

      <section className={wrap}>
        <SectionHead art="savings" title={t("Savings, Shares and Thrift")} href="/savings" link={t("View details")} />
        <ul className="auto-grid">
          {[["Regular thrift", "The monthly saving recorded against each member."], ["Voluntary thrift", "Additional saving a member chooses to make."], ["Share capital", "A member's holding in the Society."]].map(([h, b]) => <li key={h} className="card"><h3 className="font-bold">{t(h)}</h3><p className="text-sm text-muted">{b}</p></li>)}
        </ul>
      </section>

      {welfare.length > 0 && <section className="bg-ivory"><div className={wrap}>
        <SectionHead art="welfare" title={t("Welfare and Scholarships")} href="/welfare" link={t("View details")} />
        <ul className="auto-grid">{welfare.map((w) => <li key={w.id} className="card"><p className="eyebrow">{w.category}</p><h3 className="mt-1 text-lg font-bold">{loc(w, lang).title}</h3><p className="text-sm text-muted">{loc(w, lang).body}</p></li>)}</ul>
      </div></section>}

      {notices.length > 0 && <section className={wrap}><SectionHead art="notices" title={t("Notices and Circulars")} href="/notices" link={t("View all")} /><NoticeList items={notices.slice(0, 3)} /></section>}
      {activities.length > 0 && <section className="bg-sage"><div className={wrap}><SectionHead title={t("Recent society activities")} href="/activities" link={t("View all")} /><ActivityCards items={activities.slice(0, 3)} /></div></section>}

      <section className="on-dark bg-deep text-ivory"><div className="wrap py-8 lg:py-10">
        <SectionHead title={t("Transparency and Governance")} />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {["Annual report", "Audit summary", "Society bylaws", "Financial disclosure"].map((d) => <li key={d}><Link href={`/transparency?q=${encodeURIComponent(d)}`} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-gold/40 px-4 py-3 font-semibold hover:bg-white/10">{d}<ArrowRight className="shrink-0 text-gold" size={18} aria-hidden /></Link></li>)}
        </ul>
      </div></section>

      <section className="bg-mint" aria-labelledby="assist" data-testid="assistance">
        <div className="wrap flex flex-col gap-4 py-6 lg:flex-row lg:items-center lg:justify-between lg:py-8">
          <div className="flex items-center gap-4">
            <Art name="helpdesk" size={96} className="size-16 sm:size-20" />
            <div className="min-w-0"><h2 id="assist" className="title-section font-bold">{t("Member assistance")}</h2>
              <p className="max-w-xl text-muted">{t("Raise a request online, contact the Society office, or follow a request you have made.")} <Link href="/faq" className="font-semibold text-society underline">{t("Common questions")}</Link></p></div>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
            <Link className="btn" href="/member/grievances/new?category=General%20Grievance">{t("Raise a Grievance")}</Link>
            <Link className="btn-2" href="/contact">{t("Contact Helpdesk")}</Link>
            <Link className="btn-2" href="/member/grievances">{t("Track My Request")}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
