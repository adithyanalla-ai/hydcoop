import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { publicBundle } from "@/data/public";
import { PageHead } from "@/components/ui";
import { EmiCalculator } from "@/components/EmiCalculator";
export default async function Page() {
  await requireMember();
  const { t } = await getT();
  const schemes = (await publicBundle()).schemes.map((s) => ({ name: s.name, rate: String(s.rateBps / 100), maxMonths: s.maxMonths }));
  return <><PageHead title={t("EMI calculator")} intro="Indicative calculation only." /><EmiCalculator schemes={schemes} defaults={{ amount: "200000", rate: schemes[0]?.rate ?? "10", months: "48" }} labels={{ amount: t("Loan amount (₹)"), rate: t("Annual interest rate (%)"), months: t("Tenure (months)"), emi: t("Monthly EMI"), principal: t("Total principal"), interest: t("Total interest"), total: t("Total repayment"), note: t("Indicative only. This is not an official sanction.") }} /></>;
}
