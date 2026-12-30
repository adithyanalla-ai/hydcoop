import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Menu, LogIn, Globe, Check } from "lucide-react";
import { getT } from "@/lib/i18n";
import { LANGS, LANG_NAMES } from "@/lib/lang";
import { setLanguage } from "@/app/actions-lang";
import { hasBackend } from "@/lib/config";
import { MenuCloser } from "./client";
import { Sheet } from "./Sheet";
import { MobileMenu } from "./nav-client";
import { showsFictional, pageBlock, published, board, publicExtras } from "@/data/public";
import { isLaunchPresentation } from "@/lib/presentation";

export const NAV: { label: string; short?: string; href?: string; items?: [string, string][] }[] = [
  { label: "Home", href: "/" },
  { label: "About Us", items: [["About the Society", "/about"], ["History and Objectives", "/history"], ["Society Activities", "/activities"], ["Photo Gallery", "/gallery"], ["Transparency and Governance", "/transparency"], ["Former Committees", "/former-committees"]] },
  { label: "Board of Co-op Credit Society", short: "Board", href: "/board" },
  { label: "Member Services", items: [["Membership", "/membership"], ["Membership Application", "/membership/apply"], ["Nominee Services", "/services/nominee-services"], ["Surety Services", "/services/surety"], ["Monthly Deductions", "/services/monthly-deductions"], ["Financial Statements", "/services/financial-statements"], ["Retirement Services", "/services/retirement"], ["Grievances and Requests", "/services/grievances"], ["Forms and Downloads", "/downloads"]] },
  { label: "Loans and Savings", items: [["Loan Schemes", "/loan-schemes"], ["Loan Calculator", "/loan-schemes#calculator"], ["Savings and Thrift", "/savings"], ["Share Capital", "/services/share-capital"], ["Voluntary Thrift", "/savings#voluntary"], ["MBF information", "/savings#mbf"]] },
  { label: "Welfare", items: [["Welfare programmes", "/welfare"], ["Scholarships", "/welfare#scholarships"], ["Member and family assistance", "/welfare#assistance"]] },
  { label: "Notices", items: [["Notices and Circulars", "/notices"], ["Official Announcements", "/notices/announcements"]] },
  { label: "Contact", items: [["Society Office", "/contact"], ["Member Helpdesk", "/contact#helpdesk"], ["Frequently Asked Questions", "/faq"]] },
];

export async function LangSwitch() {
  const { lang, t } = await getT();
  return (
    <details data-menu name="topnav" className="relative shrink-0">
      <summary className="btn-2 min-w-11 list-none !gap-1.5 !px-2.5 text-sm" aria-label={`${lang === "en" ? "EN" : LANG_NAMES[lang]}, ${t("Language")}`} data-testid="lang-menu"><Globe size={16} aria-hidden /><span lang={lang} className="max-[479px]:sr-only">{lang === "en" ? "EN" : LANG_NAMES[lang]}</span></summary>
      <form action={setLanguage} className="absolute right-0 top-full z-50 mt-1 w-40 rounded-xl border border-line bg-white p-1.5 shadow-raised">
        {LANGS.map((l) => <button key={l} name="lang" value={l} lang={l} aria-current={l === lang} className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left font-semibold hover:bg-cloud aria-[current=true]:text-blue">{LANG_NAMES[l]}{l === lang && <Check size={16} aria-hidden />}</button>)}
      </form>
    </details>
  );
}
export async function DemoBar() {
  const { t } = await getT();
  return (await showsFictional()) ? <p className="bg-cloud px-4 py-1 text-center text-xs font-semibold text-crimson">{t("Demonstration environment — all figures, people and notices are fictional.")}</p> : null;
}

/** On the official site a link is offered only when its page has something to show. */
async function visibleNav() {
  if (!isLaunchPresentation()) return NAV;
  const [members, activities, pages, extras] = await Promise.all([board(), published("activity"), published("page"), publicExtras()]);
  const empty = new Set([
    ...(members.length ? [] : ["/board"]),
    ...(activities.length ? [] : ["/activities"]),
    ...(extras.photos.length || activities.some((a) => a.imageId) ? [] : ["/gallery"]),
    ...(extras.committees.length || pages.some((p) => p.category === "Former committee") ? [] : ["/former-committees"]),
    ...(hasBackend ? [] : ["/membership/apply", "/member/forgot-password#activation"]),
  ]);
  return NAV.filter((n) => !n.href || !empty.has(n.href)).map((n) => (n.items ? { ...n, items: n.items.filter(([, h]) => !empty.has(h)) } : n));
}

export async function Header() {
  const { t } = await getT();
  const nav = await visibleNav();
  const top = "flex min-h-11 items-center gap-1 rounded-lg px-2.5 font-medium text-ink hover:bg-cloud hover:text-blue";
  return (
    <>
      <DemoBar />
      <header className="sticky top-0 z-40 border-b border-line bg-white">
        <MenuCloser />
        <div className="wrap flex min-h-16 flex-wrap items-center gap-x-2 sm:gap-x-3">
          <Link href="/" className="flex min-h-11 shrink-0 items-center" aria-label={t("City Police Co-operative Credit Society Ltd., Hyderabad")}>
            <Image src="/brand/logo-full.png" alt="City Police Co-op. Credit Society Ltd, Hyderabad" width={232} height={50} priority className="h-auto w-[132px] min-[360px]:w-[150px] min-[400px]:w-[170px] sm:w-[180px]" />
          </Link>
          {/* Wraps to its own line when a language needs more room than one row gives. */}
          <nav aria-label="Primary" className="order-3 hidden w-full flex-wrap items-center justify-between border-t border-line py-0.5 text-sm lg:flex min-[1320px]:order-none min-[1320px]:w-auto min-[1320px]:flex-1 min-[1320px]:justify-center min-[1320px]:border-t-0">
            {nav.filter((n) => n.href !== "/").map((n) => n.href
              ? <Link key={n.label} href={n.href} className={top}>{t(n.short ?? n.label)}</Link>
              : (
                <details data-menu key={n.label} name="topnav" className="group relative">
                  <summary className={`${top} cursor-pointer list-none`}>{t(n.label)}<ChevronDown size={14} aria-hidden className="transition group-open:rotate-180" /></summary>
                  <div className="absolute left-0 top-full z-50 w-72 group-[:nth-last-of-type(-n+2)]:left-auto group-[:nth-last-of-type(-n+2)]:right-0 rounded-xl border border-line bg-white p-1.5 shadow-raised">
                    {n.items!.map(([l, h]) => <Link key={h} href={h} className="flex min-h-11 items-center rounded-lg px-3 hover:bg-cloud hover:text-blue">{t(l)}</Link>)}
                  </div>
                </details>
              ))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <LangSwitch />
            <Link href="/member/login" aria-label={t("Member Login")} className="btn min-w-11 !gap-1.5 !px-2.5 text-sm sm:!px-4 sm:text-base"><LogIn size={18} aria-hidden className="min-[360px]:max-[399px]:hidden" /><span className="hidden min-[360px]:inline min-[640px]:hidden">{t("Login")}</span><span className="hidden sm:inline">{t("Member Login")}</span></Link>
            <span className="lg:hidden">
              <Sheet side="right" title={t("Menu")} close={t("Close")} triggerLabel={t("Menu")} triggerClass="btn-2 min-w-11 !px-2.5" trigger={<Menu aria-hidden />} testId="menu-button">
                <nav aria-label="Mobile">
                  <Link href="/member/login" className="btn mb-2 w-full">{t("Member Login")}</Link>
                  <MobileMenu sections={nav.map((n) => ({ label: t(n.label), href: n.href, items: n.items?.map(([l, h]) => [t(l), h] as [string, string]) }))} />
                  <Link href="/admin/login" className="link mt-2 px-3">{t("Staff portal")}</Link>
                </nav>
              </Sheet>
            </span>
          </div>
        </div>
      </header>
    </>
  );
}

export async function Footer() {
  const { t } = await getT();
  // Office details come from the published contact page; nothing is shown until the Society supplies them.
  const contact = (await pageBlock("contact"))?.meta ?? {};
  const office = [["Office address", contact.address], ["Office telephone", contact.phone], ["Office email", contact.email], ["Working hours", contact.hours]].filter((x) => x[1]);
  const link = "inline-flex min-h-11 items-center sm:min-h-8 text-sm text-white/85 hover:text-white hover:underline";
  const columns: [string, [string, string][]][] = [
    ["Member Services", [["Member Login", "/member/login"], ["Loans", "/loan-schemes"], ["Savings and Thrift", "/savings"], ["Financial Statements", hasBackend ? "/member/statements" : "/services"], ["All services", "/services"]]],
    ["Society information", [["About the Society", "/about"], ["Board", "/board"], ["Notices and Circulars", "/notices"], ["Transparency and Governance", "/transparency"], ["Forms and Downloads", "/downloads"]]],
    ["Support", [["Contact and Helpdesk", "/contact"], ["Frequently Asked Questions", "/faq"], ["Financial Glossary", "/faq#glossary"], ["Administrator sign in", "/admin/login"]]],
  ];
  return (
    <footer className="on-dark bg-navy text-white">
      <div className="wrap grid grid-cols-2 gap-x-4 gap-y-4 py-6 sm:gap-x-6 sm:gap-y-5 sm:py-8 lg:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <span className="inline-block rounded-lg bg-white p-2"><Image src="/brand/logo-full.png" alt="City Police Co-op. Credit Society Ltd, Hyderabad" width={260} height={56} className="h-auto w-full max-w-[220px]" /></span>
          <p className="mt-3 text-sm text-white/85">{t("City Police Co-operative Credit Society Ltd., Hyderabad")}</p>
          <p className="mt-1 text-sm font-semibold">{t("Your Society. Always Within Reach.")}</p>
        </div>
        {columns.map(([title, links]) => <div key={title}><h2 className="mb-1 font-bold">{t(title)}</h2>
          <ul>{links.map(([l, h]) => <li key={l}><Link className={link} href={h}>{t(l)}</Link></li>)}</ul>
          {title === "Support" && office.length > 0 && <dl className="mt-2 space-y-1 text-sm text-white/85">{office.map(([k, v]) => <div key={k}><dt className="sr-only">{t(k!)}</dt><dd>{v}</dd></div>)}</dl>}
        </div>)}
      </div>
      <div className="wrap flex flex-wrap items-center justify-between gap-2 border-t border-white/15 py-3 text-sm text-white/70"><p>© 2026 {t("City Police Co-operative Credit Society Ltd., Hyderabad")}</p><Link className={link} href="/privacy">{t("Privacy and policies")}</Link></div>
    </footer>
  );
}
