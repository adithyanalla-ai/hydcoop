import { T } from "@/components/T";
import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { pageBlock, loc } from "@/data/public";
import { PageShell, Block, PageText } from "@/components/public";
import { isLaunchPresentation } from "@/lib/presentation";
export const metadata: Metadata = { title: "About the Society" };
export default async function Page() {
  const { t, lang } = await getT();
  const [about, vision, mission, achievements] = await Promise.all(["about", "vision", "mission", "achievements"].map(pageBlock));
  const extra = ([["Vision", vision], ["Mission", mission], ["Institutional achievements", achievements]] as const).filter(([, b]) => b);
  return <PageShell title={t("About the Society")} intro={t("A member-owned co-operative credit society for the Hyderabad city police fraternity.")}>
    <Block title={t("Who we serve")}><p>{t("Serving police personnel, retired members and, through nomination, their families.")}</p></Block>
    <Block title={t("What we do")}><p>{t("Thrift and share accounts, loans under approved schemes, member welfare and official communications.")}</p></Block>
    {(about || !isLaunchPresentation()) && <Block title={t("Introduction")}><PageText block={about} lang={lang}><T s="Registration details, founding year, area of operation and the approved introduction." /></PageText></Block>}
    {extra.map(([h, b]) => <Block key={h} title={t(h)}><p className="whitespace-pre-line">{loc(b!, lang).body}</p></Block>)}
    <div className="mt-6 flex flex-wrap gap-3"><Link className="btn" href="/history">{t("History and Objectives")}</Link><Link className="btn-2" href="/board">{t("Board of Co-op Credit Society")}</Link></div>
  </PageShell>;
}
