import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { board } from "@/data/public";
import { PageHead } from "@/components/ui";
import { Prose } from "@/components/public";
import { BoardGrid } from "@/components/board";
export const metadata: Metadata = { title: "Board of Co-op Credit Society" };
export default async function Page() {
  const { t } = await getT();
  return <Prose><PageHead art="board" title={t("Board of Co-op Credit Society")} /><BoardGrid members={await board()} detail />
    <p className="mt-6 text-center"><Link className="link" href="/former-committees">{t("Former Committees")}</Link></p></Prose>;
}
