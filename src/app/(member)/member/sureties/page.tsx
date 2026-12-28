import { T } from "@/components/T";
import { loanSureties, myRecords, mySureties } from "@/data/member";
import { SuretyCards } from "@/components/SuretyCards";
import { CorrectionLink } from "@/components/records";
import { getT } from "@/lib/i18n";
import { Badge, Empty, PageHead, Table } from "@/components/ui";
import { fmtDate } from "@/lib/rules";
import { formatINR } from "@/lib/money";
export default async function Page() {
  const data = await myRecords();
  const sureties = await mySureties();
  const mine = await loanSureties();
  const { t } = await getT();
  const recovered = data.demands.reduce((a, d) => a + d.lines.surety, 0);
  return <><PageHead art="surety" title={t("Surety Details")} intro="Loans for which you stand surety. The borrower's balances and other records are not shown."><CorrectionLink category="Surety Enquiry" label="Raise a surety enquiry" /></PageHead>
    <section className="mb-5 space-y-3"><h2 className="text-lg font-bold">{t("Sureties for your loans")}</h2>
      {mine.length ? <SuretyCards sureties={mine} showLoan /> : <Empty text="No sureties are recorded for your loans." />}</section>
    <h2 className="mb-2 text-lg font-bold">{t("Loans you stand surety for")}</h2>
    <Table head={["Loan reference", "Borrower", "Obligation", "Start date", "Status"]} empty="You do not stand surety for any loan." rows={sureties.map((s) => [s.ref, `${s.borrower} (${s.borrowerNo})`, `Surety for ${s.scheme}`, fmtDate(s.start), <Badge key={s.ref} value={s.status} />])} />
    <p className="card mt-4"><T s="Surety recovery from your salary in the last six months:" />{" "}<strong className="money">{formatINR(recovered)}</strong></p></>;
}
