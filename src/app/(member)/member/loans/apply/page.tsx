import { requireMember } from "@/lib/session";
import { isDemo } from "@/lib/config";
import { publicBundle } from "@/data/public";
import { getT } from "@/lib/i18n";
import { PageHead, Empty } from "@/components/ui";
import { LoanWizard } from "@/components/LoanWizard";
export default async function Page() {
  await requireMember();
  const { t } = await getT();
  const { schemes } = await publicBundle();
  return <><PageHead title={t("Apply for Loan")} intro={isDemo ? "Sample schemes. Real schemes and rules will come from the Society." : undefined} />{schemes.length ? <LoanWizard schemes={schemes} /> : <Empty text="No loan scheme is open for online application." />}</>;
}
