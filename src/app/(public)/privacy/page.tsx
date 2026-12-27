import { getT } from "@/lib/i18n";
import type { Metadata } from "next";
import { PageShell, Placeholder } from "@/components/public";
export const metadata: Metadata = { title: "Privacy and policies" };
export default async function Page() {
  const { t } = await getT();
  return <PageShell title={t("Privacy and policies")}><div className="card space-y-3"><p>{t("Member records are shown only to the member concerned and to specifically authorised personnel. The member directory is restricted by default.")}</p><p>{t("This site uses two essential cookies: your language choice and, after sign-in, your session. It uses no advertising or analytics trackers.")}</p><Placeholder>The Society&apos;s approved privacy notice, retention periods and grievance officer.</Placeholder></div></PageShell>;
}
