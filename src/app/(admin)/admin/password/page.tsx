import { requireAdmin } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { ChangePassword } from "@/components/ChangePassword";

export default async function Page() {
  await requireAdmin();
  const { t } = await getT();
  return <div className="max-w-md space-y-4"><PageHead title={t("Change Password")} /><div className="card"><ChangePassword /></div></div>;
}
