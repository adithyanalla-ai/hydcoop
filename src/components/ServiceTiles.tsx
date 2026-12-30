import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import type { Service } from "@/lib/services";
import { PUBLIC_PAGE } from "@/lib/service-info";
import { isLaunchPresentation } from "@/lib/presentation";
import { hasBackend } from "@/lib/config";

// Online journeys that cannot be started while member services are closed.
const CLOSED = ["/membership/apply", "/membership/status", "/member/activate"];

export function ServiceTiles({ items, t, className = "grid grid-cols-[repeat(auto-fill,minmax(min(9.5rem,100%),1fr))] gap-2.5 md:grid-cols-3", more }: { items: Service[]; t: (s: string) => string; className?: string; more?: { href: string; label: string } }) {
  return (
    <ul className={className}>
      {items.filter((s) => hasBackend || !isLaunchPresentation() || !CLOSED.includes(s.href)).map(({ label, href, icon: Icon }) => (
        <li key={label} className="@container min-w-0">
          <Link href={!hasBackend && isLaunchPresentation() ? PUBLIC_PAGE[href] ?? href : href} data-testid="service-tile" className="card art-card flex h-full flex-col items-start gap-2 !p-3 @[12rem]:flex-row @[12rem]:items-center @[12rem]:gap-3">
            <span className="tile-icon"><Icon size={20} strokeWidth={1.75} aria-hidden /></span>
            <span className="min-w-0 text-sm font-semibold leading-snug">{t(label)}</span>
          </Link>
        </li>
      ))}
      {more && <li className="@container min-w-0"><Link href={more.href} className="card art-card flex h-full flex-col items-start gap-2 !bg-navy !p-3 text-white @[12rem]:flex-row @[12rem]:items-center @[12rem]:gap-3"><span className="tile-icon"><LayoutGrid size={20} strokeWidth={1.75} aria-hidden /></span><span className="min-w-0 text-sm font-semibold leading-snug">{more.label}</span></Link></li>}
    </ul>
  );
}
