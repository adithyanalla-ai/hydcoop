import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { directors } from "@/data/public";
import { PageHead } from "@/components/ui";
import { LeaderCards, Prose } from "@/components/public";
export const metadata: Metadata = { title: "Board of Directors" };
export default async function Page() { const { t } = await getT(); return <Prose><PageHead title={t("Board of Directors")} intro="Current directors." /><LeaderCards items={directors()} /></Prose>; }
