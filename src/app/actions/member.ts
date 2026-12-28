"use server";
import { redirect } from "next/navigation";
import { rpc, UserError } from "@/data/rpc";
import { requireMember } from "@/lib/session";
import { saveUpload, saveUploads } from "@/lib/files";
import { parsePaise } from "@/lib/money";
import { CORRECTION_GROUPS } from "@/lib/corrections";
import { rateLimit } from "@/lib/ratelimit";
import { run, s } from "./run";
import type { FormState } from "@/components/client";
import type { GrievanceSetup } from "@/data/types";

/** The only way a member asks for a record to change. Nothing authoritative is written here. */
export async function submitGrievance(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const me = await requireMember();
    if (!rateLimit(`req:${me.memberId}`, 20, 3600_000)) throw new UserError("Request limit reached. Please try again later.");
    const category = s(f, "category", 100);
    const cat = (await rpc<GrievanceSetup>("grievance_setup")).categories.find((c) => c.name === category && c.active);
    if (!cat) throw new UserError("Choose a valid category.");
    const files = await saveUploads(f.getAll("files"), "grievance-attachments", me.memberId);
    let value: unknown = s(f, "proposed", 300) || undefined;
    if (cat.field === "mobile" && value && !/^\d{10}$/.test(String(value))) throw new UserError("Enter a 10 digit mobile number.");
    if (cat.field === "bank" && (s(f, "account", 30) || s(f, "ifsc", 11))) {
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(s(f, "ifsc", 11)) || !/^\d{9,18}$/.test(s(f, "account", 30)) || !s(f, "bank", 80)) throw new UserError("Check the bank name, IFSC and account number.");
      // Only the last four digits are kept; full account numbers are never stored by this platform.
      value = { name: s(f, "bank", 80), ifsc: s(f, "ifsc", 11), last4: s(f, "account", 30).slice(-4) };
    }
    if (cat.field === "photo" || cat.field === "nominee_photo") {
      const photo = await saveUpload(f.get("photo"), "grievance-attachments", "image", me.memberId);
      if (photo) { files.push(photo); value = cat.field === "photo" ? photo : { nomineeId: s(f, "nomineeId", 40), fileId: photo }; }
      else value = undefined;
    }
    const ref = await rpc<string>("grievance_submit", {
      p_category: category, p_subject: s(f, "subject", 150), p_details: s(f, "details"), p_related: s(f, "related", 200) || null,
      p_change: cat.kind === "correction" && cat.field && value !== undefined ? { field: cat.field, value } : null, p_remarks: s(f, "remarks", 500) || null, p_files: files,
    });
    redirect(`/member/grievances/${ref}`);
  });
}
/** One request, many details. Nothing on the record changes until an officer approves each one. */
export async function submitCorrection(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const me = await requireMember();
    if (!rateLimit(`req:${me.memberId}`, 20, 3600_000)) throw new UserError("Request limit reached. Please try again later.");
    const items = CORRECTION_GROUPS.flatMap((g) => g.fields).map((x) => ({ field: x.field, value: s(f, x.field, 300) })).filter((x) => x.value);
    const photo = await saveUpload(f.get("photo"), "member-documents", "image", me.memberId);
    if (photo) items.push({ field: "photo", value: photo });
    const files = await saveUploads(f.getAll("files"), "member-documents", me.memberId);
    await rpc("correction_submit", { p_reason: s(f, "reason", 1000), p_items: items, p_files: files });
    redirect("/member/profile/corrections");
  });
}
export async function replyCorrection(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const me = await requireMember();
    const files = await saveUploads(f.getAll("files"), "member-documents", me.memberId);
    await rpc("correction_reply", { p_ref: s(f, "ref", 30), p_remark: s(f, "remark", 500), p_files: files });
    return "Sent to the Society office.";
  });
}
export async function replyGrievance(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const me = await requireMember();
    if (s(f, "body").length < 3) throw new UserError("Write the information you are adding.");
    const files = await saveUploads(f.getAll("files"), "grievance-attachments", me.memberId);
    await rpc("grievance_reply", { p_ref: s(f, "ref", 30), p_body: s(f, "body"), p_files: files });
    return "Sent. The request is back under review.";
  });
}
export async function submitLoan(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const me = await requireMember();
    const amount = parsePaise(s(f, "amount", 20));
    if (!amount) throw new UserError("Enter the loan amount.");
    if (f.get("confirm") !== "on") throw new UserError("Please confirm that the details are correct.");
    const files = await saveUploads(f.getAll("files"), "member-documents", me.memberId);
    if (!files.length) throw new UserError("Upload at least one supporting document.");
    const ref = await rpc<string>("loan_apply", { p_scheme: s(f, "scheme", 60), p_amount: amount, p_months: Math.trunc(Number(f.get("months"))) || 0, p_purpose: s(f, "purpose", 300), p_sureties: [s(f, "surety1", 20), s(f, "surety2", 20)].filter(Boolean), p_files: files });
    redirect(`/member/loans/applications/${ref}`);
  });
}
export async function markRead() {
  await requireMember();
  await rpc("mark_notifications_read");
  redirect("/member/notifications");
}
export async function openNotification(f: FormData) {
  await requireMember();
  await rpc("mark_notification_read", { p_id: Number(s(f, "id", 20)) || 0 });
  const href = s(f, "href", 200);
  // Only paths within this site are followed.
  redirect(/^\/(?!\/)[\w\-/]*$/.test(href) ? href : "/member/notifications");
}
