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
import { PhotoSequence, HomeVideo } from "@/components/HomeStage";
import { homeMedia } from "@/data/home";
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
  const [statistics, welfare, notices, activities, hero, about, bundle, media] = await Promise.all([published("statistic"), published("welfare"), published("notice"), published("activity"), pageBlock("home"), pageBlock("about"), publicBundle(), homeMedia()]);
  // Only figures the Society has published are shown; with none, the section is left out.
  const stats = ["Total members", "Serving members", "Retired members", "Years of service"].flatMap((k) => { const v = statistics.find((s) => s.title === k)?.body; return v ? [{ k, v }] : []; });
  const schemes = bundle.schemes;
  const wrap = "wrap section";
  return (
    <>
      {/* Words sit beside the photograph (above it on a wide screen, never over a face); only the edge is softened. */}
      <section className="on-dark bg-deep text-ivory">
        <div className="mx-auto grid max-w-[1920px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
          <div className="relative aspect-[3/2] w-full lg:order-2 lg:max-h-[42rem]">
            {media.mode === "video" && (media.mp4 || media.webm) ? <HomeVideo mp4={media.mp4} webm={media.webm} poster={media.poster} pause={t("Pause video")} play={t("Play video")} />
              : media.mode === "photos" && media.photos.length ? <PhotoSequence slides={media.photos.map((p) => ({ ...p, src: `/api/home-media/${p.id}` }))} pause={t("Pause photographs")} play={t("Play photographs")} />
              : media.poster ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={media.poster} alt="" className="size-full object-cover" />)
              : <div className="grid size-full place-items-center bg-mint" data-testid="home-poster"><Art name="society" size={320} className="h-4/5 w-auto" /></div>}
            <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 hidden w-16 bg-gradient-to-r from-deep to-transparent lg:block" />
          </div>
          <div className="px-4 py-6 sm:px-8 lg:order-1 lg:py-10 lg:pl-[max(2rem,calc((100vw-80rem)/2))]">
            <p className="eyebrow mb-3 !text-gold">{t("City Police Co-operative Credit Society Ltd., Hyderabad")}</p>
            <HeroWord lead={t("Your")} words={WORDS.map((w) => t(w))} tail={t("Always Within Reach.")} pause={t("Pause animation")} play={t("Play animation")} />
            <p className="mt-2 max-w-xl text-ivory/85 sm:text-lg">{hero ? loc(hero, lang).body : t("Access your savings, loans, membership and welfare services through one convenient digital platform.")}</p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <Link className="btn !bg-gold !text-deep" href="/member/login">{t("Access My Account")}<ArrowRight size={18} aria-hidden /></Link>
              <Link className="btn-2" href="#services">{t("Explore Services")}</Link>
            </div>
          </div>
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
