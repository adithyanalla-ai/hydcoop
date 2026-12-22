import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { published } from "@/data/public";
import { PageHead } from "@/components/ui";
import { Prose, Placeholder } from "@/components/public";
import { EmiCalculator } from "@/components/EmiCalculator";
export const metadata: Metadata = { title: "Loan Schemes" };
export default async function Page() {
  const { t } = await getT();
  const approved = published("page").filter((p) => p.category === "Loan scheme");
  return <Prose><PageHead title={t("Loan Schemes")} intro="Scheme terms are published here only after approval by the Society." />
    {approved.length ? <div className="grid gap-4 md:grid-cols-2">{approved.map((s) => <article key={s.id} className="card"><h2 className="text-lg font-bold">{s.title}</h2><p className="whitespace-pre-line">{s.body}</p></article>)}</div>
      : <Placeholder>Scheme names, eligibility, interest rates, tenure, limits and required documents.</Placeholder>}
    <h2 className="mb-3 mt-10 text-xl font-bold">{t("EMI calculator")}</h2>
    <EmiCalculator labels={{ amount: t("Loan amount (₹)"), rate: t("Annual interest rate (%)"), months: t("Tenure (months)"), emi: t("Monthly EMI"), principal: t("Total principal"), interest: t("Total interest"), total: t("Total repayment"), note: t("Indicative only. This is not an official sanction.") }} />
    <p className="mt-6"><Link className="btn" href="/member/loans/apply">{t("Apply for Loan")}</Link></p>
  </Prose>;
}
