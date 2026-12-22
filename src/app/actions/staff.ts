"use server";
import { revalidatePath } from "next/cache";
import ExcelJS from "exceljs";
import Papa from "papaparse";
import { db, uid, today, audit, notify } from "@/data/store";
import { requireStaff } from "@/lib/session";
import { checkerAllowed, nextLoanStages, nextContentStates, validateNominationShares, type LoanStage, type ContentState } from "@/lib/rules";
import { can, ROLES, type Role } from "@/lib/permissions";
import { stageImport } from "@/lib/import";
import { saveUpload } from "@/lib/files";
import { acct, loansOf } from "@/data/queries";
import { sum } from "@/lib/money";
import type { Content, Member } from "@/data/types";
import type { FormState } from "@/components/client";

const s = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? "").trim().slice(0, max);
const done = () => revalidatePath("/", "layout");
/** Files are publicly readable only while their content item is published to the public. */
function setPublic(c: Content, on: boolean) {
  for (const id of [c.attachmentId, c.imageId]) { const file = db().files.find((x) => x.id === id); if (file) file.public = on; }
}

function applyChange(m: Member, c: { kind: string; data: Record<string, string> }): string | null {
  const d = c.data;
  if (c.kind === "address") m.address = d.address;
  else if (c.kind === "mobile") m.mobile = d.mobile;
  else if (c.kind === "bank") m.bank = { name: d.name, ifsc: d.ifsc, last4: d.last4, verified: true };
  else if (c.kind === "photo") { if (m.photoId) m.photoHistory.push({ id: m.photoId, at: today() }); m.photoId = d.photoId; }
  else if (c.kind === "nominee") {
    const others: { id: string; share: number; active: boolean }[] = JSON.parse(d.others);
    const old = m.nominees.find((n) => n.id === d.target);
    const next = { id: uid("n"), name: d.name, relation: d.relation, dob: d.dob, phone: d.phone, address: d.address, guardian: d.guardian || undefined, share: Number(d.share),
      nominatedOn: today(), verified: true, active: true, photoId: d.photoId || old?.photoId, documents: ["Nomination request"] };
    const err = validateNominationShares([...others.map((o) => ({ share: o.share, active: o.active })), { share: next.share, active: true }], db().settings.maxNominees);
    if (err) return err;
    // Previous versions are kept as historical records, never overwritten.
    const versions = [];
    for (const o of others) {
      const n = m.nominees.find((x) => x.id === o.id && x.active);
      if (!n) return "The nomination changed after this request was made. Reject it and ask the member to resubmit.";
      if (!o.active || o.share !== n.share) { n.active = false; if (o.active) versions.push({ ...n, id: uid("n"), share: o.share, active: true, nominatedOn: today() }); }
    }
    if (old) old.active = false;
    m.nominees.push(next, ...versions);
  }
  return null;
}

export async function actOnRequest(_: FormState, f: FormData): Promise<FormState> {
  const intent = s(f, "intent");
  const { user } = await requireStaff(intent === "approve" || intent === "reject-final" ? "requests.approve" : "requests.verify");
  const r = db().requests.find((x) => x.id === s(f, "id"));
  if (!r) return { error: "Request not found." };
  const remark = s(f, "remark", 300);
  const add = (status: typeof r.status, note: string) => { r.status = status; r.history.push({ status, at: today(), by: user.name, remark: note }); audit(user.name, `Request ${status.toLowerCase()}`, r.ref); notify(r.memberId, `Update on request ${r.ref}`, `/member/services/${r.ref}`); };
  if (intent === "verify") {
    if (r.status !== "Submitted") return { error: "Only submitted requests can be verified." };
    r.verifiedBy = user.id; r.assignee = user.id; add("Verified", remark || "Documents checked");
  } else if (intent === "approve") {
    if (r.status !== "Verified") return { error: "The request must be verified first." };
    if (!checkerAllowed(user.id, r.verifiedBy)) return { error: "Maker-checker: the person who verified cannot approve." };
    if (r.change) { const err = applyChange(db().members.find((m) => m.id === r.memberId)!, r.change); if (err) return { error: err }; }
    r.resolution = remark || "Approved"; add("Approved", r.resolution);
  } else if (intent === "resolve") {
    if (r.change || !["Submitted", "Verified"].includes(r.status)) return { error: "Record changes must go through approval." };
    if (!remark) return { error: "Enter the response the member will see." };
    r.resolution = remark; add("Resolved", remark);
  } else {
    if (!["Submitted", "Verified"].includes(r.status)) return { error: "This request is already closed." };
    if (!remark) return { error: "Give a reason for rejection." };
    r.resolution = remark; add("Rejected", remark);
  }
  done();
  return { ok: "Saved." };
}

export async function advanceLoan(_: FormState, f: FormData): Promise<FormState> {
  const to = s(f, "to") as LoanStage;
  const { user } = await requireStaff(to === "Approved" || (to === "Rejected" && s(f, "from") === "Pending approval") ? "loans.approve" : "loans.process");
  const a = db().applications.find((x) => x.id === s(f, "id"));
  if (!a || !nextLoanStages(a.stage).includes(to)) return { error: "That step is not allowed from the current stage." };
  if (a.stage === "Pending approval" && !can(user.role, "loans.approve")) return { error: "Only an approving authority can decide this." };
  if (to === "Approved" && a.history.some((h) => h.by === user.name)) return { error: "Maker-checker: you processed this application, so another officer must approve it." };
  if (to === "Disbursed" && a.history.some((h) => h.stage === "Approved" && h.by === user.name)) return { error: "Maker-checker: the approver cannot also disburse." };
  a.stage = to; a.history.push({ stage: to, at: today(), by: user.name });
  audit(user.name, `Loan application ${to}`, a.ref); notify(a.memberId, `Your loan application ${a.ref} was updated`, `/member/loans/applications/${a.ref}`);
  done();
  return { ok: `Moved to ${to}. No ledger entry is posted: accounting stays in Smart CBS.` };
}

export async function addMember(_: FormState, f: FormData): Promise<FormState> {
  const { user } = await requireStaff("requests.verify");
  const societyNo = s(f, "societyNo", 20).toUpperCase(), name = s(f, "name", 80), mobile = s(f, "mobile", 10), dob = s(f, "dob", 10), joined = s(f, "joined", 10);
  if (!/^[A-Z0-9-]{3,20}$/.test(societyNo) || name.length < 2 || !/^\d{10}$/.test(mobile) || !dob || !joined) return { error: "Complete all fields with a valid society number and 10 digit mobile." };
  if (db().members.some((m) => m.societyNo === societyNo || m.mobile === mobile)) return { error: "A member with this society number or mobile already exists." };
  const id = uid("m");
  db().members.push({ id, glId: "Pending", societyNo, employeeId: s(f, "employeeId", 20), generalNo: s(f, "generalNo", 20), name, relativeName: "", gender: s(f, "gender", 10), dob, mobile, email: "", address: "", rank: s(f, "rank", 40), unit: s(f, "unit", 60), posting: s(f, "unit", 60),
    joinedSociety: today(), joinedService: joined, retirement: `${Number(dob.slice(0, 4)) + 61}${dob.slice(4)}`, service: "Serving", status: "Inactive", bank: { name: "Not recorded", last4: "0000", ifsc: "—", verified: false }, photoHistory: [],
    accounts: (["share", "thrift", "voluntary", "mbf"] as const).map((key) => ({ key, opening: 0, txns: [], updated: today() })), mbfDue: 0, demandStopped: true, nominees: [], history: [{ date: today(), text: `Record created by ${user.name}; awaiting approval` }], documents: [] });
  audit(user.name, "Created member record", societyNo); done();
  return { ok: "Record created as Inactive. An approving officer must activate it." };
}
export async function activateMember(f: FormData) {
  const { user } = await requireStaff("requests.approve");
  const m = db().members.find((x) => x.id === s(f, "id"));
  if (!m || m.status === "Active") return;
  m.status = "Active"; m.history.push({ date: today(), text: `Membership record approved by ${user.name}` }); audit(user.name, "Approved member record", m.societyNo); done();
}

export async function stageFile(_: FormState, f: FormData): Promise<FormState> {
  const { user } = await requireStaff("import.stage");
  const file = f.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a CSV or XLSX file." };
  if (file.size > 2 * 1024 * 1024) return { error: "The file is larger than 2 MB." };
  let table: string[][] = [];
  try {
    if (/\.csv$/i.test(file.name)) table = Papa.parse<string[]>((await file.text()).replace(/^\uFEFF/, ""), { skipEmptyLines: true }).data;
    else if (/\.xlsx$/i.test(file.name)) {
      const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await file.arrayBuffer());
      wb.worksheets[0]?.eachRow((row) => { table.push(Array.from({ length: row.cellCount }, (_, i) => row.getCell(i + 1).text)); });
    } else return { error: "Only .csv and .xlsx files are accepted." };
  } catch { return { error: "The file could not be read." }; }
  if (table.length < 2 || table.length > 5001) return { error: "The file needs a header row and 1 to 5,000 data rows." };
  const known = db().members.map((m) => ({ societyNo: m.societyNo, name: m.name, shareBalance: acct(m, "share"), thriftBalance: acct(m, "thrift"), loanPrincipal: sum(loansOf(m.id).map((l) => l.outstanding)) }));
  const { rows, missing } = stageImport(table, known);
  if (missing.length) return { error: `Required columns not found: ${missing.join(", ")}. Check the header names.` };
  const failed = rows.filter((r) => r.errors.length).length;
  db().imports.unshift({ id: uid("imp"), file: file.name.slice(0, 80), at: today(), by: user.id, total: rows.length, valid: rows.length - failed, failed, duplicates: rows.filter((r) => r.duplicate).length, mismatches: rows.filter((r) => r.mismatches.length).length, status: "Staged", rows });
  audit(user.name, "Staged import", file.name); done();
  return { ok: `Staged ${rows.length} rows for preview. Nothing has been changed.` };
}
export async function decideImport(_: FormState, f: FormData): Promise<FormState> {
  const { user } = await requireStaff("import.approve");
  const b = db().imports.find((x) => x.id === s(f, "id"));
  if (!b || b.status !== "Staged") return { error: "This batch is not awaiting a decision." };
  if (s(f, "intent") === "accept") {
    if (!checkerAllowed(user.id, b.by)) return { error: "Maker-checker: the uploader cannot authorise this import." };
    b.status = "Accepted"; b.approvedBy = user.id; db().settings.dataAsOf = today();
  } else b.status = "Discarded";
  audit(user.name, `Import ${b.status}`, b.file); done();
  return { ok: b.status === "Accepted" ? "Accepted as a reconciliation record. Balances were not overwritten; review mismatches against Smart CBS." : "Discarded." };
}

export async function addCorrespondence(_: FormState, f: FormData): Promise<FormState> {
  const { user } = await requireStaff("correspondence");
  const dir = s(f, "dir") === "Outward" ? "Outward" : "Inward", party = s(f, "party", 100), subject = s(f, "subject", 200);
  if (!party || !subject) return { error: "Enter the party and subject." };
  const ref = `${dir === "Inward" ? "IN" : "OUT"}-D-${String(db().correspondence.length + 1).padStart(3, "0")}`;
  db().correspondence.unshift({ id: uid("c"), dir, ref, party, subject, date: today() }); audit(user.name, "Registered correspondence", ref); done();
  return { ok: `Registered ${ref}.` };
}
export async function addTask(_: FormState, f: FormData): Promise<FormState> {
  const { user } = await requireStaff("tasks");
  const title = s(f, "title", 150);
  if (!title || !s(f, "due")) return { error: "Enter a title and due date." };
  db().tasks.unshift({ id: uid("t"), title, assignee: s(f, "assignee", 80), due: s(f, "due", 10), done: false }); audit(user.name, "Created task", title); done();
  return { ok: "Task added." };
}
export async function toggleTask(f: FormData) {
  await requireStaff("tasks");
  const t = db().tasks.find((x) => x.id === s(f, "id"));
  if (t) t.done = !t.done;
  done();
}

const TYPES: Content["type"][] = ["notice", "activity", "document", "faq", "welfare", "leader", "statistic", "page"];
export async function saveContent(_: FormState, f: FormData): Promise<FormState> {
  const { user } = await requireStaff("content.edit");
  const type = s(f, "type") as Content["type"], title = s(f, "title", 160);
  if (!TYPES.includes(type) || title.length < 2) return { error: "Choose a type and enter a title." };
  const existing = db().content.find((c) => c.id === s(f, "id"));
  const att = await saveUpload(f.get("attachment"), "document", { uploadedBy: user.id });
  if (att && "error" in att) return att;
  const meta: Record<string, string> = { ...existing?.meta };
  for (const [k, v] of f.entries()) if (k.startsWith("meta.")) meta[k.slice(5)] = String(v).slice(0, 500);
  const row: Content = {
    id: existing?.id ?? uid("ct"), type, title, titleTe: s(f, "titleTe", 200), body: s(f, "body", 5000), bodyTe: s(f, "bodyTe", 5000), category: s(f, "category", 60) || "General",
    date: s(f, "date", 10) || today(), expires: s(f, "expires", 10) || undefined, audience: s(f, "audience") === "members" ? "members" : "public",
    pinned: f.get("pinned") === "on", priority: f.get("priority") === "on", order: Number(s(f, "order")) || 0, meta,
    attachmentId: att ? att.id : existing?.attachmentId, imageId: existing?.imageId, author: user.id, state: "Draft",
  };
  if (existing) { setPublic(existing, false); Object.assign(existing, row); } else db().content.unshift(row);
  audit(user.name, existing ? "Edited content (back to Draft)" : "Created content", row.title); done();
  return { ok: "Saved as Draft. Send it for review when ready." };
}
export async function moveContent(_: FormState, f: FormData): Promise<FormState> {
  const to = s(f, "to") as ContentState;
  const publisherStep = to === "Approved" || to === "Published" || to === "Archived";
  const { user } = await requireStaff(publisherStep ? "content.publish" : "content.edit").catch((e) => { throw e; });
  const c = db().content.find((x) => x.id === s(f, "id"));
  if (!c || !nextContentStates(c.state).includes(to)) return { error: "That step is not allowed." };
  if (to === "Approved" && !checkerAllowed(user.id, c.author)) return { error: "Maker-checker: the author cannot approve their own content." };
  c.state = to;
  setPublic(c, to === "Published" && c.audience === "public");
  audit(user.name, `Content ${to}`, c.title); done();
  return { ok: `Now ${to}.` };
}
export async function contentImage(_: FormState, f: FormData): Promise<FormState> {
  const { user } = await requireStaff("content.edit");
  const c = db().content.find((x) => x.id === s(f, "id"));
  if (!c) return { error: "Content not found." };
  const r = await saveUpload(f.get("photo"), "image", { uploadedBy: user.id });
  if (!r) return { error: "Choose a photograph." };
  if ("error" in r) return r;
  setPublic(c, false);
  c.imageId = r.id; c.state = "Draft"; c.author = user.id; audit(user.name, "Changed content photograph", c.title); done();
  return { ok: "Photograph saved. The item is back in Draft for approval." };
}

export async function saveAccess(_: FormState, f: FormData): Promise<FormState> {
  const { user } = await requireStaff("access.manage");
  const set = db().settings;
  set.directoryMembers = f.get("directoryMembers") === "on";
  set.directoryRoles = ROLES.filter((r) => r !== "member" && f.get(`role.${r}`) === "on");
  set.directoryFields = (["photo", "rank", "societyNo", "unit", "status"] as const).filter((k) => f.get(`field.${k}`) === "on");
  audit(user.name, "Changed directory permissions", set.directoryRoles.join(", ")); done();
  return { ok: "Saved." };
}
export async function changeRole(_: FormState, f: FormData): Promise<FormState> {
  const { user } = await requireStaff("access.manage");
  const u = db().staff.find((x) => x.id === s(f, "id")), role = s(f, "role") as Role;
  if (!u || !ROLES.includes(role) || role === "member") return { error: "Invalid role." };
  if (u.id === user.id) return { error: "You cannot change your own role." };
  audit(user.name, "Changed role", `${u.login}: ${u.role} → ${role}`); u.role = role; done();
  return { ok: "Role updated." };
}
