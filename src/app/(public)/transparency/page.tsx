import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { published } from "@/data/public";
import { PageHead } from "@/components/ui";
import { Prose, NoticeList } from "@/components/public";
import { SearchBar } from "@/components/SearchBar";
export const metadata: Metadata = { title: "Transparency and Governance" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; c?: string }> }) {
  const { t } = await getT(); const { q = "", c = "" } = await searchParams;
  const all = await published("document");
  return <Prose><PageHead art="transparency" title={t("Transparency and Governance")} intro="Only documents approved for publication are listed. Member records are never published here." />
    <SearchBar q={q} c={c} categories={[...new Set(all.map((d) => d.category))]} />
    <NoticeList items={all.filter((d) => (!c || d.category === c) && `${d.title} ${d.category}`.toLowerCase().includes(q.toLowerCase()))} /></Prose>;
}
