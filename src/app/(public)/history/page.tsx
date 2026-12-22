import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { Prose, Placeholder } from "@/components/public";
export const metadata: Metadata = { title: "History and Objectives" };
export default async function Page() {
  const { t } = await getT();
  return <Prose><PageHead title={t("History and Objectives")} />
    <div className="space-y-4"><div className="card"><h2 className="mb-2 text-lg font-bold">History</h2><Placeholder>The founding story and milestones, with approved historical photographs.</Placeholder></div>
    <div className="card"><h2 className="mb-2 text-lg font-bold">Objectives</h2><Placeholder>Objectives as recorded in the registered bylaws.</Placeholder></div></div></Prose>;
}
