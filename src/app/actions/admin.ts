"use server";
import { redirect } from "next/navigation";
import ExcelJS from "exceljs";
import Papa from "papaparse";
import { rpc, UserError } from "@/data/rpc";
import { saveUpload } from "@/lib/files";
import { parsePaise } from "@/lib/money";
import { IMPORT_KINDS, mapRows, type ImportKind } from "@/lib/import";
import { flushOutbox, mailMissing, send } from "@/lib/mail";
import { isDemo } from "@/lib/config";
import { supabase } from "@/lib/supabase";
import { requireAdmin } from "@/lib/session";
import { run, s } from "./run";
import type { FormState } from "@/components/client";

// Every operation below is authorised inside the database function it calls.

export async function actOnGrievance(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("grievance_act", { p_ref: s(f, "ref", 30), p_action: s(f, "action", 10), p_remark: s(f, "remark", 500), p_internal: s(f, "internal", 1000), p_cbs: s(f, "cbs", 80) }); });
}
const EDITABLE = ["name", "relative_name", "gender", "dob", "mobile", "email", "address", "admission_date", "status", "rank", "unit", "posting", "employee_id", "general_no", "joined_service", "retirement_date", "service_status"];
export async function updateMember(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const changes: Record<string, unknown> = {};
    for (const k of EDITABLE) if (f.has(k)) changes[k] = s(f, k, 300);
    if (s(f, "account", 30) || s(f, "ifsc", 11)) changes.bank = { name: s(f, "bank", 80), ifsc: s(f, "ifsc", 11), last4: s(f, "account", 30).slice(-4) };
    const n = await rpc<number>("admin_update_member", { p_member: s(f, "member", 40), p_changes: changes, p_reason: s(f, "reason", 300) });
    return n ? `${n} field(s) updated and recorded in the audit history.` : "Nothing had changed.";
  });
}
export async function setMemberPhoto(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const member = s(f, "member", 40);
    const photo = await saveUpload(f.get("photo"), "member-photos", "image", member);
    if (!photo) throw new UserError("Choose a photograph.");
    await rpc("admin_update_member", { p_member: member, p_changes: { photo }, p_reason: s(f, "reason", 300) });
    return "Photograph replaced. The previous one is kept in history.";
  });
}
export async function proposeNomination(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const member = s(f, "member", 40);
    const rows = [];
    for (let i = 0; i < Number(f.get("count")); i++) {
      if (!s(f, `n${i}.name`, 80)) continue;
      const photo = await saveUpload(f.get(`n${i}.photo`), "nominee-photos", "image", member);
      const doc = await saveUpload(f.get(`n${i}.document`), "nominee-documents", "document", member);
      rows.push({ ...Object.fromEntries(["name", "relation", "dob", "share", "guardian", "phone", "address"].map((k) => [k, s(f, `n${i}.${k}`, 300)])),
        photoId: photo ?? s(f, `n${i}.photoId`, 40), documentId: doc ?? s(f, `n${i}.documentId`, 40) });
    }
    if (!rows.length) throw new UserError("Enter at least one nominee.");
    await rpc("nomination_propose", { p_member: member, p_nominees: rows, p_reason: s(f, "reason", 300) });
    return "Proposed. A different officer must approve it before it takes effect.";
  });
}
export async function decideNomination(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("nomination_decide", { p_version: s(f, "version", 40), p_approve: f.get("decision") === "approve" }); });
}
export async function advanceLoan(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("loan_advance", { p_id: s(f, "id", 40), p_to: s(f, "to", 40) }); return "Updated."; });
}

export async function saveContent(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const attachment = await saveUpload(f.get("attachment"), "public-content", "document", null);
    const meta = Object.fromEntries([...f.entries()].filter(([k]) => k.startsWith("meta.")).map(([k, v]) => [k.slice(5), String(v).slice(0, 500)]));
    const id = await rpc<string>("content_save", { p: {
      ...Object.fromEntries(["id", "type", "title", "titleTe", "body", "bodyTe", "category", "date", "expires", "audience", "order"].map((k) => [k, s(f, k, 5000)])),
      pinned: f.get("pinned") === "on", priority: f.get("priority") === "on", meta, attachmentId: attachment ?? "" } });
    await rpc("content_translate", { p_id: id, p_lang: "hi", p_title: s(f, "titleHi", 5000), p_body: s(f, "bodyHi", 5000) });
    if (!s(f, "id")) redirect(`/admin/content/${id}`);
    return "Saved as Draft. Send it for review when ready.";
  });
}
export async function saveAnnouncement(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const attachment = await saveUpload(f.get("attachment"), "public-content", "document", null);
    const show = ["public", "members"].includes(s(f, "show", 10)) ? s(f, "show", 10) : "both";
    const link = s(f, "link", 500);
    if (link && !/^(\/(?![\/\\])|https:\/\/)/.test(link)) throw new UserError("Enter a path on this site or an https address.");
    const meta = { show, ...(s(f, "start", 10) && { start: s(f, "start", 10) }), ...(link && { link }), ...(s(f, "disabled", 4) === "true" && { disabled: "true" }) };
    const id = await rpc<string>("content_save", { p: {
      ...Object.fromEntries(["id", "title", "titleTe", "body", "bodyTe", "date", "expires", "order"].map((k) => [k, s(f, k, 2000)])),
      type: "notice", category: "Announcement", audience: show === "members" ? "members" : "public", pinned: false, priority: true, meta, attachmentId: attachment ?? "" } });
    await rpc("content_translate", { p_id: id, p_lang: "hi", p_title: s(f, "titleHi", 2000), p_body: s(f, "bodyHi", 2000) });
    return "Saved as Draft. Send it for review when ready.";
  });
}
export async function toggleAnnouncement(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("announcement_toggle", { p_id: s(f, "id", 40), p_on: s(f, "on", 1) === "1" }); return s(f, "on", 1) === "1" ? "Switched on." : "Switched off."; });
}
export async function verifyCorrection(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("correction_verify", { p_ref: s(f, "ref", 30), p_remark: s(f, "remark", 500) }); return "Verified. A different officer can now approve each detail."; });
}
export async function decideCorrection(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { const d = s(f, "decision", 10); await rpc("correction_decide", { p_item: s(f, "item", 40), p_decision: d, p_remark: s(f, "remark", 500) }); return d === "approve" ? "Approved and recorded." : d === "reject" ? "Rejected." : "Information requested from the member."; });
}
export async function moveContent(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("content_move", { p_id: s(f, "id", 40), p_to: s(f, "to", 20) }); return `Now ${s(f, "to", 20)}.`; });
}
export async function contentImage(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const list = await rpc<{ content: Record<string, unknown>[] }>("admin_content");
    const c = list.content.find((x) => x.id === s(f, "id", 40));
    if (!c) throw new UserError("Content not found.");
    const imageId = await saveUpload(f.get("photo"), "public-content", "image", null);
    if (!imageId) throw new UserError("Choose a photograph.");
    await rpc("content_save", { p: { ...c, date: c.date ?? "", expires: c.expires ?? "", order: String(c.order ?? 0), titleTe: c.titleTe ?? "", bodyTe: c.bodyTe ?? "", imageId, attachmentId: c.attachmentId ?? "" } });
    return "Photograph saved. The item is back in Draft for approval.";
  });
}
export async function saveBoard(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const photo = await saveUpload(f.get("photo"), "public-content", "image", null);
    await rpc("board_save", { p: {
      ...Object.fromEntries(["id", "name", "nameTe", "designation", "policeDesignation", "unit", "tier", "tenureStart", "tenureEnd", "biography", "responsibilities", "order"].map((k) => [k, s(f, k, 3000)])),
      featured: s(f, "tier", 1) === "1", former: f.get("former") === "on", active: f.get("active") === "on", photoId: photo ?? "" } });
    return "Saved as Draft. It appears publicly after a different officer approves and publishes it.";
  });
}
export async function moveBoard(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("board_move", { p_id: s(f, "id", 40), p_to: s(f, "to", 20) }); return `Now ${s(f, "to", 20)}.`; });
}
export async function saveScheme(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const amount = parsePaise(s(f, "maxAmount", 20));
    if (!amount) throw new UserError("Enter the maximum amount.");
    await rpc("scheme_save", { p: { slug: s(f, "slug", 60), name: s(f, "name", 100), rateBps: Math.round(Number(f.get("rate")) * 100), maxMonths: Number(f.get("maxMonths")), maxAmount: amount,
      eligibility: s(f, "eligibility"), documents: s(f, "documents").split("\n").map((x) => x.trim()).filter(Boolean), suretyCount: Number(f.get("suretyCount")), active: f.get("active") === "on" } });
  });
}

export async function addTask(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("add_task", { p_title: s(f, "title", 150), p_due: s(f, "due", 10) || null }); return "Task added."; });
}
export async function toggleTask(f: FormData) { await rpc("toggle_task", { p_id: s(f, "id", 40) }); redirect("/admin/dashboard"); }
export async function saveCategory(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("category_save", { p_name: s(f, "name", 100), p_active: f.get("active") === "on", p_sla: Number(f.get("sla")) || 15, p_order: Number(f.get("order")) || 100 }); });
}
export async function saveStatus(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("status_save", { p_code: s(f, "code", 40), p_label: s(f, "label", 40) }); });
}
export async function saveSettings(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("settings_save", { p_max_nominees: Number(f.get("maxNominees")) || 0 }); });
}
export async function saveRoles(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("set_user_roles", { p_user: s(f, "user", 40), p_roles: f.getAll("role").map(String) }); return "Roles updated."; });
}

export async function uploadImport(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const file = f.get("file");
    if (!(file instanceof File) || !file.size) throw new UserError("Choose a CSV or XLSX file.");
    if (file.size > 2 * 1024 * 1024) throw new UserError("The file is larger than 2 MB.");
    let table: string[][] = [];
    try {
      if (/\.csv$/i.test(file.name)) table = Papa.parse<string[]>((await file.text()).replace(/^\uFEFF/, ""), { skipEmptyLines: true }).data;
      else if (/\.xlsx$/i.test(file.name)) {
        const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await file.arrayBuffer());
        wb.worksheets[0]?.eachRow((row) => { table.push(Array.from({ length: row.cellCount }, (_, i) => row.getCell(i + 1).text)); });
      } else throw new UserError("Only .csv and .xlsx files are accepted.");
    } catch (e) { throw e instanceof UserError ? e : new UserError("The file could not be read."); }
    if (table.length < 2) throw new UserError("The file needs a header row and at least one data row.");
    const id = await rpc<string>("import_create", { p_kind: s(f, "kind", 20), p_file: file.name.slice(0, 80), p_headers: table[0], p_rows: table.slice(1) });
    redirect(`/admin/imports/${id}`);
  });
}
export async function validateImport(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const id = s(f, "id", 40);
    const raw = await rpc<{ kind: ImportKind; rows: string[][] } | null>("import_raw", { p_batch: id });
    if (!raw || !(raw.kind in IMPORT_KINDS)) throw new UserError("Import not found.");
    const mapping: Record<string, number> = {};
    for (const c of IMPORT_KINDS[raw.kind].columns) { const v = f.get(`map.${c.key}`); if (v !== null && v !== "") mapping[c.key] = Number(v); }
    const { missing, records } = mapRows(raw.kind, mapping, raw.rows);
    if (missing.length) throw new UserError(`Choose a column for: ${missing.join(", ")}.`);
    await rpc("import_stage", { p_batch: id, p_mapping: mapping, p_records: records });
    return "Validated. Review the preview. Nothing has been changed.";
  });
}
export async function decideImport(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const accept = f.get("intent") === "accept";
    const n = await rpc<number>("import_decide", { p_batch: s(f, "id", 40), p_accept: accept, p_as_of: s(f, "asOf", 10) || new Date().toISOString().slice(0, 10) });
    return accept ? `Imported ${n} row(s). Balance differences were posted as traceable adjustments.` : "Discarded.";
  });
}
export async function sendImportEntries(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const n = await rpc<number>("import_to_entries", { p_batch: s(f, "id", 40), p_as_of: s(f, "asOf", 10) || new Date().toISOString().slice(0, 10) });
    return `${n} row(s) sent for approval. Nothing is posted until a second officer approves.`;
  });
}
export async function attachReference(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const member = s(f, "member", 40), photo = s(f, "type", 60) === "Photograph";
    const file = await saveUpload(f.get("file"), photo ? "member-photos" : "member-documents", photo ? "image" : "document", member);
    if (!file) throw new UserError("Choose a file.");
    await rpc("document_reference_attach", { p_id: s(f, "ref", 40), p_file: file });
    return "File attached to the member.";
  });
}
export async function setEmail(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { const on = f.get("enabled") === "on"; await rpc("email_set", { p_enabled: on }); return on ? "Email notifications are on." : "Email notifications are off."; });
}
/** Goes only to the signed-in officer's own address, so it cannot be used to mail anyone else. */
export async function testEmail(): Promise<FormState> {
  return run(async () => {
    await requireAdmin("settings.manage");
    const missing = mailMissing();
    if (missing.length) throw new UserError(`Set these on the server first: ${missing.join(", ")}.`);
    const to = isDemo ? "officer@example.org" : (await (await supabase()).auth.getUser()).data.user?.email;
    if (!to || to.endsWith(".invalid")) throw new UserError("Your sign-in has no email address to send to.");
    try { await send({ to, subject: "Test message", body: "Email from the Society website is working." }); }
    catch (e) { throw new UserError(`The mail server refused the message (${(e as { code?: string }).code ?? "no code"}). Check the SMTP settings.`); }
    return isDemo ? "Demonstration: the message was recorded and not sent." : `Sent to ${to}. Check the inbox and the spam folder.`;
  });
}
export async function sendQueuedEmail(): Promise<FormState> {
  return run(async () => { await requireAdmin("settings.manage"); const r = await flushOutbox(50); return `Sent ${r.sent}. Not sent ${r.failed}.`; });
}
export async function assignGrievance(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("grievance_assign", { p_ref: s(f, "ref", 30), p_user: s(f, "user", 40) }); return "Assigned."; });
}
export async function resolveDifference(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("reconciliation_resolve", { p_id: Number(f.get("id")) || 0, p_note: s(f, "note", 300) }); return "Recorded."; });
}
export async function saveSecurity(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("security_save", { p_require_mfa: f.get("requireMfa") === "on" }); return "Saved."; });
}
