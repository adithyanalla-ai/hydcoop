import Link from "next/link";
import { getT } from "@/lib/i18n";
import { verifyOtp } from "@/app/actions/auth";
import { demoCode } from "@/lib/otp";
import { isDemo } from "@/lib/config";
import { ActionForm, Submit } from "./client";
import { Field } from "./ui";

export async function VerifyStep({ challenge, purpose, back, action = verifyOtp }: { challenge: string; purpose: string; back: string; action?: typeof verifyOtp }) {
  const { t } = await getT();
  const code = isDemo ? demoCode(challenge) : undefined;
  return (
    <ActionForm action={action}>
      <input type="hidden" name="challenge" value={challenge} /><input type="hidden" name="purpose" value={purpose} />
      <p className="text-muted">If the details match an account, a one-time code has been issued. It expires in 5 minutes.</p>
      {code && <p className="rounded-xl border border-dashed border-bronze bg-ivory p-3">Demo only, no SMS is sent. Your code is <strong className="money text-xl" data-testid="demo-code">{code}</strong></p>}
      <Field label={t("One-time code")} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required />
      <Submit className="btn w-full">{t("Verify and continue")}</Submit>
      <Link className="link" href={back}>Start again</Link>
    </ActionForm>
  );
}
export function AuthCard({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return <div className="wrap grid justify-center py-10"><div className="card w-full max-w-md !p-6 sm:w-[28rem]"><h1 className="text-2xl font-bold">{title}</h1><p className="mb-5 mt-1 text-muted">{intro}</p>{children}</div></div>;
}
