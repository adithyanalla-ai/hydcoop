import { hasBackend } from "@/lib/config";
import { Unavailable } from "@/components/public";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { logout } from "@/app/actions/auth";
import { ChangePassword } from "@/components/ChangePassword";

export const metadata: Metadata = { title: "Set your password", robots: { index: false } };

export default async function Page() {
  if (!hasBackend) return <Unavailable title={(await getT()).t("Change Password")} />;
  const me = await getSession();
  if (!me?.account) redirect("/member/login");
  if (!me.account.mustChange) redirect("/member/dashboard");
  const { t } = await getT();
  return (
    <div className="wrap grid justify-center py-6 sm:py-10">
      <div className="card fade-in w-full max-w-md !p-6 sm:w-[28rem]">
        <h1 className="text-2xl font-bold">{t("Set your password")}</h1>
        <p className="mb-5 mt-1 text-muted">{t("Replace the temporary password before you can see your account.")}</p>
        <ChangePassword />
        <form action={logout} className="mt-3 text-center"><button className="link">{t("Sign out")}</button></form>
      </div>
    </div>
  );
}
