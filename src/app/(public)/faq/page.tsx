import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { published, loc } from "@/data/public";
import { PageHead, Empty } from "@/components/ui";
import { Prose } from "@/components/public";
import { SearchBar } from "@/components/SearchBar";
import { GlossaryList } from "@/components/GlossaryList";
export const metadata: Metadata = { title: "Frequently Asked Questions" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { t, lang } = await getT(); const { q = "" } = await searchParams;
  const items = (await published("faq")).map((f) => ({ id: f.id, ...loc(f, lang) })).filter((f) => `${f.title} ${f.body}`.toLowerCase().includes(q.toLowerCase()));
  return <Prose><PageHead art="helpdesk" title={t("Frequently Asked Questions")} /><SearchBar q={q} />
    <div className="space-y-2">{items.length ? items.map((f) => <details key={f.id} className="card !py-3"><summary className="min-h-8 cursor-pointer font-bold">{f.title}</summary><p className="mt-2 text-muted">{f.body}</p></details>) : <Empty text="No matching question. Try a different word or contact the helpdesk." />}</div>
    <GlossaryList lang={lang} title={t("Financial Glossary")} search={t("Search the glossary")} none={t("No matching term.")} /></Prose>;
}
