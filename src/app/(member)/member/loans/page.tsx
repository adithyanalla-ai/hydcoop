import { T } from "@/components/T";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { myRecords, mySureties } from "@/data/member";
import { Badge, PageHead, SectionHead, Table } from "@/components/ui";
import { AsOf, CorrectionLink } from "@/components/records";
import { formatINR } from "@/lib/money";

export default async function Page() {
  const data = await myRecords();
  const { t } = await getT();
  const table = (closed: boolean) => <Table head={["Reference", "Scheme", "Sanctioned", "Outstanding", "Progress", ""]} empty={closed ? "No closed loans." : "No active loans."}
    rows={data.loans.filter((l) => l.closed === closed).map((l) => [l.ref, l.scheme, formatINR(l.amount), formatINR(l.outstanding), `${l.progress}%`, <Link key={l.id} className="link" href={`/member/loans/${l.id}`}>{t("View details")}</Link>])} />;
  const s = (await mySureties()).filter((x) => x.status === "Active").length;
  return (
    <div className="space-y-6">
      <PageHead art="loans" title={t("Loans")}><div className="flex flex-wrap gap-2"><Link className="btn" href="/member/loans/apply">{t("Apply for Loan")}</Link><Link className="btn-2" href="/member/loans/calculator">{t("EMI calculator")}</Link></div></PageHead>
      <AsOf date={data.asOf} />
      <section><SectionHead title={t("Active loans")} />{table(false)}</section>
      <section><SectionHead title="Loan applications" /><Table head={["Reference", "Scheme", "Amount", "Status", ""]} rows={data.applications.map((a) => [a.ref, a.scheme, formatINR(a.amount), <Badge key="s" value={a.stage} label={t(a.stage)} />, <Link key="l" className="link" href={`/member/loans/applications/${a.ref}`}><T s="Track" /></Link>])} empty="No applications." /></section>
      <section><SectionHead title={t("Closed loans")} />{table(true)}</section>
      <div className="flex flex-wrap items-center gap-3"><CorrectionLink category="Loan Information Discrepancy" label="Report a loan discrepancy" />
        <Link href="/member/sureties" className="link"><T s="You currently stand surety for" />{" "}{s}{" "}<T s="loan(s)" /></Link></div>
    </div>
  );
}
