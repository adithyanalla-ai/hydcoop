import { T } from "@/components/T";
import { notFound } from "next/navigation";
import Link from "next/link";
import { publishedById, loc, publicExtras } from "@/data/public";
import { getT } from "@/lib/i18n";
import { fmtDate } from "@/lib/rules";
import { Cover, Prose } from "@/components/public";
import { Gallery } from "@/components/Gallery";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const a = await publishedById((await params).id, "activity");
  if (!a) notFound();
  const { lang, t } = await getT(); const c = loc(a, lang);
  const photos = (await publicExtras()).photos.filter((p) => p.contentId === a.id).map((p) => ({ src: `/api/files/${p.fileId}`, alt: p.alt }));
  return <Prose><article className="max-w-4xl"><p className="eyebrow">{a.category}</p><h1 className="mb-2 text-3xl font-bold">{c.title}</h1><p className="mb-5 text-muted">{fmtDate(a.date)}{a.meta?.venue ? ` · ${a.meta.venue}` : ""}</p>
    <div className="overflow-hidden rounded-2xl"><Cover id={a.imageId ?? undefined} alt={c.title} className="aspect-[16/9]" /></div><p className="mt-5 whitespace-pre-line text-lg">{c.body}</p>
    {photos.length > 0 && <div className="mt-5"><Gallery photos={photos} /></div>}
    {a.attachmentId && <a className="link" href={`/api/files/${a.attachmentId}`}><T s="Related document" /></a>}<p className="mt-4"><Link className="link" href="/activities">← {t("Society Activities")}</Link></p></article></Prose>;
}
