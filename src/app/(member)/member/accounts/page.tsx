import Link from "next/link";
import { myRecords } from "@/data/member";
import { AsOf, CorrectionLink } from "@/components/records";
import { Empty } from "@/components/ui";
import { getT } from "@/lib/i18n";
import { ACCOUNT_LABEL, acct } from "@/data/queries";
import { PageHead } from "@/components/ui";
import { formatINR } from "@/lib/money";
import { fmtDate } from "@/lib/rules";
export default async function Page() {
  const data = await myRecords();
  const member = data.member!;
  const { t } = await getT();
  return <div className="space-y-4"><PageHead art="savings" title={t("Savings & Shares")} intro="Balances and contributions, account by account." />
    <ul className="grid grid-cols-1 gap-3 min-[340px]:grid-cols-2 sm:gap-4">{member.accounts.map((a) => <li key={a.key}><Link href={`/member/accounts/${a.key}`} className="card @container block h-full !p-3 sm:!p-5 border-t-4 !border-t-society hover:shadow-md"><h2 className="font-bold">{t(ACCOUNT_LABEL[a.key])}</h2><p className="money whitespace-nowrap text-[clamp(1.125rem,13cqi,1.875rem)] font-bold">{formatINR(acct(member, a.key)!)}</p><p className="text-sm text-muted">{a.updated ? `Last entry ${fmtDate(a.updated)}` : "No entries yet"}{a.key === "mbf" ? ` · ${t("Welfare contribution, not a withdrawable saving")}` : ""}</p><span className="link">{t("View details")}</span></Link></li>)}</ul>
    {!member.accounts.length && <Empty text="Account records are not available yet." />}<AsOf date={data.asOf} /><CorrectionLink category="Savings Balance Discrepancy" label="Report a balance discrepancy" /></div>;
}
