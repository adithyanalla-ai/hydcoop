import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { pageBlock, loc } from "@/data/public";
import { PageShell, Block } from "@/components/public";
import { hasBackend } from "@/lib/config";
export const metadata: Metadata = { title: "Membership" };
export default async function Page() {
  const { t, lang } = await getT();
  const rules = await pageBlock("membership");
  return <PageShell title={t("Membership")} intro={t("How membership works, and how existing members get online access.")}>
    <Block title={t("Becoming a member")}>
      <p className="whitespace-pre-line">{rules ? loc(rules, lang).body : t("Please ask the Society office about eligibility, fees and the documents to bring.")}</p>
      <p className="flex flex-wrap gap-2">{hasBackend && <Link className="btn" href="/membership/apply">{t("Apply for Membership")}</Link>}<Link className="btn-2" href="/downloads">{t("Forms and Downloads")}</Link><Link className="btn-2" href="/contact">{t("Contact Society Office")}</Link></p>
    </Block>
    <Block title={t("Existing members")}>
      {hasBackend ? <><ol className="list-decimal space-y-1 pl-5"><li>{t("Ask the Society office to create access for your employee code.")}</li><li>{t("Collect your temporary password after your identity is verified.")}</li><li>{t("Sign in and set your own password before using your account.")}</li></ol><Link className="btn" href="/member/forgot-password#activation">{t("Account Activation")}</Link></>
        : <p>{t("Online member services are not open yet. Please contact the Society office.")}</p>}
    </Block>
  </PageShell>;
}
