import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Menu, LogIn, Globe, Check } from "lucide-react";
import { getT } from "@/lib/i18n";
import { LANGS, LANG_NAMES } from "@/lib/lang";
import { setLanguage } from "@/app/actions-lang";
import { MenuCloser } from "./client";
import { showsFictional, pageBlock } from "@/data/public";

export const NAV: { label: string; short?: string; href?: string; items?: [string, string][] }[] = [
  { label: "Home", href: "/" },
  { label: "About Us", items: [["About the Society", "/about"], ["History and Objectives", "/history"], ["Membership", "/membership"], ["Society Activities", "/activities"], ["Photo Gallery", "/gallery"], ["Transparency and Governance", "/transparency"], ["Former Committees", "/former-committees"]] },
  { label: "Board of Co-op Credit Society", short: "Board", href: "/board" },
  { label: "Member Services", items: [["Member Login", "/member/login"], ["Apply for Membership", "/membership/apply"], ["Account Activation", "/member/forgot-password#activation"], ["Forms and Downloads", "/downloads"], ["Frequently Asked Questions", "/faq"]] },
  { label: "Loans and Savings", items: [["Loan Schemes", "/loan-schemes"], ["Savings and Deposits", "/savings"]] },
  { label: "Welfare", href: "/welfare" }, { label: "Notices", href: "/notices" }, { label: "Contact", href: "/contact" },
];

export async function LangSwitch() {
  const { lang, t } = await getT();
  return (
    <details data-menu name="topnav" className="relative shrink-0">
      <summary className="btn-2 list-none !gap-1.5 !px-2.5 text-sm" aria-label={t("Language")} data-testid="lang-menu"><Globe size={16} aria-hidden /><span lang={lang} className="max-[379px]:sr-only">{lang === "en" ? "EN" : LANG_NAMES[lang]}</span></summary>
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

export async function Header() {
  const { t } = await getT();
  const top = "flex min-h-11 items-center gap-1 rounded-lg px-2.5 font-medium text-ink hover:bg-cloud hover:text-blue";
  return (
    <>
      <DemoBar />
      <header className="sticky top-0 z-40 border-b border-line bg-white">
        <MenuCloser />
        <div className="wrap flex min-h-16 flex-wrap items-center gap-x-3">
          <Link href="/" className="shrink-0" aria-label={t("City Police Co-operative Credit Society Ltd., Hyderabad")}>
            <Image src="/brand/logo-full.png" alt="City Police Co-op. Credit Society Ltd, Hyderabad" width={232} height={50} priority className="h-auto w-[150px] min-[380px]:w-[180px]" />
          </Link>
          {/* Wraps to its own line when a language needs more room than one row gives. */}
          <nav aria-label="Primary" className="order-3 hidden w-full flex-wrap items-center text-sm min-[1280px]:order-none min-[1280px]:flex min-[1280px]:w-auto min-[1280px]:flex-1 min-[1280px]:justify-center">
            {NAV.filter((n) => n.href !== "/").map((n) => n.href
              ? <Link key={n.label} href={n.href} className={top}>{t(n.short ?? n.label)}</Link>
              : (
                <details data-menu key={n.label} name="topnav" className="group relative">
                  <summary className={`${top} cursor-pointer list-none`}>{t(n.label)}<ChevronDown size={14} aria-hidden className="transition group-open:rotate-180" /></summary>
                  <div className="absolute left-0 top-full z-50 w-72 rounded-xl border border-line bg-white p-1.5 shadow-raised">
                    {n.items!.map(([l, h]) => <Link key={h} href={h} className="flex min-h-11 items-center rounded-lg px-3 hover:bg-cloud hover:text-blue">{t(l)}</Link>)}
                  </div>
                </details>
              ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <LangSwitch />
            <Link href="/member/login" className="btn !hidden sm:!inline-flex !px-4"><LogIn size={18} aria-hidden />{t("Member Login")}</Link>
            <details data-menu className="min-[1280px]:hidden">
              <summary className="btn-2 !px-3 list-none" aria-label="Menu"><Menu aria-hidden /></summary>
              <nav aria-label="Mobile" className="drawer absolute right-0 top-full h-[calc(100dvh-4rem)] w-[min(22rem,90vw)] overflow-y-auto overscroll-contain border-l border-line bg-white p-4 pb-32 shadow-[0_0_0_100vmax_rgb(19_43_80/0.45)]">
                <Link href="/member/login" className="btn mb-3 w-full">{t("Member Login")}</Link>
                {NAV.map((n) => (
                  <div key={n.label}>
                    {n.href ? <Link className="flex min-h-11 items-center border-b border-line font-semibold" href={n.href}>{t(n.label)}</Link>
                      : <><p className="eyebrow mt-4">{t(n.label)}</p>{n.items!.map(([l, h]) => <Link key={h} className="flex min-h-11 items-center" href={h}>{t(l)}</Link>)}</>}
                  </div>
                ))}
                <Link href="/admin/login" className="link mt-3">{t("Staff portal")}</Link>
              </nav>
            </details>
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
  const link = "inline-flex min-h-9 items-center text-white/85 hover:text-white hover:underline";
  return (
    <footer className="on-dark bg-navy text-white">
      <div className="wrap grid gap-6 py-8 md:grid-cols-4">
        <div className="md:col-span-2">
          <span className="inline-block rounded-lg bg-white p-2"><Image src="/brand/logo-full.png" alt="City Police Co-op. Credit Society Ltd, Hyderabad" width={260} height={56} className="h-auto w-full max-w-[240px]" /></span>
          <p className="mt-3 font-semibold">{t("Your Society. Always Within Reach.")}</p>
        </div>
        <div><h2 className="mb-2 font-bold">{t("Important links")}</h2>
          <ul>{[["All services", "/services"], ["Notices and Circulars", "/notices"], ["Forms and Downloads", "/downloads"], ["Transparency and Governance", "/transparency"], ["Privacy and policies", "/privacy"], ["Administrator sign in", "/admin/login"]].map(([l, h]) => <li key={h}><Link className={link} href={h}>{t(l)}</Link></li>)}</ul></div>
        <div><h2 className="mb-2 font-bold">{t("Office")}</h2>
          {office.length ? <dl className="space-y-1 text-white/85">{office.map(([k, v]) => <div key={k}><dt className="sr-only">{t(k!)}</dt><dd>{v}</dd></div>)}</dl> : <Link className={link} href="/contact">{t("Contact and Helpdesk")}</Link>}</div>
      </div>
      <p className="wrap border-t border-white/15 py-4 text-sm text-white/70">© 2026 {t("City Police Co-operative Credit Society Ltd., Hyderabad")}</p>
    </footer>
  );
}
