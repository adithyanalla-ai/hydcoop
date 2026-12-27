import Link from "next/link";
import type { Service } from "@/lib/services";

export function ServiceTiles({ items, t, className = "grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 md:grid-cols-3" }: { items: Service[]; t: (s: string) => string; className?: string }) {
  return (
    <ul className={className}>
      {items.map(({ label, href, icon: Icon }) => (
        <li key={label}>
          <Link href={href} data-testid="service-tile" className="card art-card flex h-full items-center gap-3 !p-3">
            <span className="tile-icon"><Icon size={20} strokeWidth={1.75} aria-hidden /></span>
            <span className="min-w-0 text-sm font-semibold leading-snug">{t(label)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
