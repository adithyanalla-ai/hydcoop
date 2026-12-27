import { T } from "@/components/T";
import { getT } from "@/lib/i18n";
import { hasBackend } from "@/lib/config";
import { Unavailable } from "@/components/public";
import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { Prose } from "@/components/public";
import { ActionForm, Submit } from "@/components/client";
import Link from "next/link";
import { PersonalFields, EmploymentFields, ContactFields, NomineeFields } from "@/components/ApplicantFields";
import { ApplySteps } from "@/components/ApplySteps";
import { applyOnline } from "@/app/actions/registry";
import { publicExtras } from "@/data/public";
import { isDemo } from "@/lib/config";
export const metadata: Metadata = { title: "Apply for Membership" };
export const dynamic = "force-dynamic";
export default async function Page() {
  if (!hasBackend) return <Unavailable title={(await getT()).t("Apply for Membership")} />;
  const open = (await publicExtras()).applicationsOpen;
  const tick = (name: string, label: string) => <label className="flex min-h-11 items-start gap-2"><input type="checkbox" name={name} required className="mt-1 size-5 accent-blue" />{label}</label>;
  return <Prose><PageHead art="membership" title="Apply for Membership" intro="This is the first step only. You must then visit the Society office with original documents. Membership starts after that verification and approval." />
    {!open ? <p className="card"><T s="Online applications are not open. Please collect the form from the Society office." /></p>
      : <ActionForm action={applyOnline} className="card mx-auto max-w-3xl space-y-4">
        {isDemo && <p role="note" className="rounded-xl border border-blue bg-cloud p-3 font-semibold"><T s="Demonstration only. This application does not reach the Society. Do not enter real personal details." /></p>}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
        <ApplySteps steps={["Personal", "Employment", "Contact", "Nominees", "Review"]}>
          {[<div key="p" className="grid gap-4 md:grid-cols-2"><PersonalFields /></div>,
            <div key="e" className="grid gap-4 md:grid-cols-2"><EmploymentFields /></div>,
            <div key="c" className="grid gap-4 md:grid-cols-2"><ContactFields /></div>,
            <NomineeFields key="n" />,
            <div key="r" className="space-y-3"><p className="text-sm text-muted"><T s="After you submit you can upload your photograph and copies of documents. You must still bring the originals to the Society office." /></p>
              {tick("declare", "The details are correct. I consent to the Society using them to process this application, and I will attend the office for verification.")}
              {isDemo && tick("demo", "I have entered fictitious details.")}
              <Submit><T s="Submit application" /></Submit></div>]}
        </ApplySteps></ActionForm>}
    <p className="text-center"><Link className="link" href="/membership/status"><T s="Track an application" /></Link></p>
  </Prose>;
}
