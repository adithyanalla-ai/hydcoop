import { T } from "@/components/T";
import Link from "next/link";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { LangSwitch } from "@/components/Header";
import { ChangePassword } from "@/components/ChangePassword";
import { logout } from "@/app/actions/auth";
export default async function Page() {
  await requireMember();
  const { t } = await getT();
  return <div className="max-w-xl space-y-3"><PageHead title={t("Settings")} />
    <div className="card flex items-center justify-between gap-3"><div><h2 className="font-bold"><T s="Language / భాష" /></h2><p className="text-muted"><T s="Your choice is remembered on this device." /></p></div><LangSwitch /></div>
    <div className="card" id="password"><h2 className="mb-3 font-bold">{t("Change Password")}</h2><ChangePassword /></div>
    <div className="card"><h2 className="font-bold"><T s="Security" /></h2><p className="text-muted"><T s="Sign out yourself on shared devices. Your membership records can be changed only by the Society after a correction request." /></p><form action={logout}><button className="btn-2 mt-2">{t("Sign out")}</button></form></div>
    <div className="card"><h2 className="font-bold"><T s="External messages" /></h2><p className="text-muted"><T s="SMS, email and WhatsApp alerts are not enabled. They will need your consent first." /></p><Link className="link" href="/privacy">{t("Privacy and policies")}</Link></div></div>;
}
