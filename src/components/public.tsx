import { T } from "@/components/T";
import Link from "next/link";
import Image from "next/image";
import { Pin, Download, CalendarDays, UserRound } from "lucide-react";
import type { Content } from "@/data/types";
import { fmtDate } from "@/lib/rules";
import { getT } from "@/lib/i18n";
import { loc } from "@/data/public";
import { isLaunchPresentation } from "@/lib/presentation";
import { Empty, Badge } from "./ui";

export function PhotoSlot({ id, alt, className = "aspect-[4/5]" }: { id?: string; alt: string; className?: string }) {
  if (!id && isLaunchPresentation()) return null;
  return id
    // eslint-disable-next-line @next/next/no-img-element -- served by the authorised file route
    ? <img src={`/api/files/${id}`} alt={alt} loading="lazy" className={`${className} w-full object-cover`} />
    : <div className={`${className} grid w-full place-content-center justify-items-center gap-2 bg-gradient-to-b from-cloud to-white p-4 text-center text-muted`}><UserRound size={44} aria-hidden className="text-blue/50" /><span className="text-sm"><T s="Photograph awaited" /></span></div>;
}
export async function NoticeList({ items, base = "/notices" }: { items: Content[]; base?: string }) {
  const { lang } = await getT();
  if (!items.length) return <Empty text={(await getT()).t("Nothing is published at present.")} />;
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
            <Link href={`${base}/${n.id}`} className="block py-2 text-lg font-bold hover:text-blue">{loc(n, lang).title}</Link>
            {n.attachmentId && <a className="link" href={`/api/files/${n.attachmentId}`}><Download size={16} aria-hidden /><T s="Download attachment" /></a>}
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
    : <div className={`${className} grid w-full place-items-center bg-cloud p-4 text-center text-sm text-muted`}><T s="Event photograph awaited from the Society" /></div>;
}
export function Prose({ children }: { children: React.ReactNode }) {
  return <div className="wrap py-8"><div>{children}</div></div>;
}
export function Placeholder({ children }: { children: React.ReactNode }) {
  if (isLaunchPresentation()) return null;
  return <p className="rounded-xl border border-dashed border-line bg-cloud p-4 text-navy"><strong><T s="Awaiting official content." /></strong> {children}</p>;
}
/** An administrator-edited block, with an honest placeholder until it is published. */
export function PageText({ block, lang, children }: { block?: Content; lang: string; children: React.ReactNode }) {
  return block ? <p className="whitespace-pre-line">{loc(block, lang).body}</p> : <Placeholder>{children}</Placeholder>;
}

/** The shared opening of every public page: a title band aligned to the same grid as the header and footer. */
export function PageShell({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <>
      <div className="border-b border-line bg-cloud"><div className="wrap py-6 sm:py-8">
        <h1 className="title-page font-bold">{title}</h1>
        {intro && <p className="mt-2 max-w-3xl text-muted">{intro}</p>}
      </div></div>
      <div className="wrap section">{children}</div>
    </>
  );
}
/** An editorial row: heading on the left, text on the right. */
export function Block({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-28 gap-2 border-b border-line py-6 first:pt-0 last:border-0 last:pb-0 md:grid-cols-[14rem_1fr] md:gap-8 lg:grid-cols-[18rem_1fr]">
      <h2 className="text-lg font-bold text-navy">{title}</h2>
      <div className="min-w-0 max-w-3xl space-y-3">{children}</div>
    </section>
  );
}
/** Shown in place of a form that needs the member system, so nothing can be typed into a site with no verified backend. */
export async function Unavailable({ title }: { title: string }) {
  const { t } = await getT();
  return (
    <div className="wrap section">
      <div className="card mx-auto max-w-md !p-6 text-center sm:!p-8" data-testid="unavailable">
        <Image src="/brand/emblem.png" alt="" width={56} height={56} className="mx-auto mb-3 h-14 w-auto" />
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-muted">{t("Online member services are not open yet. Please contact the Society office.")}</p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link className="btn" href="/contact">{t("Contact Society Office")}</Link>
          <Link className="btn-2" href="/services">{t("Explore Services")}</Link>
        </div>
      </div>
    </div>
  );
}
