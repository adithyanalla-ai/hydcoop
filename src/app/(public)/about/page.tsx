import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getT } from "@/lib/i18n";
import { published, pageBlock, loc } from "@/data/public";
import { PageShell, Block } from "@/components/public";
import { Facts } from "@/components/ui";
import { ABOUT_SECTIONS, OFFICIAL_FIELDS } from "@/lib/about";
import { albums } from "@/data/gallery";
import { GALLERY_APPROVED, SOCIETY_PHOTOS } from "@/lib/society-photos";

export const metadata: Metadata = { title: "About the Society" };
export default async function Page() {
  const { t, lang } = await getT();
  const pages = await published("page");
  const block = (slot: string) => pages.find((p) => p.category === slot);
  const milestones = pages.filter((p) => p.category === "Milestone").sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.meta?.year ?? "").localeCompare(b.meta?.year ?? ""));
  const achievements = block("achievements");
  const meta = { ...(await pageBlock("contact"))?.meta, ...block("official")?.meta } as Record<string, string>;
  const official = OFFICIAL_FIELDS.filter(([k]) => meta[k]).map(([k, label]) => [t(label), meta[k]] as [string, string]);
  const photos = (await albums(lang)).flatMap((a) => a.photos).slice(0, 4);
  return <PageShell title={t("About the Society")} intro={t("A member-owned co-operative credit society for the Hyderabad city police fraternity.")}>
    <nav aria-label={t("On this page")} data-scroll className="-mx-3 mb-4 flex gap-x-5 overflow-x-auto whitespace-nowrap px-3 min-[360px]:-mx-4 min-[360px]:px-4 text-sm sm:mx-0 sm:mb-6 sm:flex-wrap sm:gap-y-1 sm:px-0">{ABOUT_SECTIONS.map((s) => <a key={s.slot} className="link" href={`#${s.slot}`}>{t(s.title)}</a>)}</nav>
    {GALLERY_APPROVED && <Image src={SOCIETY_PHOTOS[1].src} alt={t("A Society gathering")} width={1280} height={851} sizes="(min-width: 1280px) 1200px, 100vw" className="mb-6 aspect-[21/8] w-full rounded-2xl object-cover" />}
    {ABOUT_SECTIONS.map((s) => {
      const b = block(s.slot);
      return <Block key={s.slot} id={s.slot} title={t(s.title)}>
        <p className="whitespace-pre-line">{b ? loc(b, lang).body : t(s.text)}</p>
        {s.slot === "history" && milestones.length > 0 && <ol className="border-l-2 border-line" data-testid="milestones">{milestones.map((m) => <li key={m.id} className="relative pb-3 pl-5 last:pb-0"><span aria-hidden className="absolute -left-[7px] top-1.5 size-3 rounded-full bg-blue" />
          <p className="font-bold">{m.meta?.year ? `${m.meta.year} · ` : ""}{loc(m, lang).title}</p><p className="whitespace-pre-line text-muted">{loc(m, lang).body}</p></li>)}</ol>}
        {s.links && <p className="flex flex-wrap gap-x-5 gap-y-1">{s.links.map(([l, h]) => <Link key={h} className="link" href={h}>{t(l)}</Link>)}</p>}
      </Block>;
    })}
    {achievements && <Block title={t("Institutional achievements")}><p className="whitespace-pre-line">{loc(achievements, lang).body}</p></Block>}
    {photos.length > 0 && <Block id="activities" title={t("Society activities")}><ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">{photos.map((p) => <li key={p.src}>
      {/* eslint-disable-next-line @next/next/no-img-element -- authorised file route */}
      <img src={p.src} alt={p.alt} loading="lazy" className="aspect-[3/2] w-full rounded-lg object-cover" /></li>)}</ul><Link className="link" href="/gallery">{t("Photo Gallery")}</Link></Block>}
    {official.length > 0 && <Block id="official" title={t("Official information")}><Facts cols="sm:grid-cols-2" items={official} /></Block>}
  </PageShell>;
}
