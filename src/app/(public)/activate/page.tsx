import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { requestOtp } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/client";
import { Field } from "@/components/ui";
import { AuthCard, VerifyStep } from "@/components/OtpForms";
export const metadata: Metadata = { title: "Activate account", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { t } = await getT(); const { c } = await searchParams;
  return <AuthCard title={t("Activate account")} intro="For first-time users. Your details are checked against approved membership records.">
    {c ? <VerifyStep challenge={c} purpose="activate" back="/activate" /> : <ActionForm action={requestOtp}>
      <input type="hidden" name="purpose" value="activate" />
      <Field label={t("Society number")} name="identifier" required /><Field label={t("Date of birth")} name="dob" type="date" required />
      <Field label={t("Last four digits of registered mobile")} name="last4" inputMode="numeric" pattern="\d{4}" maxLength={4} required />
      <Submit className="btn w-full">{t("Send one-time code")}</Submit>
    </ActionForm>}
  </AuthCard>;
}
