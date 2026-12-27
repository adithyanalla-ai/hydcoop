import { T } from "@/components/T";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { pageBlock } from "@/data/public";
import { PageShell, Block, PageText } from "@/components/public";
import { Empty } from "@/components/ui";
import { isLaunchPresentation } from "@/lib/presentation";
export const metadata: Metadata = { title: "History and Objectives" };
export default async function Page() {
  const { t, lang } = await getT();
  const [history, objectives] = await Promise.all(["history", "objectives"].map(pageBlock));
  const show = !isLaunchPresentation();
  return <PageShell title={t("History and Objectives")}>
    {(history || show) && <Block title={t("History")}><PageText block={history} lang={lang}><T s="The founding story and milestones, with approved historical photographs." /></PageText></Block>}
    {(objectives || show) && <Block title={t("Objectives")}><PageText block={objectives} lang={lang}><T s="Objectives as recorded in the registered bylaws." /></PageText></Block>}
    {!show && !history && !objectives && <Empty text={t("Nothing is published at present.")} />}
  </PageShell>;
}
