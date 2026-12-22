import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { leaders } from "@/data/public";
import { PageHead } from "@/components/ui";
import { LeaderCards, Prose, Placeholder } from "@/components/public";
export const metadata: Metadata = { title: "Former Committees" };
export default async function Page() { const { t } = await getT(); return <Prose><PageHead title={t("Former Committees")} intro="Tenure-based archive of former office bearers and directors." /><LeaderCards items={leaders().filter((l) => l.category === "Former")} /><div className="mt-5"><Placeholder>Tenure periods and approved historical committee photographs.</Placeholder></div></Prose>; }
