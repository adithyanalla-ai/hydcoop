"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { rpc, UserError } from "@/data/rpc";
import { saveUpload, saveApplicationDoc } from "@/lib/files";
import { privileged, canAuthenticate } from "@/lib/identity";
import { rateLimit } from "@/lib/ratelimit";
import { isDemo } from "@/lib/config";
import { run, s } from "./run";
import type { FormState } from "@/components/client";

// Membership, registers, galleries and committees. Every operation is authorised inside the database function it calls.

const FIELDS = ["name", "relativeName", "gender", "dob", "mobile", "email", "address", "employeeId", "generalNo", "rank", "unit", "joined"];
const applicant = (f: FormData) => Object.fromEntries(FIELDS.map((k) => [k, s(f, k, 300)]));

export async function applyOnline(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    if (s(f, "website", 100)) return "Application received."; // hidden field that only automated form fillers complete
    if (f.get("declare") !== "on") throw new UserError("Please confirm the declaration.");
    if (!canAuthenticate()) throw new UserError("Online applications are not available. Please apply at the Society office.");
    if (isDemo && f.get("demo") !== "on") throw new UserError("Confirm that you have entered fictitious details.");
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
    const limited = "Too many applications from this connection. Please try later or apply at the office.";
    if (!rateLimit(`ip:apply:${ip}`, 10, 60 * 60_000)) throw new UserError(limited);
    let ref: string | null;
    try { ref = await privileged<string | null>("application_submit_online", { p: applicant(f), p_source: ip }); }
    catch (e) {
      const m = (e as { code?: string; message: string });
      if (m.code === "P0001") throw new UserError(m.message);
      throw new UserError("The application could not be submitted. Check the details, or apply at the office.");
    }
    if (!ref) throw new UserError(limited);
    return `Application received. Your reference is ${ref}. Visit the Society office with your original identity and service documents: membership cannot be approved without this.`;
  });
}
export async function recordApplication(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { redirect(`/admin/applications/${await rpc<string>("application_record", { p: applicant(f) })}`); });
}
export async function attachApplicationDoc(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    await saveApplicationDoc(f.get("document"), s(f, "id", 40), s(f, "ref", 30), s(f, "kind", 20));
    return "Document added.";
  });
}
export async function verifyApplication(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    await rpc("application_verify", { p_ref: s(f, "ref", 30), p_checks: Object.fromEntries(["present", "identity", "service", "signature"].map((k) => [k, f.get(k) === "on"])), p_note: s(f, "note", 500) });
    return "Physical verification recorded. A different officer can now approve.";
  });
}
export async function decideApplication(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const action = s(f, "action", 10);
    await rpc("application_decide", { p_ref: s(f, "ref", 30), p_action: action, p_note: s(f, "note", 500), p_society_no: s(f, "societyNo", 20) });
    return action === "approve" ? "Membership approved. Create online access under Member Accounts." : "Recorded.";
  });
}
export async function setApplications(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("admin_application_setting", { p_open: f.get("open") === "on" }); });
}
export async function addRegisterEntry(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => `Registered ${await rpc<string>("register_add", { p: Object.fromEntries(["direction", "date", "party", "subject", "mode", "theirReference", "handledBy", "remarks"].map((k) => [k, s(f, k, 300)])) })}.`);
}
export async function cancelRegisterEntry(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("register_cancel", { p_ref: s(f, "ref", 30), p_reason: s(f, "reason", 200) }); return "Entry cancelled."; });
}
export async function addEventPhoto(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const photo = await saveUpload(f.get("photo"), "public-content", "image", null);
    if (!photo) throw new UserError("Choose a photograph.");
    await rpc("gallery_change", { p_content: s(f, "id", 40), p_add: photo, p_alt: s(f, "alt", 150) });
    return "Photograph added. The event is back in Draft for approval.";
  });
}
export async function removeEventPhoto(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("gallery_change", { p_content: s(f, "id", 40), p_remove: s(f, "file", 40) }); return "Removed. The event is back in Draft for approval."; });
}
export async function saveCommittee(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const members = s(f, "members", 5000).split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [name, designation] = l.split("|").map((x) => x.trim()); return { name, designation: designation ?? "" }; });
    const photo = await saveUpload(f.get("photo"), "public-content", "image", null);
    await rpc("committee_save", { p: { id: s(f, "id", 40), name: s(f, "name", 120), startsOn: s(f, "startsOn", 10), endsOn: s(f, "endsOn", 10), members, photoId: photo ?? "" } });
    return "Saved as Draft. A different officer must approve and publish it.";
  });
}
export async function moveCommittee(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("committee_move", { p_id: s(f, "id", 40), p_to: s(f, "to", 20) }); return `Now ${s(f, "to", 20)}.`; });
}
