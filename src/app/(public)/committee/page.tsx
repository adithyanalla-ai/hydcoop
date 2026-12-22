import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { officeBearers, directors } from "@/data/public";
import { PageHead } from "@/components/ui";
import { LeaderCards, Prose } from "@/components/public";
export const metadata: Metadata = { title: "Management Committee" };
export default async function Page() { const { t } = await getT(); return <Prose><PageHead title={t("Management Committee")} intro="The current committee, in the order set by an authorised administrator." /><LeaderCards items={[...officeBearers(), ...directors()]} /></Prose>; }
