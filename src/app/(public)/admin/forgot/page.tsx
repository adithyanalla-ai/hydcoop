import type { Metadata } from "next";
import Link from "next/link";
import { hasBackend } from "@/lib/config";
import { Unavailable } from "@/components/public";
import { CredentialForm } from "@/components/AuthForms";
import { getT } from "@/lib/i18n";
import { requestReset } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Reset administrator password", robots: { index: false } };

export default async function Page() {
  const { t } = await getT();
  if (!hasBackend) return <Unavailable title={t("Reset your password")} />;
  return (
    <div className="wrap grid justify-center py-6 sm:py-10">
      <div className="card fade-in w-full max-w-md !p-6 sm:w-[28rem]">
        <h1 className="mb-5 text-2xl font-bold">{t("Reset your password")}</h1>
        <CredentialForm action={requestReset} submit={t("Send reset link")} busy={t("Sending…")} show={t("Show password")} hide={t("Hide password")} fields={[
          { name: "identifier", label: t("Registered email"), type: "user", autoComplete: "email", missing: t("Enter your registered email address.") },
        ]} />
        <p className="mt-3 text-sm"><Link href="/admin/login" className="link">{t("Back to sign in")}</Link></p>
      </div>
    </div>
  );
}
