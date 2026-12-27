import { T } from "@/components/T";
import { getT } from "@/lib/i18n";
import { hasBackend } from "@/lib/config";
import { Unavailable } from "@/components/public";
import type { Metadata } from "next";
import { Field, PageHead } from "@/components/ui";
import { Prose } from "@/components/public";
import { ActionForm, Submit } from "@/components/client";
import { trackApplication } from "@/app/actions/registry";

export const metadata: Metadata = { title: "Track an Application" };
export default async function Page() {
  if (!hasBackend) return <Unavailable title={(await getT()).t("Track an application")} />;
  return <Prose><PageHead title="Track an Application" intro="Enter the reference with the date of birth and mobile number used on the application." />
    <ActionForm action={trackApplication} className="card mx-auto max-w-xl space-y-4">
      <Field label="Application reference" name="ref" required placeholder="APP-2026-00001" autoComplete="off" /><Field label="Date of birth" name="dob" type="date" required />
      <Field label="Mobile (10 digits)" name="mobile" inputMode="numeric" pattern="\d{10}" required /><Submit><T s="Show status" /></Submit></ActionForm>
  </Prose>;
}
