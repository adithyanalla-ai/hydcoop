import { requireMember } from "@/lib/session";
import { db } from "@/data/store";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { LoanWizard } from "@/components/LoanWizard";
export default async function Page() {
  await requireMember();
  const { t } = await getT();
  return <><PageHead title={t("Apply for Loan")} intro="Sample schemes. Real schemes and rules will come from the Society." /><LoanWizard schemes={db().schemes} /></>;
}
