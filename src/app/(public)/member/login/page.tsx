import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { requestOtp } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/client";
import { Field } from "@/components/ui";
import { AuthCard, VerifyStep } from "@/components/OtpForms";
import { isDemo } from "@/lib/config";
export const metadata: Metadata = { title: "Member Login", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { t } = await getT(); const { c } = await searchParams;
  return <AuthCard title={t("Member Login")} intro="Two short steps: identify yourself, then enter the one-time code.">
    {c ? <VerifyStep challenge={c} purpose="login" back="/member/login" /> : <ActionForm action={requestOtp}>
      <input type="hidden" name="purpose" value="login" />
      {isDemo ? <Field label={t("Society number or registered mobile number")} name="identifier" autoComplete="username" required />
        : <Field label={t("Registered mobile number")} name="identifier" inputMode="numeric" autoComplete="tel-national" pattern="\d{10}" maxLength={10} required />}
      <Submit className="btn w-full">{t("Send one-time code")}</Submit>
    </ActionForm>}
    <p className="mt-4 flex flex-wrap justify-between gap-2"><Link className="link" href="/activate">{t("Activate account")}</Link><Link className="link" href="/faq?q=account">Account recovery help</Link></p>
    <p className="text-sm text-muted">Changed your mobile number? Visit the Society office with your identity record; the registered number changes only after verification.</p>
    {isDemo && !c && <p className="mt-4 rounded-xl bg-sage p-3 text-sm"><strong>Demo members:</strong> DEMO-0001 (serving, two active loans), DEMO-0002, DEMO-0004 (retired). To try activation: DEMO-0003, date of birth 03-09-1995, mobile digits 0003.</p>}
  </AuthCard>;
}
