import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { pageBlock } from "@/data/public";
import { isLaunchPresentation } from "@/lib/presentation";
import { PageHead, Facts } from "@/components/ui";
import { Prose, Placeholder } from "@/components/public";
export const metadata: Metadata = { title: "Contact and Helpdesk" };
export default async function Page() {
  const { t } = await getT();
  const o = (await pageBlock("contact"))?.meta ?? {};
  return <Prose><PageHead art="helpdesk" title={t("Contact and Helpdesk")} />
    <div className="grid gap-4 md:grid-cols-2">{(Object.values(o).some(Boolean) || !isLaunchPresentation()) && <div className="card"><h2 className="mb-3 text-lg font-bold">{t("Office")}</h2><Facts cols="sm:grid-cols-2" items={[["Address", o.address || "To be supplied"], ["Telephone", o.phone || "To be supplied"], ["Email", o.email || "To be supplied"], ["Working hours", o.hours || "To be supplied"]]} /></div>}
      <div className="card"><h2 className="mb-2 text-lg font-bold">{t("Helpdesk")}</h2><p>Sign in to raise a grievance, attach documents and follow the response. This keeps your details private.</p><div className="mt-4 flex flex-wrap gap-2"><Link className="btn" href="/member/grievances/new?category=General%20Grievance">Raise a grievance</Link><Link className="btn-2" href="/faq">FAQ</Link></div></div></div>
    <div className="mt-4"><Placeholder>Verified office address and contact channels.</Placeholder></div></Prose>;
}
