import type { Content } from "@/data/types";
import { saveContent } from "@/app/actions/staff";
import { ActionForm, Submit } from "./client";
import { Area, Field, Select } from "./ui";

export function ContentEditor({ c }: { c?: Content }) {
  const meta = (k: string, label: string) => <Field key={k} label={label} name={`meta.${k}`} defaultValue={c?.meta?.[k]} />;
  return (
    <ActionForm action={saveContent} className="card space-y-4">
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <div className="grid gap-4 md:grid-cols-2">
        <Select label="Type" name="type" defaultValue={c?.type} options={[["notice", "Notice or circular"], ["activity", "Society event"], ["document", "Governance document"], ["faq", "FAQ"], ["welfare", "Welfare scheme"], ["leader", "Leadership profile"], ["statistic", "Society statistic"], ["page", "Page block (loan scheme, office contact)"]]} />
        <Field label="Category" name="category" defaultValue={c?.category} hint="Leaders: Office bearer, Director, Committee Member, Subcommittee Member or Former. Page blocks: Loan scheme or Office contact." />
        <Field label="Title or full name (English)" name="title" defaultValue={c?.title} hint="Statistics: Total members, Serving members, Retired members or Years of service." required />
        <Field label="Title (Telugu)" name="titleTe" defaultValue={c?.titleTe} lang="te" />
        <Area label="Text, biography or statistic value (English)" name="body" defaultValue={c?.body} />
        <Area label="Text (Telugu)" name="bodyTe" defaultValue={c?.bodyTe} lang="te" />
        <Field label="Date" name="date" type="date" defaultValue={c?.date} /><Field label="Expiry date" name="expires" type="date" defaultValue={c?.expires} />
        <Select label="Visibility" name="audience" defaultValue={c?.audience} options={[["public", "Public website"], ["members", "Signed-in members only"]]} />
        <Field label="Display order" name="order" type="number" defaultValue={c?.order ?? 0} />
        <Field label="Attachment (PDF or image)" name="attachment" type="file" accept="application/pdf,image/*" />
      </div>
      <div className="flex gap-6">{([["pinned", "Pinned"], ["priority", "Priority"]] as const).map(([k, l]) => <label key={k} className="flex min-h-11 items-center gap-2"><input type="checkbox" name={k} defaultChecked={c?.[k]} className="size-5 accent-society" />{l}</label>)}</div>
      <details><summary className="min-h-11 cursor-pointer font-semibold">Leadership, welfare, event and office fields</summary>
        <div className="mt-3 grid gap-4 md:grid-cols-2">{meta("designation", "Society designation")}{meta("department", "Police department designation")}{meta("tenure", "Tenure (start to end)")}{meta("responsibilities", "Responsibilities")}{meta("contributions", "Contributions")}{meta("contact", "Official contact (only if authorised)")}
          {meta("eligibility", "Eligibility")}{meta("documents", "Required documents")}{meta("dates", "Application dates")}{meta("benefit", "Approved benefit")}{meta("venue", "Venue (if approved)")}{meta("address", "Office address")}{meta("phone", "Office telephone")}{meta("email", "Office email")}{meta("hours", "Working hours")}</div></details>
      <Submit>Save draft</Submit>
    </ActionForm>
  );
}
