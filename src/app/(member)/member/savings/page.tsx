import Link from "next/link";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { ACCOUNT_LABEL, acct } from "@/data/queries";
import { PageHead } from "@/components/ui";
import { formatINR } from "@/lib/money";
import { fmtDate } from "@/lib/rules";
export default async function Page() {
  const { member } = await requireMember();
  const { t } = await getT();
  return <><PageHead title={t("My Savings")} intro="Balances and contributions, account by account." />
    <ul className="grid gap-4 sm:grid-cols-2">{member.accounts.map((a) => <li key={a.key}><Link href={`/member/savings/${a.key}`} className="card block border-t-4 !border-t-society hover:shadow-md"><h2 className="font-bold">{t(ACCOUNT_LABEL[a.key])}</h2><p className="money text-3xl font-extrabold">{formatINR(acct(member, a.key))}</p><p className="text-sm text-muted">Updated {fmtDate(a.updated)}{a.key === "mbf" ? ` · ${t("Welfare contribution, not a withdrawable saving")}` : ""}</p><span className="link">{t("View details")}</span></Link></li>)}</ul></>;
}
