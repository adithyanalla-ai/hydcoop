import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { getT } from "@/lib/i18n";
import { memberLogin } from "@/app/actions/auth";
import { CredentialForm } from "@/components/AuthForms";
import { Art } from "@/components/Art";
import { isDemo } from "@/lib/config";

export const metadata: Metadata = { title: "Member Login", robots: { index: false } };

export default async function Page() {
  const { t } = await getT();
  return (
    <div className="wrap py-4 sm:py-8 lg:py-10">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-line bg-white shadow-[0_8px_30px_rgba(24,54,43,.08)] lg:grid-cols-2">
        {/* Form first in the document, so phones show it first; the artwork moves to the left on large screens. */}
        <section aria-labelledby="signin" className="fade-in p-5 sm:p-8 lg:order-2 lg:p-10">
          <h1 id="signin" className="text-2xl font-bold sm:text-3xl">{t("Welcome Back")}</h1>
          <p className="mb-5 mt-1 text-muted">{t("Sign in to your member account")}</p>
          <CredentialForm action={memberLogin} submit={t("Sign In")} busy={t("Signing in…")} show={t("Show password")} hide={t("Hide password")}
            fields={[
              { name: "identifier", label: t("Employee Code"), placeholder: t("Enter your employee code"), type: "code", autoComplete: "username", missing: t("Enter your employee code.") },
              { name: "password", label: t("Password"), placeholder: t("Enter your password"), type: "password", autoComplete: "current-password", missing: t("Enter your password.") },
            ]}
            aside={<div className="!mt-1 text-right"><Link className="link" href="/member/forgot-password">{t("Forgot Password")}</Link></div>} />
          <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4">
            <Link className="link" href="/contact"><LifeBuoy size={18} aria-hidden />{t("Contact Society Office")}</Link>
            <Link className="link" href="/member/forgot-password#activation">{t("Account Activation")}</Link>
            <Link className="link" href="/membership/apply">{t("Apply for Membership")}</Link>
          </p>
          {isDemo && (
            <div className="mt-4 rounded-xl bg-sage p-3 text-sm" data-testid="demo-accounts">
              <p><strong>Demo accounts</strong> (fictional data). Password is <code>Password@</code> followed by the employee code.</p>
              <ul className="mt-1 list-disc pl-5"><li><code>EMP-D5200</code> serving, two active loans</li><li><code>EMP-D5201</code> serving</li><li><code>EMP-D5203</code> retired</li><li><code>004512</code> leading zeroes</li><li><code>EMP-D5202</code> first sign-in, must change password</li></ul>
            </div>
          )}
        </section>
        <aside className="flex items-center gap-4 border-t border-line bg-mint p-5 text-left sm:p-8 lg:order-1 lg:flex-col lg:justify-center lg:border-r lg:border-t-0 lg:p-10 lg:text-center">
          <Art name="login" size={340} priority className="h-auto w-24 sm:w-32 lg:w-[280px] xl:w-[320px]" />
          <div>
            <h2 className="text-lg font-bold sm:text-xl lg:mt-2 lg:text-2xl">{t("Your Society. Always Within Reach.")}</h2>
            <p className="mt-1 text-sm text-muted sm:text-base lg:mt-2">{t("Access your membership details, loans, savings, nominees and society services from one account.")}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
