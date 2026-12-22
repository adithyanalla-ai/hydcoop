import Link from "next/link";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { suretiesOf, demandsOf } from "@/data/queries";
import { Badge, PageHead, Table } from "@/components/ui";
import { fmtDate } from "@/lib/rules";
import { formatINR } from "@/lib/money";
export default async function Page() {
  const { member } = await requireMember();
  const { t } = await getT();
  const recovered = demandsOf(member.id).reduce((a, d) => a + d.lines.surety, 0);
  return <><PageHead title={t("Surety Details")} intro="Loans for which you stand surety. The borrower's balances and other records are not shown."><Link className="btn" href="/member/services/new?category=Surety%20enquiry">Raise a surety enquiry</Link></PageHead>
    <Table head={["Loan reference", "Borrower", "Obligation", "Start date", "Status"]} empty="You do not stand surety for any loan." rows={suretiesOf(member.id).map((s) => [s.ref, `${s.borrower} (${s.borrowerNo})`, `Surety for ${s.scheme}`, fmtDate(s.start), <Badge key={s.ref} value={s.status} />])} />
    <p className="card mt-4">Surety recovery from your salary in the last six months: <strong className="money">{formatINR(recovered)}</strong></p></>;
}
