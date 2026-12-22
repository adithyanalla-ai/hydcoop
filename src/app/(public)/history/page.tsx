import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { pageBlock } from "@/data/public";
import { Prose, PageText } from "@/components/public";
export const metadata: Metadata = { title: "History and Objectives" };
export default async function Page() {
  const { t, lang } = await getT();
  return <Prose><PageHead art="society" title={t("History and Objectives")} />
    <div className="space-y-4"><div className="card"><h2 className="mb-2 text-lg font-bold">History</h2><PageText block={await pageBlock("history")} lang={lang}>The founding story and milestones, with approved historical photographs.</PageText></div>
    <div className="card"><h2 className="mb-2 text-lg font-bold">Objectives</h2><PageText block={await pageBlock("objectives")} lang={lang}>Objectives as recorded in the registered bylaws.</PageText></div></div></Prose>;
}
