import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { published } from "@/data/public";
import { PageHead } from "@/components/ui";
import { Prose, NoticeList } from "@/components/public";
import { SearchBar } from "@/components/SearchBar";
export const metadata: Metadata = { title: "Notices and Circulars" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; c?: string }> }) {
  const { t } = await getT(); const { q = "", c = "" } = await searchParams;
  const all = await published("notice");
  const items = all.filter((n) => (!c || n.category === c) && `${n.title} ${n.body}`.toLowerCase().includes(q.toLowerCase()));
  return <Prose><PageHead art="notices" title={t("Notices and Circulars")} /><SearchBar q={q} c={c} categories={[...new Set(all.map((n) => n.category))]} /><NoticeList items={items} /></Prose>;
}
