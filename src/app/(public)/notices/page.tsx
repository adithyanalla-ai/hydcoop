import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { published } from "@/data/public";
import { PageShell, NoticeList } from "@/components/public";
import { SearchBar } from "@/components/SearchBar";
export const metadata: Metadata = { title: "Notices and Circulars" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; c?: string }> }) {
  const { t } = await getT(); const { q = "", c = "" } = await searchParams;
  const all = await published("notice");
  const items = all.filter((n) => (!c || n.category === c) && `${n.title} ${n.body}`.toLowerCase().includes(q.toLowerCase()));
  return <PageShell title={t("Notices and Circulars")}>{all.length > 0 && <SearchBar q={q} c={c} categories={[...new Set(all.map((n) => n.category))]} />}<NoticeList items={items} /></PageShell>;
}
