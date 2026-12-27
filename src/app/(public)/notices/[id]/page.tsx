import { T } from "@/components/T";
import { notFound } from "next/navigation";
import Link from "next/link";
import { publishedById, loc } from "@/data/public";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { fmtDate } from "@/lib/rules";
import { Prose } from "@/components/public";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const member = !!(await getSession())?.memberId;
  const n = (await publishedById(id, "notice", member)) ?? (await publishedById(id, "document", member));
  if (!n) notFound();
  const { lang, t } = await getT(); const c = loc(n, lang);
  return <Prose><article className="card max-w-3xl"><p className="eyebrow">{n.category}</p><h1 className="my-2 text-2xl font-bold">{c.title}</h1><p className="mb-4 text-muted">{fmtDate(n.date)}</p><p className="whitespace-pre-line">{c.body}</p>
    {n.attachmentId ? <a className="btn mt-5" href={`/api/files/${n.attachmentId}`}><T s="Download attachment" /></a> : <p className="mt-4 text-sm text-muted"><T s="No attachment has been published." /></p>}
    <p className="mt-4"><Link className="link" href="/notices">← {t("Notices and Circulars")}</Link></p></article></Prose>;
}
