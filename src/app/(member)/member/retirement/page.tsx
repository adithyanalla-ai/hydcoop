import { T } from "@/components/T";
import Link from "next/link";
import { myRecords, mySureties } from "@/data/member";
import { CorrectionLink, show } from "@/components/records";
import { getT } from "@/lib/i18n";
import { ACCOUNT_LABEL, acct } from "@/data/queries";
import { Badge, Facts, PageHead, Table } from "@/components/ui";
import { formatINR, sum } from "@/lib/money";
import { duration, fmtDate } from "@/lib/rules";
export default async function Page() {
  const data = await myRecords();
  const m = data.member!;
  const sureties = await mySureties();
  const { t } = await getT();
  return <div className="space-y-4"><PageHead art="retirement" title={t("Retirement and settlement")}><CorrectionLink category="Retirement or Settlement Request" label="Request settlement" /></PageHead>
    <div className="card"><Facts items={[[t("Retirement date"), show(m.retirement && fmtDate(m.retirement))], [t("Remaining service"), m.service === "Retired" ? t("Retired") : show(m.retirement && duration(new Date().toISOString(), new Date(m.retirement)))], [t("Membership status"), m.status], ["Outstanding loans", formatINR(sum(data.loans.map((l) => l.outstanding)))], ["Active surety commitments", sureties.filter((s) => s.status === "Active").length]]} /></div>
    <Table head={["Account", "Current balance"]} rows={m.accounts.map((a) => [ACCOUNT_LABEL[a.key], formatINR(acct(m, a.key)!)])} />
    <p className="rounded-xl border border-dashed border-blue bg-cloud p-4"><strong><T s="No settlement estimate is shown." /></strong>{" "}<T s="An estimator will appear only when the Society approves its calculation rules. Adding these balances is not a settlement figure." /></p>
    <div className="card"><h2 className="mb-2 font-bold"><T s="Documents usually needed" /></h2><p className="text-muted"><T s="The required list will be published by the Society." /></p></div>
    <Table head={["Reference", "Submitted", "Status"]} empty="No settlement request has been made." rows={data.grievances.filter((r) => r.category === "Retirement or Settlement Request").map((r) => [<Link key="l" className="link" href={`/member/grievances/${r.ref}`}>{r.ref}</Link>, fmtDate(r.submitted), <Badge key="s" value={r.status} />])} /></div>;
}
