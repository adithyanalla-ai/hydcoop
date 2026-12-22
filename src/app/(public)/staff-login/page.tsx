import type { Metadata } from "next";
import { requestOtp } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/client";
import { Field } from "@/components/ui";
import { AuthCard, VerifyStep } from "@/components/OtpForms";
import { isDemo } from "@/lib/config";
export const metadata: Metadata = { title: "Staff and administration sign in", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  return <AuthCard title="Staff and administration" intro="For authorised Society personnel.">
    {c ? <VerifyStep challenge={c} purpose="staff" back="/staff-login" /> : <ActionForm action={requestOtp}>
      <input type="hidden" name="purpose" value="staff" /><Field label="Username" name="identifier" autoComplete="username" required />
      <Submit className="btn w-full">Send one-time code</Submit></ActionForm>}
    {isDemo && !c && <p className="mt-4 rounded-xl bg-sage p-3 text-sm"><strong>Demo usernames:</strong> staff, accounts, manager, committee, content, admin</p>}
  </AuthCard>;
}
