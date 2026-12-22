import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { publicBundle } from "@/data/public";
import { PageHead, Facts } from "@/components/ui";
import { formatINR } from "@/lib/money";
import { Prose, Placeholder } from "@/components/public";
import { EmiCalculator } from "@/components/EmiCalculator";
export const metadata: Metadata = { title: "Loan Schemes" };
export default async function Page() {
  const { t } = await getT();
  const { schemes } = await publicBundle();
  return <Prose><PageHead art="loans" title={t("Loan Schemes")} intro="Scheme terms are published here only after approval by the Society." />
    {schemes.length ? <div className="grid gap-4 md:grid-cols-2">{schemes.map((s) => <article key={s.slug} className="card"><h2 className="mb-3 text-lg font-bold">{s.name}</h2><Facts cols="sm:grid-cols-2" items={[["Interest rate", `${s.rateBps / 100}% p.a.`], ["Maximum tenure", `${s.maxMonths} months`], ["Maximum amount", formatINR(s.maxAmount)], ["Sureties", s.suretyCount]]} />{s.eligibility && <p className="mt-3">{s.eligibility}</p>}{s.documents.length > 0 && <p className="mt-2 text-muted">Documents: {s.documents.join(", ")}</p>}</article>)}</div>
      : <Placeholder>Scheme names, eligibility, interest rates, tenure, limits and required documents.</Placeholder>}
    <h2 className="mb-3 mt-10 text-xl font-bold">{t("EMI calculator")}</h2>
    <EmiCalculator labels={{ amount: t("Loan amount (₹)"), rate: t("Annual interest rate (%)"), months: t("Tenure (months)"), emi: t("Monthly EMI"), principal: t("Total principal"), interest: t("Total interest"), total: t("Total repayment"), note: t("Indicative only. This is not an official sanction.") }} />
    <p className="mt-6"><Link className="btn" href="/member/loans/apply">{t("Apply for Loan")}</Link></p>
  </Prose>;
}
