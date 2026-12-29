import { T } from "@/components/T";
import type { Content } from "@/data/types";
import { saveContent } from "@/app/actions/admin";
import { ActionForm, Submit } from "./client";
import { Area, Field, Select } from "./ui";

export function ContentEditor({ c, preset }: { c?: Content; preset?: { type?: string; category?: string } }) {
  const meta = (k: string, label: string) => <Field key={k} label={label} name={`meta.${k}`} defaultValue={c?.meta?.[k]} />;
  return (
    <ActionForm action={saveContent} className="card space-y-4">
      <input type="hidden" name="id" value={c?.id ?? ""} />
      {["show", "start", "disabled"].map((k) => c?.meta?.[k] ? <input key={k} type="hidden" name={`meta.${k}`} value={c.meta[k]} /> : null)}
      <div className="grid gap-4 md:grid-cols-2">
        <Select label="Type" name="type" defaultValue={c?.type ?? preset?.type} options={[["notice", "Notice or circular"], ["activity", "Society event"], ["document", "Report or governance document"], ["faq", "FAQ"], ["welfare", "Welfare scheme"], ["statistic", "Society statistic"], ["page", "Page text (homepage, society information, contact)"]]} />
        <Field label="Category" name="category" defaultValue={c?.category ?? preset?.category} hint="Page text: home, about, history, vision, mission, objectives, who, services, governance, digital, official, contact, Milestone or Former committee. Events: Society Meetings, Welfare Activities, Official Visits, Member Services or Other Events." />
        <Field label="Title (English)" name="title" defaultValue={c?.title} hint="Statistics: Total members, Serving members, Retired members or Years of service." required />
        <Field label="Title (Telugu)" name="titleTe" defaultValue={c?.titleTe ?? ""} lang="te" />
        <Area label="Text or statistic value (English)" name="body" defaultValue={c?.body} />
        <Area label="Text (Telugu)" name="bodyTe" defaultValue={c?.bodyTe ?? ""} lang="te" />
        <Field label="Title (Hindi)" name="titleHi" defaultValue={c?.titleHi ?? ""} lang="hi" />
        <Area label="Text (Hindi)" name="bodyHi" defaultValue={c?.bodyHi ?? ""} lang="hi" />
        <Field label="Date" name="date" type="date" defaultValue={c?.date} /><Field label="Expiry date" name="expires" type="date" defaultValue={c?.expires ?? ""} />
        <Select label="Visibility" name="audience" defaultValue={c?.audience} options={[["public", "Public website"], ["members", "Signed-in members only"]]} />
        <Field label="Display order" name="order" type="number" defaultValue={c?.order ?? 0} />
        <Field label="Attachment (PDF or image)" name="attachment" type="file" accept="application/pdf,image/*" />
      </div>
      <div className="flex gap-6">{([["pinned", "Pinned"], ["priority", "Priority (also scrolls across the website)"]] as const).map(([k, l]) => <label key={k} className="flex min-h-11 items-center gap-2"><input type="checkbox" name={k} defaultChecked={c?.[k]} className="size-5 accent-blue" />{l}</label>)}</div>
      <details><summary className="min-h-11 cursor-pointer font-semibold"><T s="Welfare, event and office fields" /></summary>
        <div className="mt-3 grid gap-4 md:grid-cols-2">{meta("link", "Announcement link (optional)")}{meta("eligibility", "Eligibility")}{meta("documents", "Required documents")}{meta("dates", "Application dates")}{meta("benefit", "Approved benefit")}{meta("venue", "Venue (if approved)")}{meta("eventDate", "Event date (only if verified)")}{meta("year", "Milestone year (only if verified)")}{meta("established", "Year of establishment")}{meta("registration", "Registration number")}{meta("jurisdiction", "Jurisdiction")}{meta("membership", "Membership statistics")}{meta("address", "Office address")}{meta("phone", "Office telephone")}{meta("email", "Office email")}{meta("hours", "Working hours")}</div></details>
      <Submit><T s="Save draft" /></Submit>
    </ActionForm>
  );
}
