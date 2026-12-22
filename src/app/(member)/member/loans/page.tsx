import Link from "next/link";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { loansOf, applicationsOf, suretiesOf } from "@/data/queries";
import { Badge, PageHead, SectionHead, Table } from "@/components/ui";
import { formatINR } from "@/lib/money";
import { fmtDate } from "@/lib/rules";

export default async function Page() {
  const { member } = await requireMember();
  const { t } = await getT();
  const loans = loansOf(member.id);
  const table = (closed: boolean) => <Table head={["Reference", "Scheme", "Sanctioned", "Outstanding", "Progress", ""]} empty={closed ? "No closed loans." : "No active loans."}
    rows={loans.filter((l) => l.closed === closed).map((l) => [l.ref, l.scheme, formatINR(l.amount), formatINR(l.outstanding), `${l.progress}%`, <Link key={l.id} className="link" href={`/member/loans/${l.id}`}>{t("View details")}</Link>])} />;
  const s = suretiesOf(member.id).filter((x) => x.status === "Active").length;
  return (
    <div className="space-y-6">
      <PageHead title={t("My Loans")}><div className="flex flex-wrap gap-2"><Link className="btn" href="/member/loans/apply">{t("Apply for Loan")}</Link><Link className="btn-2" href="/member/loans/calculator">{t("EMI calculator")}</Link></div></PageHead>
      <section><SectionHead title={t("Active loans")} />{table(false)}</section>
      <section><SectionHead title="Pending and past applications" /><Table head={["Reference", "Scheme", "Amount", "Status", ""]} rows={applicationsOf(member.id).map((a) => [a.ref, a.scheme, formatINR(a.amount), <Badge key="s" value={a.stage} label={t(a.stage)} />, <Link key="l" className="link" href={`/member/loans/applications/${a.ref}`}>Track</Link>])} empty="No applications." /></section>
      <section><SectionHead title={t("Closed loans")} />{table(true)}</section>
      <section className="grid gap-3 sm:grid-cols-2">
        <Link href="/member/surety" className="card hover:border-society"><h2 className="font-bold">Surety commitments</h2><p className="text-muted">You currently stand surety for {s} loan(s).</p></Link>
        <Link href="/member/services/new?category=General%20grievance" className="card hover:border-society"><h2 className="font-bold">Loan eligibility enquiry</h2><p className="text-muted">Eligibility is decided under approved rules. Raise an enquiry with the Society (as of {fmtDate(new Date().toISOString())}).</p></Link>
      </section>
    </div>
  );
}
