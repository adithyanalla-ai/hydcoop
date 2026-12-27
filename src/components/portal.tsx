import { T } from "@/components/T";
import Link from "next/link";
import Image from "next/image";
import { LogOut, Bell } from "lucide-react";
import { NavLink, MenuCloser } from "./client";
import { LangSwitch, DemoBar } from "./Header";
import { logout } from "@/app/actions/auth";

export type NavItem = { href: string; label: string; icon: React.ReactNode; exact?: boolean; group?: string };
/** Sidebar on large screens (collapsible), bottom bar plus menu on small ones. */
export async function PortalShell({ items, bottom, who, signOut, unread, children }: { items: NavItem[]; bottom?: NavItem[]; who: string; signOut: string; unread?: number; children: React.ReactNode }) {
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
      <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-2 border-b border-line bg-white px-4">
        <div className="flex items-center gap-2">
          <label className="btn-2 hidden cursor-pointer !px-3 lg:inline-flex"><input type="checkbox" id="collapse" className="peer sr-only" aria-label="Collapse sidebar" />☰</label>
          <Link href="/" aria-label="Public website"><Image src="/brand/logo-full.png" alt="City Police Co-op. Credit Society" width={204} height={44} className="h-auto w-[170px] sm:w-[204px]" /></Link>
        </div>
        <div className="flex items-center gap-2">
          {unread !== undefined && <Link href="/member/notifications" className="btn-2 relative !px-3" aria-label={`Notifications, ${unread} unread`}><Bell size={20} aria-hidden />{unread > 0 && <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-crimson text-xs text-white">{unread}</span>}</Link>}
          <LangSwitch />
          <details data-menu className="relative lg:hidden"><summary className="btn-2 list-none !px-3">{who.slice(0, 1)}<span className="sr-only">{" "}<T s="menu" /></span></summary>
            <nav aria-label="All pages" className="absolute right-0 top-full z-50 mt-1 max-h-[65vh] w-72 overflow-y-auto rounded-2xl border border-line bg-white p-2 shadow-xl">{list}
              <form action={logout}><button className="flex min-h-11 w-full items-center gap-3 px-3 font-semibold"><LogOut size={20} aria-hidden />{signOut}</button></form></nav></details>
        </div>
      </header>
      <div className="flex">
        <aside className="sidebar sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col overflow-y-auto border-r border-line p-3 lg:flex">
          <p className="nav-text mb-2 px-3 text-sm text-muted">{who}</p>
          <nav aria-label="Portal" className="space-y-0.5">{list}</nav>
          <form action={logout} className="mt-auto pt-3"><button className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 font-semibold hover:bg-cloud"><LogOut size={20} aria-hidden /><span className="nav-text">{signOut}</span></button></form>
        </aside>
        <main id="main" data-portal className="min-w-0 flex-1 bg-cloud p-4 pb-28 sm:p-6 sm:pb-28 lg:pb-8"><div className="mx-auto max-w-[87.5rem]">{children}</div></main>
      </div>
      {bottom && (
        <nav aria-label="Bottom" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
          {bottom.map((i) => <NavLink key={i.href} href={i.href} exact={i.exact} className="flex min-h-16 flex-col items-center justify-center gap-0.5 px-1 text-center text-[13px] font-semibold leading-tight text-muted" activeClass="!text-navy bg-pale"><span aria-hidden>{i.icon}</span>{i.label}</NavLink>)}
        </nav>
      )}
    </div>
  );
}
