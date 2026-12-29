import { getT } from "@/lib/i18n";
import { Sheet } from "./Sheet";
import { MoreMark } from "./nav-client";
import Link from "next/link";
import Image from "next/image";
import { LogOut, Bell, Menu, Ellipsis } from "lucide-react";
import { NavLink, MenuCloser } from "./client";
import { LangSwitch, DemoBar } from "./Header";
import { logout } from "@/app/actions/auth";

export type NavItem = { href: string; label: string; icon: React.ReactNode; exact?: boolean; group?: string };
/** Sidebar on large screens (collapsible), bottom bar plus menu on small ones. */
export async function PortalShell({ items, bottom, who, signOut, unread, children }: { items: NavItem[]; bottom?: NavItem[]; who: string; signOut: string; unread?: number; children: React.ReactNode }) {
  const { t } = await getT();
  const tab = "flex min-h-16 flex-col items-center justify-center gap-0.5 px-1 text-center text-[13px] font-semibold leading-tight";
  const link = (i: NavItem) => (
    <NavLink key={i.href} href={i.href} exact={i.exact} className="nav-link flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink hover:bg-cloud hover:text-blue" activeClass="!bg-navy !text-white">
      <span aria-hidden>{i.icon}</span><span className="nav-text">{i.label}</span>
    </NavLink>
  );
  // A heading is placed above the first entry of each group.
  const list = items.flatMap((i, n) => [i.group && i.group !== items[n - 1]?.group ? <p key={`g-${i.group}`} className="nav-text px-3 pb-0.5 pt-3 text-xs font-bold uppercase tracking-wide text-muted">{i.group}</p> : null, link(i)]);
  return (
    <div className="portal">
      <DemoBar />
      <MenuCloser />
      <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-2 border-b border-line bg-white px-3 sm:px-4">
        <div className="flex items-center gap-2">
          <label className="btn-2 hidden cursor-pointer !px-3 lg:inline-flex"><input type="checkbox" id="collapse" className="peer sr-only" aria-label="Collapse sidebar" />☰</label>
          <Link href="/" aria-label="Public website" className="flex min-h-11 items-center"><Image src="/brand/logo-full.png" alt="City Police Co-op. Credit Society" width={204} height={44} className="h-auto w-[140px] min-[400px]:w-[170px] sm:w-[204px]" /></Link>
        </div>
        <div className="flex items-center gap-2">
          {unread !== undefined && <Link href="/member/notifications" className="btn-2 relative !px-3" aria-label={`Notifications, ${unread} unread`}><Bell size={20} aria-hidden />{unread > 0 && <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-crimson text-xs text-white">{unread}</span>}</Link>}
          <LangSwitch />
          {!bottom && <span className="lg:hidden">
            <Sheet side="right" title={who} close={t("Close")} triggerClass="btn-2 min-w-11 !px-3" testId="admin-menu" trigger={<><Menu size={20} aria-hidden /><span className="sr-only">{t("menu")}</span></>}>
              <nav aria-label="All pages">{list}<form action={logout} className="mt-2 border-t border-line pt-2"><button className="flex min-h-11 w-full items-center gap-3 px-3 font-semibold"><LogOut size={20} aria-hidden />{signOut}</button></form></nav>
            </Sheet>
          </span>}
        </div>
      </header>
      <div className="flex">
        <aside className="sidebar sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col overflow-y-auto border-r border-line p-3 lg:flex">
          <p className="nav-text mb-2 px-3 text-sm text-muted">{who}</p>
          <nav aria-label="Portal" className="space-y-0.5">{list}</nav>
          <form action={logout} className="mt-auto pt-3"><button className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 font-semibold hover:bg-cloud"><LogOut size={20} aria-hidden /><span className="nav-text">{signOut}</span></button></form>
        </aside>
        <main id="main" data-portal className="min-w-0 flex-1 bg-cloud p-3 pb-28 min-h-[80dvh] min-[375px]:p-4 min-[375px]:pb-28 sm:p-6 sm:pb-28 lg:pb-8"><div className="mx-auto max-w-[87.5rem]">{children}</div></main>
      </div>
      {bottom && (
        <nav aria-label="Bottom" className="bottom-bar fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
          {bottom.map((i) => <NavLink key={i.href} href={i.href} exact={i.exact} className={`${tab} text-muted`} activeClass="!text-navy bg-pale"><span aria-hidden>{i.icon}</span>{i.label}</NavLink>)}
          <Sheet title={t("More")} close={t("Close")} triggerClass={`${tab} text-muted has-[[data-active]]:bg-pale has-[[data-active]]:text-navy`} testId="more-button"
            trigger={<MoreMark others={bottom.map((i) => i.href)}><Ellipsis size={20} aria-hidden />{t("More")}</MoreMark>}>
            <nav aria-label="All pages">
              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 min-[360px]:gap-x-2">
                {items.filter((i) => !bottom.some((b) => b.href === i.href)).map((i) => <NavLink key={i.href} href={i.href} exact={i.exact} className="flex min-h-12 items-center gap-2.5 rounded-lg px-2 py-1 text-sm font-medium leading-snug" activeClass="!bg-navy !text-white"><span aria-hidden className="shrink-0">{i.icon}</span>{i.label}</NavLink>)}
              </div>
              <form action={logout} className="mt-2 border-t border-line pt-2"><button className="flex min-h-11 w-full items-center gap-3 px-2 font-semibold"><LogOut size={20} aria-hidden />{signOut}</button></form>
            </nav>
          </Sheet>
        </nav>
      )}
    </div>
  );
}
