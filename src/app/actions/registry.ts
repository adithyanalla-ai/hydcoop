"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { rpc, UserError } from "@/data/rpc";
import { saveUpload, saveApplicationDoc, saveOnlineDoc } from "@/lib/files";
import { privileged, canAuthenticate } from "@/lib/identity";
import { rateLimit } from "@/lib/ratelimit";
import { isDemo, sessionSecret } from "@/lib/config";
import { sign, verify } from "@/lib/token";
import { fmtDate } from "@/lib/rules";
import { UPLOAD_COOKIE } from "@/lib/upload";
import { flushSoon } from "@/lib/mail";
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
    const data = Object.fromEntries([1, 2, 3, 4].flatMap((i) => ["Name", "Relation", "Dob", "Share"].map((k) => [`nominee${i}${k}`, s(f, `nominee${i}${k}`, 80)])));
    const rows = [1, 2, 3, 4].filter((i) => data[`nominee${i}Name`]), nominees = data;
    if (rows.some((i) => !data[`nominee${i}Relation`])) throw new UserError("Give each nominee's relationship.");
    if (rows.some((i) => data[`nominee${i}Share`]) && rows.reduce((n, i) => n + Number(data[`nominee${i}Share`]), 0) !== 100) throw new UserError("Nominee shares must add up to 100.");
    let ref: string | null;
    try { ref = await privileged<string | null>("application_submit_online", { p: applicant(f), p_source: ip }); }
    catch (e) {
      const m = (e as { code?: string; message: string });
      if (m.code === "P0001") throw new UserError(m.message);
      throw new UserError("The application could not be submitted. Check the details, or apply at the office.");
    }
    if (!ref) throw new UserError(limited);
    if (rows.length) await privileged("application_nominees_online", { p_ref: ref, p_nominees: nominees });
    // A short-lived, signed permission to add files to this one application. It is not readable by page scripts.
    const secure = (await headers()).get("x-forwarded-proto") === "https";
    (await cookies()).set(UPLOAD_COOKIE, sign({ ref }, sessionSecret(), 3600), { httpOnly: true, sameSite: "strict", secure, path: "/", maxAge: 3600 });
    redirect("/membership/apply/documents");
  });
}
export async function uploadApplicationFile(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const slot = verify<{ ref: string }>((await cookies()).get(UPLOAD_COOKIE)?.value, sessionSecret());
    if (!slot) throw new UserError("The upload time has ended. Bring the documents to the Society office.");
    if (isDemo && f.get("demo") !== "on") throw new UserError("Confirm that the file holds no real personal details.");
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
    if (!rateLimit(`ip:upload:${ip}`, 30, 60 * 60_000) || !rateLimit(`ref:upload:${slot.ref}`, 10, 60 * 60_000)) throw new UserError("Too many uploads. Bring the remaining documents to the office.");
    const file = f.get("file");
    if (!(file instanceof File) || !file.size) throw new UserError("Choose a file.");
    const kind = s(f, "kind", 20);
    if (!["member-photo", "nominee-photo", "identity", "service-proof", "other"].includes(kind)) throw new UserError("Choose the kind of document.");
    await saveOnlineDoc(file, slot.ref, kind);
    return `${file.name.slice(0, 60)} received.`;
  });
}
export async function trackApplication(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const ref = s(f, "ref", 30), dob = s(f, "dob", 10), mobile = s(f, "mobile", 10);
    if (!/^APP-\d{4}-\d{5}$/i.test(ref) || !/^\d{4}-\d{2}-\d{2}$/.test(dob) || !/^\d{10}$/.test(mobile)) throw new UserError("Enter the reference, date of birth and 10 digit mobile.");
    if (!canAuthenticate()) throw new UserError("Tracking is not available. Please ask at the Society office.");
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
    const limited = "Too many attempts. Please try again later.";
    if (!rateLimit(`ip:track:${ip}`, 10, 60 * 60_000)) throw new UserError(limited);
    const r = await privileged<{ status?: string; submitted?: string; limited?: boolean } | null>("application_status", { p_ref: ref, p_dob: dob, p_mobile: mobile, p_source: ip });
    if (r?.limited) throw new UserError(limited);
    if (!r?.status) throw new UserError("No application matches these details.");
    const meaning: Record<string, string> = { Submitted: "Received. Visit the Society office with your original documents.", Verified: "Verified at the office. Awaiting approval.", Approved: "Approved. The office will arrange your account.", Rejected: "Not approved. Please contact the Society office." };
    return `${ref.toUpperCase()}, received ${fmtDate(r.submitted!)}: ${meaning[r.status]}`;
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
    await rpc("application_decide", { p_ref: s(f, "ref", 30), p_action: action, p_note: s(f, "note", 500), p_society_no: s(f, "societyNo", 20) }); flushSoon();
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
export async function updateEventPhoto(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("event_photo_update", { p_content: s(f, "id", 40), p_file: s(f, "file", 40), p_alt: s(f, "alt", 150), p_move: Number(s(f, "move", 2)) || 0 }); return "Saved. The event is back in Draft for approval."; });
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
