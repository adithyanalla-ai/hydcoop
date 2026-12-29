import { T } from "@/components/T";
import { notFound } from "next/navigation";
import { loanSureties, myRecords } from "@/data/member";
import { SuretyCards } from "@/components/SuretyCards";
import { CorrectionLink, show } from "@/components/records";
import { getT } from "@/lib/i18n";
import { Badge, Facts, PageHead, Progress, Table } from "@/components/ui";
import { formatINR } from "@/lib/money";
import { fmtDate, fmtMonth } from "@/lib/rules";
import { PaymentChart } from "@/components/Charts";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string }> }) {
  const data = await myRecords();
  const { t } = await getT();
  const id = (await params).id;
  const l = data.loans.find((x) => x.id === id);
  if (!l) notFound();
  const people = await loanSureties(l.id);
  const { q = "" } = await searchParams;
  const rows = [...l.repayments].reverse().filter((r) => fmtMonth(r.month).toLowerCase().includes(q.toLowerCase()));
  const dl = `/api/statements/loan?loan=${l.id}`;
  return (
    <div className="space-y-5">
      <PageHead title={l.scheme} intro={l.ref}><Badge value={l.closed ? "Closed" : "Active"} /></PageHead>
      <section className="card"><div className="mb-1 flex justify-between"><span>{t("Repayment progress")}</span><strong className="money">{l.progress}%</strong></div><Progress value={l.progress} label="Repayment" />
        <div className="mt-5"><Facts items={[["Application date", fmtDate(l.applied)], ["Sanction date", fmtDate(l.sanctioned)], [t("Sanctioned amount"), formatINR(l.amount)], ["Disbursement date", fmtDate(l.disbursed)], [t("Interest rate"), `${l.rateBps / 100}% p.a.`], ["Tenure", `${l.months} months`], ["Total instalments", l.months], [t("Completed instalments"), l.paid], [t("Remaining instalments"), l.remaining], [t("Monthly EMI"), formatINR(l.emi)], ["Principal repaid", formatINR(l.principalPaid)], ["Interest paid", show(l.interestPaid === null ? null : formatINR(l.interestPaid))], [t("Outstanding principal"), formatINR(l.outstanding)], [t("Loan interest due"), formatINR(l.interestDue)], [t("Expected completion"), fmtDate(l.closure)]]} /></div></section>
      <section className="card"><h2 className="mb-3 text-lg font-bold"><T s="Principal and interest, last 12 instalments" /></h2><PaymentChart data={l.repayments.slice(-12).map((r) => ({ month: fmtMonth(r.month), Principal: r.principal / 100, Interest: r.interest / 100 }))} /></section>
      <section className="card"><h2 className="mb-2 text-lg font-bold"><T s="Surety information" /></h2>{people.length ? <SuretyCards sureties={people} /> : l.sureties.length ? <ul>{l.sureties.map((s) => <li key={s} className="border-b border-line py-2 last:border-0">{s}</li>)}</ul> : <p className="text-muted"><T s="No sureties on this loan." /></p>}</section>
      <section className="space-y-3"><h2 className="text-lg font-bold"><T s="Repayment history" /></h2>
        <div className="flex flex-wrap items-center justify-between gap-2"><form method="get" className="flex w-full gap-2 sm:w-auto"><input className="input" name="q" defaultValue={q} placeholder="Search month, e.g. Aug 2026" aria-label="Search month" /><button className="btn-2"><T s="Search" /></button></form>
          <div className="flex gap-2">{["pdf", "xlsx", "csv"].map((f) => <a key={f} className="btn-2" href={`${dl}&format=${f}`}>{f.toUpperCase()}</a>)}</div></div>
        <Table head={["Month", "Instalment", "Principal", "Interest", "Balance"]} rows={rows.map((r) => [fmtMonth(r.month), r.n, formatINR(r.principal), formatINR(r.interest), formatINR(r.balance)])} /></section>
      <div className="flex flex-wrap gap-2"><CorrectionLink category="Loan Information Discrepancy" related={`Loan ${l.ref}`} label="Report a discrepancy" />{!l.closed && <CorrectionLink category="Other Request" related={`Closure of loan ${l.ref}`} label="Request loan closure" />}</div>
    </div>
  );
}
