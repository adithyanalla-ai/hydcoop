"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";

export interface Section { label: string; href?: string; items?: [string, string][] }
/** The public phone menu: one section open at a time, the current page marked. */
export function MobileMenu({ sections }: { sections: Section[] }) {
  const path = usePathname();
  const link = (label: string, href: string, cls: string) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
    className={`flex min-h-11 items-center rounded-lg px-3 aria-[current=page]:bg-navy aria-[current=page]:text-white ${cls}`}>{label}</Link>;
  return (
    <ul className="divide-y divide-line">
      {sections.map((s) => <li key={s.label} className="py-1">
        {s.href ? link(s.label, s.href, "font-semibold")
          : <details name="mobile-nav" className="group" open={s.items!.some(([, h]) => h === path) || undefined}>
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg px-3 font-semibold">{s.label}<ChevronDown size={18} aria-hidden className="transition group-open:rotate-180" /></summary>
              <div className="mb-1 ml-3 border-l-2 border-line pl-1">{s.items!.map(([l, h]) => link(l, h, ""))}</div>
            </details>}
      </li>)}
    </ul>
  );
}

/** The "More" tab is marked when the page shown belongs to none of the other four tabs. */
export function MoreMark({ others, children }: { others: string[]; children: React.ReactNode }) {
  const path = usePathname();
  const on = !others.some((h) => path === h || path.startsWith(h + "/"));
  return <span data-active={on || undefined} className="flex w-full flex-col items-center justify-center gap-0.5">{children}</span>;
}
