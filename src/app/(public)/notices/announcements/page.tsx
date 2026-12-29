import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { announcements, announcementHref, loc } from "@/data/public";
import { PageShell } from "@/components/public";
import { Empty } from "@/components/ui";
import { fmtDate } from "@/lib/rules";

export const metadata: Metadata = { title: "Official Announcements" };
export default async function Page() {
  const { t, lang } = await getT();
  const items = await announcements();
  return <PageShell title={t("Official Announcements")} intro={t("Announcements that are current today.")}>
    {!items.length ? <Empty text="Nothing is published at present." /> : <ul className="space-y-3">{items.map((n) => (
      <li key={n.id} className="card !border-l-4 !border-l-crimson"><h2 className="text-lg font-bold">{loc(n, lang).title}</h2><p className="text-sm text-muted">{fmtDate(n.meta?.start || n.date)}</p>
        {loc(n, lang).body && <p className="mt-1 whitespace-pre-line">{loc(n, lang).body}</p>}<Link className="link mt-1" href={announcementHref(n)}>{t("Read more")}</Link></li>))}</ul>}
  </PageShell>;
}
