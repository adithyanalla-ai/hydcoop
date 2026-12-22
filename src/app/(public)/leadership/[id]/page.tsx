import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { publishedById, published, loc } from "@/data/public";
import { getT } from "@/lib/i18n";
import { Facts } from "@/components/ui";
import { PhotoSlot, Prose } from "@/components/public";

type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const l = publishedById((await params).id, "leader");
  return { title: l ? `${l.meta?.designation} profile` : "Profile" };
}
export default async function Page({ params }: P) {
  const l = publishedById((await params).id, "leader");
  if (!l) notFound();
  const { lang } = await getT();
  const c = loc(l, lang);
  const related = published("activity").slice(0, 2);
  return <Prose>
    <article className="grid gap-8 md:grid-cols-[320px_1fr]">
      <div className="max-w-sm overflow-hidden rounded-2xl border-b-4 border-gold"><PhotoSlot id={l.imageId} alt={c.title} /></div>
      <div className="min-w-0 space-y-6">
        <header><p className="eyebrow">{l.meta?.designation}</p><h1 className="text-3xl font-bold sm:text-4xl">{c.title}</h1></header>
        <Facts cols="sm:grid-cols-3" items={[["Tenure", l.meta?.tenure || "To be supplied"], ["Department designation", l.meta?.department || "To be supplied"], ["Official contact", l.meta?.contact || "Not published"]]} />
        {[["Introduction and background", c.body], ["Responsibilities", l.meta?.responsibilities || "To be supplied."], ["Contributions to the society", l.meta?.contributions || "To be supplied."]].map(([h, b]) => <section key={h}><h2 className="mb-1 text-lg font-bold">{h}</h2><p className="text-muted">{b}</p></section>)}
        <section><h2 className="mb-1 text-lg font-bold">Related society activities</h2>{related.map((a) => <Link key={a.id} className="link block" href={`/activities/${a.id}`}>{loc(a, lang).title}</Link>)}</section>
      </div>
    </article></Prose>;
}
