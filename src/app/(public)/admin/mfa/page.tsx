import { T } from "@/components/T";
import { getT } from "@/lib/i18n";
import { hasBackend } from "@/lib/config";
import { Unavailable } from "@/components/public";
import type { Metadata } from "next";
import Link from "next/link";
import { requireSignedInAdmin } from "@/lib/session";
import { MfaForm } from "@/components/MfaForm";

export const metadata: Metadata = { title: "Two-step sign-in", robots: { index: false } };
export default async function Page() {
  if (!hasBackend) return <Unavailable title={(await getT()).t("Administrator sign in")} />;
  const me = await requireSignedInAdmin();
  return <div className="wrap grid justify-center py-6 sm:py-10"><div className="card w-full max-w-md !p-6 sm:w-[28rem]">
    <h1 className="text-2xl font-bold"><T s="Two-step sign-in" /></h1>
    <p className="mb-5 mt-1 text-muted">{me.mfaPending ? "An authenticator code is required before the Admin Dashboard opens." : "Protect your administrator account with an authenticator app."}</p>
    <MfaForm />
    {!me.mfaPending && <p className="mt-4"><Link className="link" href="/admin/dashboard"><T s="← Back to the dashboard" /></Link></p>}
  </div></div>;
}
