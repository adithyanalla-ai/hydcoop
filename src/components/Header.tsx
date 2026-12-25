import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Menu, LogIn } from "lucide-react";
import { getT } from "@/lib/i18n";
import { setLanguage } from "@/app/actions-lang";
import { MenuCloser } from "./client";
import { showsFictional } from "@/data/public";

export const NAV: { label: string; href?: string; items?: [string, string][] }[] = [
  { label: "Home", href: "/" },
  { label: "About Us", items: [["About the Society", "/about"], ["History and Objectives", "/history"], ["Membership", "/membership"], ["Society Activities", "/activities"], ["Photo Gallery", "/gallery"], ["Transparency and Governance", "/transparency"], ["Former Committees", "/former-committees"]] },
  { label: "Board of Co-op Credit Society", href: "/board" },
  { label: "Member Services", items: [["Member Login", "/member/login"], ["Apply for Membership", "/membership/apply"], ["Account Activation", "/member/forgot-password#activation"], ["Forms and Downloads", "/downloads"], ["Frequently Asked Questions", "/faq"]] },
  { label: "Loans and Savings", items: [["Loan Schemes", "/loan-schemes"], ["Savings and Deposits", "/savings"]] },
  { label: "Welfare", href: "/welfare" }, { label: "Notices", href: "/notices" }, { label: "Contact", href: "/contact" },
];

export async function LangSwitch() {
  const { lang } = await getT();
  return (
    <form action={setLanguage}>
      <button className="btn-2 !min-h-11 !px-3 text-sm" name="lang" value={lang === "en" ? "te" : "en"} lang={lang === "en" ? "te" : "en"}>
        {lang === "en" ? "తెలుగు" : "English"}
      </button>
    </form>
  );
}
export async function DemoBar() {
  const { t } = await getT();
  return (await showsFictional()) ? <p className="bg-deep px-4 py-1.5 text-center text-sm text-ivory">{t("Demonstration environment — all figures, people and notices are fictional.")}</p> : null;
}

export async function Header() {
  const { t } = await getT();
  return (
    <>
      <DemoBar />
      <header className="sticky top-0 z-40 border-b border-line bg-white shadow-card">
        <MenuCloser />
        <div className="wrap flex min-h-16 items-center justify-between gap-2">
          <Link href="/" className="shrink-0" aria-label={t("City Police Co-operative Credit Society Ltd., Hyderabad")}>
            <Image src="/brand/logo-full.png" alt="City Police Co-op. Credit Society Ltd, Hyderabad" width={232} height={50} priority className="h-auto w-[150px] min-[380px]:w-[184px] sm:w-[208px]" />
          </Link>
          <div className="flex items-center gap-2">
            <LangSwitch />
            <Link href="/member/login" className="btn !hidden sm:!inline-flex"><LogIn size={18} aria-hidden />{t("Member Login")}</Link>
            <details data-menu className="min-[1200px]:hidden">
              <summary className="btn-2 !px-3 list-none" aria-label="Menu"><Menu aria-hidden /></summary>
              <nav aria-label="Mobile" className="drawer absolute right-0 top-full h-[calc(100dvh-4rem)] w-[min(22rem,90vw)] overflow-y-auto overscroll-contain border-l border-line bg-white p-4 pb-32 shadow-[0_0_0_100vmax_rgb(24_54_43/0.45)]">
                <div className="mb-3 grid gap-2"><Link href="/member/login" className="btn">{t("Member Login")}</Link><Link href="/admin/login" className="btn-2">{t("Staff portal")}</Link></div>
                <div>
                  {NAV.map((n) => (
                    <div key={n.label}>
                      {n.href ? <Link className="flex min-h-11 items-center font-bold" href={n.href}>{t(n.label)}</Link>
                        : <><p className="eyebrow mt-3">{t(n.label)}</p>{n.items!.map(([l, h]) => <Link key={h} className="flex min-h-11 items-center" href={h}>{t(l)}</Link>)}</>}
                    </div>
                  ))}
                </div>
              </nav>
            </details>
          </div>
        </div>
        <nav aria-label="Primary" className="wrap hidden gap-1 border-t border-line text-[15px] min-[1200px]:flex">
          {NAV.map((n) => n.href
            ? <Link key={n.label} href={n.href} className="flex min-h-11 items-center rounded-lg px-3 font-semibold hover:bg-sage">{t(n.label)}</Link>
            : (
              <details data-menu key={n.label} name="topnav" className="group relative">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-lg px-3 font-semibold hover:bg-sage">{t(n.label)}<ChevronDown size={16} aria-hidden className="transition group-open:rotate-180" /></summary>
                <div className="absolute left-0 top-full z-50 w-72 rounded-2xl border border-line bg-white p-2 shadow-xl">
                  {n.items!.map(([l, h]) => <Link key={h} href={h} className="flex min-h-11 items-center rounded-lg px-3 hover:bg-sage">{t(l)}</Link>)}
                </div>
              </details>
            ))}
        </nav>
      </header>
    </>
  );
}

export async function Footer() {
  const { t } = await getT();
  return (
    <footer className="border-t-4 border-gold bg-ivory">
      <div className="wrap grid gap-6 py-8 md:grid-cols-4">
        <div className="md:col-span-2">
          <Image src="/brand/logo-full.png" alt="City Police Co-op. Credit Society Ltd, Hyderabad" width={320} height={69} className="h-auto w-full max-w-[320px]" />
          <p className="mt-3 font-display font-bold">{t("Your Society. Always Within Reach.")}</p>
        </div>
        <div><h2 className="mb-2 font-bold">{t("Important links")}</h2>
          <ul>{[["Loan Schemes", "/loan-schemes"], ["Notices and Circulars", "/notices"], ["Forms and Downloads", "/downloads"], ["Transparency and Governance", "/transparency"], ["Privacy and policies", "/privacy"]].map(([l, h]) => <li key={h}><Link className="inline-flex min-h-9 items-center hover:underline" href={h}>{t(l)}</Link></li>)}
            <li><Link className="inline-flex min-h-9 items-center hover:underline" href="/admin/login">{t("Administrator sign in")}</Link></li></ul></div>
        <div><h2 className="mb-2 font-bold">{t("Office")}</h2>
          <p className="text-muted">Office address: <em>to be supplied</em><br />Telephone: <em>to be supplied</em><br />Email: <em>to be supplied</em><br />Working hours: <em>to be supplied</em></p></div>
      </div>
      <p className="wrap border-t border-gold/30 py-4 text-sm text-muted">© 2026 {t("City Police Co-operative Credit Society Ltd., Hyderabad")}</p>
    </footer>
  );
}
