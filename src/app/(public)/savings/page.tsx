import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { Prose, Placeholder } from "@/components/public";
export const metadata: Metadata = { title: "Savings and Deposits" };
export default async function Page() {
  const { t } = await getT();
  return <Prose><PageHead art="savings" title={t("Savings and Deposits")} intro="The account types a member can hold. Each has its own statement in the member portal." />
    <div className="grid gap-4 md:grid-cols-2">{[["Share capital", "The member's ownership stake in the Society."], ["Regular thrift", "The periodic saving recovered from members."], ["Voluntary thrift", "Additional saving chosen by the member."], ["MBF contributions", "Member benefit fund contribution. It is not a withdrawable saving unless the Society's rules say so."]].map(([h, b]) => <div key={h} className="card"><h2 className="text-lg font-bold">{t(h)}</h2><p>{b}</p></div>)}</div>
    <div className="mt-4"><Placeholder>Contribution amounts, interest or dividend terms and withdrawal rules.</Placeholder></div>
    <p className="mt-6"><Link className="btn" href="/member/accounts">{t("Savings & Shares")}</Link></p></Prose>;
}
