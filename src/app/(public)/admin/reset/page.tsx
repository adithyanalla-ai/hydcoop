import type { Metadata } from "next";
import Link from "next/link";
import { hasBackend } from "@/lib/config";
import { Unavailable } from "@/components/public";
import { CredentialForm } from "@/components/AuthForms";
import { getT } from "@/lib/i18n";
import { resetPassword } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

/** Opening the page does nothing: the link is only used up when a new password is submitted. */
export default async function Page({ searchParams }: { searchParams: Promise<{ token_hash?: string }> }) {
  const { t } = await getT();
  if (!hasBackend) return <Unavailable title={t("Reset your password")} />;
  const token = (await searchParams).token_hash ?? "";
  return (
    <div className="wrap grid justify-center py-6 sm:py-10">
      <div className="card fade-in w-full max-w-md !p-6 sm:w-[28rem]">
        <h1 className="mb-5 text-2xl font-bold">{t("Reset your password")}</h1>
        {token ? (
          <CredentialForm action={resetPassword} submit={t("Change password")} busy={t("Saving…")} show={t("Show password")} hide={t("Hide password")}
            aside={<input type="hidden" name="token" value={token} />} fields={[
              { name: "next", label: t("New password"), type: "password", autoComplete: "new-password", missing: t("Enter a new password."), hint: t("10 to 72 characters with a capital letter, a small letter and a number.") },
              { name: "again", label: t("Confirm new password"), type: "password", autoComplete: "new-password", missing: t("Enter the new password again.") },
            ]} />
        ) : <p role="alert">{t("This reset link is not valid or has expired. Request a new one.")}</p>}
        <p className="mt-3 text-sm"><Link href={token ? "/admin/login" : "/admin/forgot"} className="link">{token ? t("Back to sign in") : t("Send reset link")}</Link></p>
      </div>
    </div>
  );
}
