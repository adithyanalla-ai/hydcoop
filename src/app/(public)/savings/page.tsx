import { T } from "@/components/T";
import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { pageBlock, loc } from "@/data/public";
import { PageShell, Block, Placeholder } from "@/components/public";
import { Term } from "@/components/Term";
import { hasBackend } from "@/lib/config";
export const metadata: Metadata = { title: "Savings and Deposits" };
export default async function Page() {
  const { t, lang } = await getT();
  const terms = await pageBlock("savings");
  return <PageShell title={t("Savings and Deposits")} intro={t("The account types a member can hold. Each has its own statement in the member portal.")}>
    {([["Share capital", "The member's ownership stake in the Society.", "shareCapital"], ["Regular thrift", "The periodic saving recovered from members.", "regularThrift"], ["Voluntary thrift", "Additional saving chosen by the member.", "voluntaryThrift"], ["MBF contributions", "Member benefit fund contribution. It is not a withdrawable saving unless the Society's rules say so.", "mbf"]] as const).map(([h, b, id]) => <Block key={h} id={id === "voluntaryThrift" ? "voluntary" : id} title={t(h)}><p>{t(b)} <Term id={id} lang={lang} /></p></Block>)}
    <div className="mt-4">{terms ? <p className="max-w-3xl whitespace-pre-line">{loc(terms, lang).body}</p> : <Placeholder><T s="Contribution amounts, interest or dividend terms and withdrawal rules." /></Placeholder>}</div>
    <p className="mt-6"><Link className="btn" href={hasBackend ? "/member/accounts" : "/services/financial-statements"}>{t("Financial Statements")}</Link></p>
  </PageShell>;
}
