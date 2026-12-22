import { getT } from "@/lib/i18n";
import { changePassword } from "@/app/actions/auth";
import { CredentialForm } from "./AuthForms";

export async function ChangePassword() {
  const { t } = await getT();
  return <CredentialForm action={changePassword} submit={t("Change Password")} busy={t("Saving…")} show={t("Show password")} hide={t("Hide password")} fields={[
    { name: "current", label: t("Current password"), type: "password", autoComplete: "current-password", missing: t("Enter your current password.") },
    { name: "next", label: t("New password"), type: "password", autoComplete: "new-password", missing: t("Enter a new password."), hint: t("At least 10 characters with a capital letter, a small letter and a number.") },
    { name: "again", label: t("Repeat new password"), type: "password", autoComplete: "new-password", missing: t("Repeat the new password.") },
  ]} />;
}
