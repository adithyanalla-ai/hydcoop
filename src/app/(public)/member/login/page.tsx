import { T } from "@/components/T";
import { hasBackend } from "@/lib/config";
import { Unavailable } from "@/components/public";
import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { getT } from "@/lib/i18n";
import { memberLogin } from "@/app/actions/auth";
import { CredentialForm } from "@/components/AuthForms";
import Image from "next/image";
import { isLaunchPresentation } from "@/lib/presentation";
import { isDemo } from "@/lib/config";

export const metadata: Metadata = { title: "Member Login", robots: { index: false } };

export default async function Page() {
  if (!hasBackend) return <Unavailable title={(await getT()).t("Member Login")} />;
  const { t } = await getT();
  return (
    <div className="wrap py-4 sm:py-8 lg:py-10">
      <div className="card fade-in mx-auto w-full max-w-md !p-6 sm:!p-8">
        <section aria-labelledby="signin">
          <Image src="/brand/emblem.png" alt="" width={56} height={56} className="mb-3 h-14 w-auto" />
          <h1 id="signin" className="text-2xl font-bold">{t("Welcome Back")}</h1>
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
          {isDemo && !isLaunchPresentation() && (
            <div className="mt-4 rounded-xl border border-line bg-cloud p-3 text-sm" data-testid="demo-accounts">
              <p><strong><T s="Demo accounts" /></strong>{" "}<T s="(fictional data). Password is" />{" "}<code><T s="Password@" /></code>{" "}<T s="followed by the employee code." /></p>
              <ul className="mt-1 list-disc pl-5"><li><code><T s="EMP-D5200" /></code>{" "}<T s="serving, two active loans" /></li><li><code><T s="EMP-D5201" /></code>{" "}<T s="serving" /></li><li><code><T s="EMP-D5203" /></code>{" "}<T s="retired" /></li><li><code>004512</code>{" "}<T s="leading zeroes" /></li><li><code><T s="EMP-D5202" /></code>{" "}<T s="first sign-in, must change password" /></li></ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
