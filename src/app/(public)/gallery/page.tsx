import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { albums } from "@/data/gallery";
import { Empty } from "@/components/ui";
import { PageShell } from "@/components/public";
import { Gallery } from "@/components/Gallery";
import { fmtDate } from "@/lib/rules";

export const metadata: Metadata = { title: "Photo Gallery" };
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { t, lang } = await getT();
  const { c = "" } = await searchParams;
  const all = await albums(lang);
  const categories = [...new Set(all.map((a) => a.category))];
  const shown = all.filter((a) => !c || a.category === c);
  const labels = { viewer: t("Photograph viewer"), previous: t("Previous"), next: t("Next"), close: t("Close") };
  return <PageShell title={t("Photo Gallery")} intro={t("Approved photographs from society events.")}>
    {categories.length > 1 && <nav aria-label={t("Categories")} className="mb-5 flex flex-wrap gap-2">{["", ...categories].map((k) => <Link key={k} className={k === c ? "btn" : "btn-2"} aria-current={k === c ? "true" : undefined} href={k ? `?c=${encodeURIComponent(k)}` : "/gallery"}>{k ? t(k) : t("All")}</Link>)}</nav>}
    {!shown.length ? <Empty text="Nothing is published at present." /> : <div className="space-y-8">{shown.map((a) => (
      <section key={a.id} className="space-y-3"><div><h2 className="title-section font-bold">{t(a.title)}</h2>
        <p className="text-sm text-muted">{[t(a.category), a.date ? fmtDate(a.date) : ""].filter(Boolean).join(" · ")}</p>{a.description && <p className="max-w-3xl">{a.description}</p>}</div>
        <Gallery photos={a.photos} labels={labels} /></section>))}</div>}
  </PageShell>;
}
