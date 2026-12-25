import type { Metadata } from "next";
import { Field, PageHead } from "@/components/ui";
import { Prose } from "@/components/public";
import { ActionForm, Submit } from "@/components/client";
import { trackApplication } from "@/app/actions/registry";

export const metadata: Metadata = { title: "Track an Application" };
export default function Page() {
  return <Prose><PageHead title="Track an Application" intro="Enter the reference with the date of birth and mobile number used on the application." />
    <ActionForm action={trackApplication} className="card mx-auto max-w-xl space-y-4">
      <Field label="Application reference" name="ref" required placeholder="APP-2026-00001" autoComplete="off" /><Field label="Date of birth" name="dob" type="date" required />
      <Field label="Mobile (10 digits)" name="mobile" inputMode="numeric" pattern="\d{10}" required /><Submit>Show status</Submit></ActionForm>
  </Prose>;
}
