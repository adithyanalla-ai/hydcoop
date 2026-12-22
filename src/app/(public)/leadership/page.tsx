import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { officeBearers, directors, published } from "@/data/public";
import { PageHead, SectionHead } from "@/components/ui";
import { LeaderCards, Prose } from "@/components/public";
export const metadata: Metadata = { title: "Our Leadership" };
export default async function Page() {
  const { t } = await getT();
  const others = published("leader").filter((l) => l.category === "Committee Member" || l.category === "Subcommittee Member");
  return <Prose><PageHead title={t("Our Leadership")} intro="Only positions configured and approved by the Society are shown." />
    <SectionHead title={t("Principal office bearers")} /><LeaderCards items={officeBearers()} />
    <div className="mt-10"><SectionHead title={t("Board of Directors")} href="/directors" link={t("View All Directors")} /><LeaderCards items={directors()} /></div>
    {others.length > 0 && <div className="mt-10"><SectionHead title="Committee and subcommittee members" /><LeaderCards items={others} /></div>}
  </Prose>;
}
