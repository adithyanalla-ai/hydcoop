import Link from "next/link";
import Image from "next/image";
import { LogIn, Landmark, PiggyBank, FileText, Users, HeartHandshake, Download, LifeBuoy, ShieldCheck, ArrowRight } from "lucide-react";
import { getT } from "@/lib/i18n";
import { published, board, pageBlock, loc } from "@/data/public";
import { BoardGrid } from "@/components/board";
import { SectionHead } from "@/components/ui";
import { NoticeList, ActivityCards, PageText } from "@/components/public";
import { Reveal } from "@/components/client";

const SERVICES = [
  ["Member Login", "/member/login", LogIn], ["Loan Information", "/loan-schemes", Landmark], ["Savings and Shares", "/savings", PiggyBank], ["Financial Statements", "/member/statements", FileText],
  ["Nominee Services", "/member/nominees", Users], ["Welfare and Scholarships", "/welfare", HeartHandshake], ["Forms and Downloads", "/downloads", Download], ["Helpdesk", "/contact", LifeBuoy],
] as const;

export default async function Home() {
  const { t, lang } = await getT();
  const sec = "wrap py-10 sm:py-14";
  const [statistics, welfare, notices, activities, faqs, hero, about, members] = await Promise.all([published("statistic"), published("welfare"), published("notice"), published("activity"), published("faq"), pageBlock("home"), pageBlock("about"), board()]);
  const stats = ["Total members", "Serving members", "Retired members", "Years of service"].map((k) => ({ k, v: statistics.find((s) => s.title === k)?.body }));
  return (
    <>
      <section className="border-b border-gold/30 bg-ivory">
        <div className="wrap grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-[1.15fr_.85fr]">
          <Reveal>
            <p className="eyebrow">{t("City Police Co-operative Credit Society Ltd., Hyderabad")}</p>
            <h1 className="mt-3 text-4xl font-extrabold sm:text-5xl lg:text-6xl">{t("One Society. One Account. Every Service.")}</h1>
            <p className="mt-5 max-w-xl text-lg text-muted">{hero ? loc(hero, lang).body : t("A co-operative home for the police fraternity: savings, credit and welfare services, in one trusted place.")}</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link className="btn text-lg" href="/member/login">{t("Access Member Account")}<ArrowRight size={20} aria-hidden /></Link>
              <Link className="btn-2 text-lg" href="#services">{t("Explore Society Services")}</Link>
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="relative overflow-hidden rounded-3xl bg-deep p-8 text-center text-ivory sm:p-10">
              <div className="mx-auto w-fit rounded-full bg-ivory p-3"><Image src="/brand/emblem.png" alt="Society emblem" width={218} height={218} priority className="size-44 sm:size-52" /></div>
              <ul className="mt-7 grid grid-cols-3 gap-2 text-sm">
                {[[PiggyBank, "Savings and Shares"], [Landmark, "Loans"], [HeartHandshake, "Welfare"]].map(([I, l]) => {
                  const Icon = I as typeof Landmark;
                  return <li key={l as string} className="rounded-xl border border-gold/40 p-3"><Icon className="mx-auto mb-1 text-gold" aria-hidden />{t(l as string)}</li>;
                })}
              </ul>
              <p className="mt-5 flex items-center justify-center gap-2 text-sm text-ivory/80"><ShieldCheck size={16} aria-hidden />Member records are private to each member</p>
            </div>
          </Reveal>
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
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {SERVICES.map(([label, href, Icon]) => (
              <li key={label}><Link href={href} className="card flex h-full min-h-32 flex-col justify-between gap-4 transition hover:-translate-y-0.5 hover:border-society">
                <span className="grid size-11 place-items-center rounded-xl bg-ivory text-bronze"><Icon aria-hidden /></span><span className="font-bold">{t(label)}</span></Link></li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${sec} grid gap-8 lg:grid-cols-2`}>
        <div>
          <SectionHead title={t("About the Society")} href="/about" link={t("View details")} />
          <p className="text-muted">The Society is a member-owned co-operative serving police personnel, retired members and their families through thrift, credit and welfare.</p>
          <div className="mt-4"><PageText block={about} lang={lang}>History, founding year and objectives will be published after the Society approves the text.</PageText></div>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {[["Thrift", "Regular saving that builds member security."], ["Mutual credit", "Loans under approved scheme rules."], ["Collective welfare", "Support for members and their families."], ["Transparency", "Approved reports and circulars, openly listed."]].map(([h, b]) => (
            <li key={h} className="card border-l-4 !border-l-gold"><h3 className="font-bold">{h}</h3><p className="text-muted">{b}</p></li>))}
        </ul>
      </section>

      <section className={sec} aria-labelledby="board"><SectionHead title={t("Board of Co-op Credit Society")} href="/board" link={t("View all")} /><BoardGrid members={members} /></section>

      <section className="bg-ivory"><div className={sec}>
        <SectionHead title={t("Loan Schemes")} href="/loan-schemes" link={t("View details")} />
        <div className="grid gap-4 md:grid-cols-3">
          {["Eligibility", "Interest and tenure", "Required documents"].map((h) => <div key={h} className="card"><h3 className="font-bold">{h}</h3><p className="text-muted">Published for each scheme once approved by the Society.</p></div>)}
        </div>
      </div></section>

      <section className={sec}>
        <SectionHead title={t("Welfare and Scholarships")} href="/welfare" link={t("View details")} />
        <ul className="grid gap-4 md:grid-cols-3">{welfare.map((w) => <li key={w.id} className="card"><p className="eyebrow">{w.category}</p><h3 className="mt-1 text-lg font-bold">{loc(w, lang).title}</h3><p className="text-muted">{loc(w, lang).body}</p></li>)}</ul>
      </section>

      <section className={sec}><SectionHead title={t("Notices and Circulars")} href="/notices" link={t("View all")} /><NoticeList items={notices.slice(0, 3)} /></section>
      <section className={sec}><SectionHead title={t("Recent society activities")} href="/activities" link={t("View all")} /><ActivityCards items={activities.slice(0, 3)} /></section>

      <section className="bg-deep text-ivory"><div className={sec}>
        <SectionHead title={t("Transparency and Governance")} />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {["Annual report", "Audit summary", "Society bylaws", "Financial disclosure"].map((d) => <li key={d}><Link href={`/transparency?q=${encodeURIComponent(d)}`} className="flex min-h-20 items-center justify-between gap-3 rounded-2xl border border-gold/40 p-4 font-bold hover:bg-white/10">{d}<ArrowRight className="shrink-0 text-gold" aria-hidden /></Link></li>)}
        </ul>
      </div></section>

      <section className={sec}>
        <SectionHead title={t("Member assistance")} href="/faq" link={t("View all")} />
        <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-2">{faqs.slice(0, 3).map((f) => <details key={f.id} className="card !py-3"><summary className="min-h-8 cursor-pointer font-bold">{loc(f, lang).title}</summary><p className="mt-2 text-muted">{loc(f, lang).body}</p></details>)}</div>
          <div className="card bg-ivory"><h3 className="text-lg font-bold">{t("Helpdesk")}</h3><p className="text-muted">Signed-in members can raise and track a grievance online.</p><div className="mt-4 flex flex-col gap-2"><Link className="btn" href="/member/grievances/new?category=General%20Grievance">Raise a grievance</Link><Link className="btn-2" href="/contact">{t("Contact and Helpdesk")}</Link></div></div>
        </div>
      </section>
    </>
  );
}
