import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { requestOtp, adminPasswordLogin } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/client";
import { Field } from "@/components/ui";
import { AuthCard, VerifyStep } from "@/components/OtpForms";
import { isDemo } from "@/lib/config";
export const metadata: Metadata = { title: "Administrator sign in", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const { t } = await getT();
  return <AuthCard title={t("Administrator sign in")} intro="For authorised Society personnel.">
    {!isDemo ? <ActionForm action={adminPasswordLogin}><Field label="Email" name="email" type="email" autoComplete="username" required /><Field label="Password" name="password" type="password" autoComplete="current-password" required /><Submit className="btn w-full">Sign in</Submit></ActionForm>
      : c ? <VerifyStep challenge={c} purpose="staff" back="/admin/login" /> : <ActionForm action={requestOtp}>
        <input type="hidden" name="purpose" value="staff" /><Field label="Username" name="identifier" autoComplete="username" required />
        <Submit className="btn w-full">Send one-time code</Submit></ActionForm>}
    {isDemo && !c && <p className="mt-4 rounded-xl bg-sage p-3 text-sm"><strong>Demo usernames:</strong> staff, accounts, manager, committee, content, admin</p>}
  </AuthCard>;
}
