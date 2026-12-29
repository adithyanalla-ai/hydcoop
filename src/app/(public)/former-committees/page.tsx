import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { published, loc, publicExtras, formerMembers } from "@/data/public";
import { BoardGrid } from "@/components/board";
import { Empty } from "@/components/ui";
import { PageShell, Cover } from "@/components/public";
import { fmtDate } from "@/lib/rules";
export const metadata: Metadata = { title: "Former Committees" };
export default async function Page() {
  const { t, lang } = await getT();
  const items = (await published("page")).filter((p) => p.category === "Former committee");
  const { committees } = await publicExtras();
  const past = await formerMembers();
  const tenures = [...new Set(past.map((m) => `${m.tenureStart ? fmtDate(m.tenureStart) : "—"} – ${m.tenureEnd ? fmtDate(m.tenureEnd) : "—"}`))];
  return <PageShell title={t("Former Committees")} intro={t("Tenure-based archive of former members of the Board.")}>
    {committees.length > 0 && <div className="mb-6 space-y-4">{committees.map((c) => <article key={c.id} className="card"><h2 className="text-lg font-bold">{c.name}</h2><p className="text-sm text-muted">{fmtDate(c.startsOn)} – {c.endsOn ? fmtDate(c.endsOn) : "present"}</p>
      {c.photoId && <div className="my-3 max-w-xl overflow-hidden rounded-xl"><Cover id={c.photoId} alt={c.name} className="aspect-[16/9]" /></div>}
      <ul className="mt-2 grid gap-1 sm:grid-cols-2">{c.members.map((m, i) => <li key={i}><strong>{m.name}</strong> · {m.designation}</li>)}</ul></article>)}</div>}
    {tenures.map((period) => <section key={period} className="mb-6 space-y-3"><h2 className="title-section font-bold">{period}</h2>
      <BoardGrid members={past.filter((m) => `${m.tenureStart ? fmtDate(m.tenureStart) : "—"} – ${m.tenureEnd ? fmtDate(m.tenureEnd) : "—"}` === period)} /></section>)}
    {items.length ? <div className="grid gap-4 md:grid-cols-2">{items.map((x) => <article key={x.id} className="card"><h2 className="text-lg font-bold">{loc(x, lang).title}</h2><p className="whitespace-pre-line">{loc(x, lang).body}</p></article>)}</div>
      : !committees.length && !past.length && <Empty text={t("Nothing is published at present.")} />}</PageShell>;
}
