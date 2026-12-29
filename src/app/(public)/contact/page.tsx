import { T } from "@/components/T";
import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { pageBlock } from "@/data/public";
import { isLaunchPresentation } from "@/lib/presentation";
import { Facts } from "@/components/ui";
import { PageShell, Block, Placeholder } from "@/components/public";
import { hasBackend } from "@/lib/config";
export const metadata: Metadata = { title: "Contact and Helpdesk" };
export default async function Page() {
  const { t } = await getT();
  const o = (await pageBlock("contact"))?.meta ?? {};
  const office = ([["Address", o.address], ["Telephone", o.phone], ["Email", o.email], ["Working hours", o.hours]] as const).filter(([, v]) => v).map(([k, v]) => [t(k), v!] as [string, string]);
  const show = !isLaunchPresentation();
  return <PageShell title={t("Contact and Helpdesk")}>
    {(office.length > 0 || show) && <Block title={t("Office")}>{office.length > 0 ? <Facts cols="sm:grid-cols-2" items={office} /> : <Placeholder><T s="Verified office address and contact channels." /></Placeholder>}</Block>}
    <Block id="helpdesk" title={t("Helpdesk")}>
      <p>{hasBackend ? t("Sign in to raise a grievance, attach documents and follow the response. This keeps your details private.") : t("Please visit the Society office with your membership details.")}</p>
      <p className="flex flex-wrap gap-2">{hasBackend && <Link className="btn" href="/member/grievances/new?category=General%20Grievance">{t("Raise a Grievance")}</Link>}<Link className={hasBackend ? "btn-2" : "btn"} href="/faq">{t("Frequently Asked Questions")}</Link><Link className="btn-2" href="/faq#glossary">{t("Financial Glossary")}</Link></p>
    </Block></PageShell>;
}
