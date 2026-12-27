import { T } from "@/components/T";
import { getT } from "@/lib/i18n";
import { hasBackend } from "@/lib/config";
import { Unavailable } from "@/components/public";
import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Field, PageHead, Select } from "@/components/ui";
import { Prose } from "@/components/public";
import { ActionForm, Submit } from "@/components/client";
import { uploadApplicationFile } from "@/app/actions/registry";
import { verify } from "@/lib/token";
import { UPLOAD_COOKIE } from "@/lib/upload";
import { isDemo, sessionSecret } from "@/lib/config";

export const metadata: Metadata = { title: "Application received", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Page() {
  if (!hasBackend) return <Unavailable title={(await getT()).t("Apply for Membership")} />;
  const slot = verify<{ ref: string }>((await cookies()).get(UPLOAD_COOKIE)?.value, sessionSecret());
  return <Prose><PageHead title={slot ? "Application received" : "Upload time ended"} />
    {slot ? <><p role="status" className="card mx-auto max-w-3xl"><T s="Application received. Your reference is" />{" "}<strong>{slot.ref}</strong><T s=". Keep it. Visit the Society office with your original identity and service documents: membership cannot be approved without this." /></p>
      <ActionForm action={uploadApplicationFile} className="card mx-auto max-w-3xl space-y-4"><h2 className="text-lg font-bold"><T s="Add photographs and documents (optional)" /></h2>
        <Select label="Kind" name="kind" options={[["member-photo", "My photograph"], ["nominee-photo", "Nominee photograph"], ["identity", "Identity document"], ["service-proof", "Service proof"], ["other", "Other"]]} />
        <Field label="File (JPG or PNG; documents may be PDF; under 4 MB)" name="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required />
        {isDemo && <label className="flex min-h-11 items-start gap-2"><input type="checkbox" name="demo" required className="mt-1 size-5 accent-blue" /><T s="This file holds no real personal details." /></label>}
        <Submit><T s="Upload" /></Submit><p className="text-sm text-muted"><T s="Uploading is possible for one hour. Nobody can view these files online except authorised Society officers." /></p></ActionForm></>
      : <p className="card mx-auto max-w-3xl"><T s="Bring your documents to the Society office." /></p>}
    <p className="text-center"><Link className="link" href="/membership/status"><T s="Track your application" /></Link></p>
  </Prose>;
}
