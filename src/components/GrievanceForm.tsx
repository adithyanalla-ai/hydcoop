"use client";
import { useState } from "react";
import { submitGrievance } from "@/app/actions/member";
import { ActionForm, Submit } from "./client";
import type { GrievanceSetup } from "@/data/types";

const PROPOSED: Record<string, [string, string]> = {
  name: ["Correct full name", "text"], mobile: ["Correct mobile number (10 digits)", "tel"], address: ["Correct address", "text"], rank: ["Correct rank", "text"], posting: ["Correct posting", "text"],
};
/** The fields shown follow the category, which arrives preselected from a "Request Correction" button. */
export function GrievanceForm({ categories, initial, related, nominees }: { categories: GrievanceSetup["categories"]; initial?: string; related?: string; nominees: { id: string; name: string }[] }) {
  const [category, set] = useState(categories.some((c) => c.name === initial) ? initial! : "");
  const cat = categories.find((c) => c.name === category);
  const field = (label: string, name: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} className="input" {...props} /></div>;
  return (
    <ActionForm action={submitGrievance} className="card max-w-2xl space-y-4">
      <div><label className="label" htmlFor="category">Category</label>
        <select id="category" name="category" className="input" required value={category} onChange={(e) => set(e.target.value)}>
          <option value="" disabled>Choose a category</option>{categories.map((c) => <option key={c.name}>{c.name}</option>)}
        </select></div>
      {field("Subject", "subject", { required: true, minLength: 3, maxLength: 150 })}
      <div><label className="label" htmlFor="details">Description</label><textarea id="details" name="details" className="input min-h-28" required minLength={10} maxLength={2000} /></div>
      {field("Related record or field (optional)", "related", { defaultValue: related, maxLength: 200 })}
      {cat?.kind === "correction" && cat.field && PROPOSED[cat.field] && field(PROPOSED[cat.field][0], "proposed", { type: PROPOSED[cat.field][1], maxLength: 300 })}
      {cat?.field === "bank" && <fieldset className="grid gap-3 sm:grid-cols-3"><legend className="label">Correct bank details</legend>{field("Bank name", "bank")}{field("IFSC", "ifsc", { maxLength: 11 })}{field("Account number", "account", { inputMode: "numeric", maxLength: 18, autoComplete: "off" })}<p className="text-sm text-muted sm:col-span-3">Only the last four digits are stored.</p></fieldset>}
      {cat?.field === "nominee_photo" && <div><label className="label" htmlFor="nomineeId">Nominee</label><select id="nomineeId" name="nomineeId" className="input" defaultValue={nominees.find((n) => related?.endsWith(n.name))?.id}>{nominees.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</select></div>}
      {(cat?.field === "photo" || cat?.field === "nominee_photo") && field("New photograph (JPG, PNG or WebP, under 4 MB)", "photo", { type: "file", accept: "image/jpeg,image/png,image/webp", required: true })}
      {field("Supporting photographs or documents (up to 3, 4 MB each)", "files", { type: "file", multiple: true, accept: "image/jpeg,image/png,image/webp,application/pdf" })}
      {field("Remarks (optional)", "remarks", { maxLength: 500 })}
      <p className="text-sm text-muted">Sending a request does not change your records. An administrator verifies it first.</p>
      <Submit>Submit request</Submit>
    </ActionForm>
  );
}
