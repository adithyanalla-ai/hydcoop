import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { Prose, Placeholder } from "@/components/public";
export const metadata: Metadata = { title: "Membership" };
export default async function Page() {
  const { t } = await getT();
  return <Prose><PageHead art="membership" title={t("Membership")} intro="How membership works, and how existing members get online access." />
    <div className="grid gap-4 md:grid-cols-2">
      <div className="card"><h2 className="mb-2 text-lg font-bold">Becoming a member</h2><Placeholder>Eligibility, entrance fee, share subscription and application procedure.</Placeholder><p className="mt-3"><Link className="btn" href="/membership/apply">Apply for membership</Link></p><p className="mt-3">Blank forms are listed under <Link className="font-semibold text-society underline" href="/downloads">Forms and Downloads</Link>.</p></div>
      <div className="card"><h2 className="mb-2 text-lg font-bold">Existing members</h2><ol className="list-decimal space-y-1 pl-5"><li>Ask the Society office to create access for your employee code.</li><li>Collect your temporary password after your identity is verified.</li><li>Sign in and set your own password.</li></ol><Link className="btn mt-4" href="/member/forgot-password#activation">{t("Account Activation")}</Link></div>
    </div></Prose>;
}
