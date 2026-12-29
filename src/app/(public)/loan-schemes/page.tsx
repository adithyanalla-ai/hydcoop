import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { publicBundle } from "@/data/public";
import { Facts } from "@/components/ui";
import { formatINR } from "@/lib/money";
import { PageShell, Block } from "@/components/public";
import { EmiCalculator } from "@/components/EmiCalculator";
import { Term } from "@/components/Term";
import { hasBackend } from "@/lib/config";
export const metadata: Metadata = { title: "Loan Schemes" };
export default async function Page() {
  const { t, lang } = await getT();
  const { schemes } = await publicBundle();
  return <PageShell title={t("Loan Schemes")} intro={t("Scheme terms are published here only after approval by the Society.")}>
    {schemes.map((s) => <Block key={s.slug} title={s.name}><Facts cols="sm:grid-cols-2" items={[[t("Interest rate"), `${s.rateBps / 100}% p.a.`], [t("Maximum tenure"), `${s.maxMonths} ${t("months")}`], [t("Maximum amount"), formatINR(s.maxAmount)], [t("Sureties"), s.suretyCount]]} />{s.eligibility && <p>{s.eligibility}</p>}{s.documents.length > 0 && <p className="text-muted">{t("Documents")}: {s.documents.join(", ")}</p>}</Block>)}
    {!schemes.length && <p className="max-w-3xl rounded-xl bg-cloud p-4">{t("No loan scheme is published at present. Please contact the Society office.")}</p>}
    <section id="calculator" className="mt-8 scroll-mt-28" aria-labelledby="emi"><h2 id="emi" className="title-section mb-1 font-bold">{t("EMI calculator")}</h2>
      <p className="mb-3 text-muted">{t("Monthly EMI")} <Term id="emi" lang={lang} /> {t("Interest rate")} <Term id="interestRate" lang={lang} /></p>
      <EmiCalculator labels={{ amount: t("Loan amount (₹)"), rate: t("Annual interest rate (%)"), months: t("Tenure (months)"), emi: t("Monthly EMI"), principal: t("Total principal"), interest: t("Total interest"), total: t("Total repayment"), note: t("Indicative only. This is not an official sanction.") }} />
    </section>
    {hasBackend && <p className="mt-6"><Link className="btn" href="/member/loans/apply">{t("Apply for Loan")}</Link></p>}
  </PageShell>;
}
