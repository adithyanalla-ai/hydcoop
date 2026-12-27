import Link from "next/link";
import { Pin, Download, CalendarDays, UserRound } from "lucide-react";
import type { Content } from "@/data/types";
import { fmtDate } from "@/lib/rules";
import { getT } from "@/lib/i18n";
import { loc } from "@/data/public";
import { isLaunchPresentation } from "@/lib/presentation";
import { Empty, Badge } from "./ui";

export function PhotoSlot({ id, alt, className = "aspect-[4/5]" }: { id?: string; alt: string; className?: string }) {
  return id
    // eslint-disable-next-line @next/next/no-img-element -- served by the authorised file route
    ? <img src={`/api/files/${id}`} alt={alt} loading="lazy" className={`${className} w-full object-cover`} />
    : <div className={`${className} grid w-full place-content-center justify-items-center gap-2 bg-gradient-to-b from-cloud to-white p-4 text-center text-muted`}><UserRound size={44} aria-hidden className="text-blue/50" /><span className="text-sm">Photograph awaited</span></div>;
}
export async function NoticeList({ items, base = "/notices" }: { items: Content[]; base?: string }) {
  const { lang } = await getT();
  if (!items.length) return <Empty text="Nothing to show yet." />;
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
      {items.map((n) => (
        <li key={n.id} className="flex gap-4 p-4 sm:p-5">
          <time dateTime={n.date} className="hidden w-24 shrink-0 text-sm font-semibold text-navy sm:block">{fmtDate(n.date)}</time>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {n.pinned && <Pin size={16} aria-label="Pinned" className="text-blue" />}{n.priority && <Badge value="Priority" />}
              <span className="text-sm text-muted">{n.category}<span className="sm:hidden"> · {fmtDate(n.date)}</span></span>
            </div>
            <Link href={`${base}/${n.id}`} className="block py-1 text-lg font-bold hover:text-blue">{loc(n, lang).title}</Link>
            {n.attachmentId && <a className="link" href={`/api/files/${n.attachmentId}`}><Download size={16} aria-hidden />Download attachment</a>}
          </div>
        </li>
      ))}
    </ul>
  );
}
export async function ActivityCards({ items }: { items: Content[] }) {
  const { lang } = await getT();
  if (!items.length) return <Empty text="Nothing to show yet." />;
  return (
    <ul className="auto-grid">
      {items.map((a) => (
        <li key={a.id} className="group overflow-hidden rounded-2xl border border-line bg-white">
          <Link href={`/activities/${a.id}`}>
            {a.imageId && <Cover id={a.imageId} alt={loc(a, lang).title} />}
            <div className="p-4"><p className="eyebrow">{a.category}</p><h3 className="mt-1 text-lg font-bold group-hover:text-blue">{loc(a, lang).title}</h3>
              <p className="mt-2 flex items-center gap-2 text-sm text-muted"><CalendarDays size={16} aria-hidden />{fmtDate(a.date)}</p></div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
export function Cover({ id, alt, className = "aspect-[3/2]" }: { id?: string; alt: string; className?: string }) {
  return id
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={`/api/files/${id}`} alt={alt} loading="lazy" className={`${className} w-full object-cover`} />
    : <div className={`${className} grid w-full place-items-center bg-cloud p-4 text-center text-sm text-muted`}>Event photograph awaited from the Society</div>;
}
export function Prose({ children }: { children: React.ReactNode }) {
  return <div className="wrap py-8"><div>{children}</div></div>;
}
export function Placeholder({ children }: { children: React.ReactNode }) {
  if (isLaunchPresentation()) return null;
  return <p className="rounded-xl border border-dashed border-line bg-cloud p-4 text-navy"><strong>Awaiting official content.</strong> {children}</p>;
}
/** An administrator-edited block, with an honest placeholder until it is published. */
export function PageText({ block, lang, children }: { block?: Content; lang: string; children: React.ReactNode }) {
  return block ? <p className="whitespace-pre-line">{loc(block, lang).body}</p> : <Placeholder>{children}</Placeholder>;
}
