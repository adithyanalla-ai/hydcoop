import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { pageBlock } from "@/data/public";
import { Prose, PageText } from "@/components/public";
export const metadata: Metadata = { title: "About the Society" };
export default async function Page() {
  const { t, lang } = await getT();
  return <Prose><PageHead art="society" title={t("About the Society")} intro="A member-owned co-operative credit society for the Hyderabad city police fraternity." />
    <div className="grid gap-4 md:grid-cols-2">
      <div className="card"><h2 className="mb-2 text-lg font-bold">Who we serve</h2><p>Serving police personnel, retired members and, through nomination, their families.</p></div>
      <div className="card"><h2 className="mb-2 text-lg font-bold">What we do</h2><p>Thrift and share accounts, loans under approved schemes, member welfare and official communications.</p></div>
    </div>
    <div className="mt-4"><PageText block={await pageBlock("about")} lang={lang}>Registration details, founding year, area of operation and the approved introduction.</PageText></div>
    <div className="mt-6 flex flex-wrap gap-3"><Link className="btn" href="/history">{t("History and Objectives")}</Link><Link className="btn-2" href="/board">{t("Board of Co-op Credit Society")}</Link></div>
  </Prose>;
}
