import { T } from "@/components/T";
import { hasBackend } from "@/lib/config";
import { Unavailable } from "@/components/public";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { adminLogin } from "@/app/actions/auth";
import { CredentialForm } from "@/components/AuthForms";
import { isDemo } from "@/lib/config";
import { isLaunchPresentation } from "@/lib/presentation";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = { title: "Administrator sign in", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  if (!hasBackend) return <Unavailable title={(await getT()).t("Administrator sign in")} />;
  const { t } = await getT();
  const reset = (await searchParams).reset === "done";
  return (
    <div className="wrap grid justify-center py-6 sm:py-10">
      <div className="card fade-in w-full max-w-md !p-6 sm:w-[28rem]">
        <Image src="/brand/emblem.png" alt="" width={56} height={56} className="mb-3 h-14 w-auto" />
        <h1 className="text-2xl font-bold">{t("Administrator sign in")}</h1>
        <p className="mb-5 mt-1 text-muted">{t("For authorised Society personnel.")}</p>
        {reset && <p role="status" className="mb-4 rounded-xl bg-[#e3f3e9] p-3 font-semibold text-green">{t("Your password has been changed. Sign in with the new password.")}</p>}
        <CredentialForm action={adminLogin} submit={t("Sign In")} busy={t("Signing in…")} show={t("Show password")} hide={t("Hide password")} fields={[
          { name: "identifier", label: t("Email or username"), type: "user", autoComplete: "username", missing: t("Enter your email or username.") },
          { name: "password", label: t("Password"), type: "password", autoComplete: "current-password", missing: t("Enter your password.") },
        ]} />
        <p className="mt-3 text-sm"><Link href="/admin/forgot" className="link">{t("Forgot your password?")}</Link></p>
        {isDemo && !isLaunchPresentation() && <p className="mt-4 rounded-xl bg-cloud p-3 text-sm"><strong><T s="Demo usernames:" /></strong>{" "}<T s="staff, accounts, manager, committee, content, admin. Password is" />{" "}<code><T s="Password@" /></code>{" "}<T s="followed by the username." /></p>}
      </div>
    </div>
  );
}
