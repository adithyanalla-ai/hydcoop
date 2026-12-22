import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { published, loc } from "@/data/public";
import { PageHead } from "@/components/ui";
import { Prose, Placeholder } from "@/components/public";
export const metadata: Metadata = { title: "Former Committees" };
export default async function Page() {
  const { t, lang } = await getT();
  const items = (await published("page")).filter((p) => p.category === "Former committee");
  return <Prose><PageHead title={t("Former Committees")} intro="Tenure-based archive of former members of the Board." />
    {items.length ? <div className="grid gap-4 md:grid-cols-2">{items.map((x) => <article key={x.id} className="card"><h2 className="text-lg font-bold">{loc(x, lang).title}</h2><p className="whitespace-pre-line">{loc(x, lang).body}</p></article>)}</div>
      : <Placeholder>Tenure periods and approved historical committee photographs.</Placeholder>}</Prose>;
}
