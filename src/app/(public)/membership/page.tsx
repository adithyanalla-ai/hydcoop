import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { Prose, Placeholder } from "@/components/public";
export const metadata: Metadata = { title: "Membership" };
export default async function Page() {
  const { t } = await getT();
  return <Prose><PageHead title={t("Membership")} intro="How membership works, and how existing members get online access." />
    <div className="grid gap-4 md:grid-cols-2">
      <div className="card"><h2 className="mb-2 text-lg font-bold">Becoming a member</h2><Placeholder>Eligibility, entrance fee, share subscription and application procedure.</Placeholder><p className="mt-3">Blank forms are listed under <Link className="font-semibold text-society underline" href="/downloads">Forms and Downloads</Link>.</p></div>
      <div className="card"><h2 className="mb-2 text-lg font-bold">Existing members</h2><ol className="list-decimal space-y-1 pl-5"><li>Choose Activate account.</li><li>Confirm your society number, date of birth and mobile digits.</li><li>Enter the one-time code.</li></ol><Link className="btn mt-4" href="/activate">{t("Activate account")}</Link></div>
    </div></Prose>;
}
