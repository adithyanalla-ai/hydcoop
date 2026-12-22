import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { published } from "@/data/public";
import { PageHead } from "@/components/ui";
import { Prose, ActivityCards } from "@/components/public";
export const metadata: Metadata = { title: "Society Activities" };
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { t } = await getT(); const { c } = await searchParams;
  const all = await published("activity"); const cats = [...new Set(all.map((a) => a.category))];
  return <Prose><PageHead title={t("Society Activities")} />
    <nav aria-label="Categories" className="mb-5 flex flex-wrap gap-2"><Link className={c ? "btn-2" : "btn"} href="/activities">All</Link>{cats.map((x) => <Link key={x} className={c === x ? "btn" : "btn-2"} href={`/activities?c=${encodeURIComponent(x)}`}>{x}</Link>)}</nav>
    <ActivityCards items={all.filter((a) => !c || a.category === c)} /></Prose>;
}
