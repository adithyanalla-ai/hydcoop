import { notFound } from "next/navigation";
import Link from "next/link";
import { publishedById, loc } from "@/data/public";
import { getT } from "@/lib/i18n";
import { fmtDate } from "@/lib/rules";
import { Cover, Prose } from "@/components/public";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const a = await publishedById((await params).id, "activity");
  if (!a) notFound();
  const { lang, t } = await getT(); const c = loc(a, lang);
  return <Prose><article className="max-w-4xl"><p className="eyebrow">{a.category}</p><h1 className="mb-2 text-3xl font-bold">{c.title}</h1><p className="mb-5 text-muted">{fmtDate(a.date)}{a.meta?.venue ? ` · ${a.meta.venue}` : ""}</p>
    <div className="overflow-hidden rounded-2xl"><Cover id={a.imageId ?? undefined} alt={c.title} className="aspect-[16/9]" /></div><p className="mt-5 whitespace-pre-line text-lg">{c.body}</p>
    {a.attachmentId && <a className="link" href={`/api/files/${a.attachmentId}`}>Related document</a>}<p className="mt-4"><Link className="link" href="/activities">← {t("Society Activities")}</Link></p></article></Prose>;
}
