"use server";
import { createHash, randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import Papa from "papaparse";
import { rpc, UserError } from "@/data/rpc";
import { getSession } from "@/lib/session";
import { saveUpload } from "@/lib/files";
import { parsePaise } from "@/lib/money";
import { run, s } from "./run";
import type { FormState } from "@/components/client";

// Permissions, maker-checker and atomic posting are enforced inside the database functions.
const amount = (f: FormData, k: string) => {
  const v = s(f, k, 20);
  if (!v) return null;
  const p = parsePaise(v);
  if (p === null || p < 0) throw new UserError("Enter a valid amount in rupees.");
  return p;
};

export async function saveLedgerAccount(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("gl_account_save", { p: JSON.stringify({ code: s(f, "code", 20), name: s(f, "name", 80), type: s(f, "type", 20), money: s(f, "money", 10), test: f.get("official") !== "on" }) }); });
}
export async function saveBankAccount(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    await rpc("bank_account_save", { p: JSON.stringify({ name: s(f, "name", 60), bank: s(f, "bank", 60), last4: s(f, "last4", 4), ifsc: s(f, "ifsc", 11), code: s(f, "code", 20) }) });
    return "Proposed. Another officer must approve it.";
  });
}
export async function decideBankAccount(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("bank_account_decide", { p_id: s(f, "id", 40), p_approve: s(f, "decision", 10) === "approve" }); });
}
export async function chooseRoute(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("voucher_set_bank", { p_id: s(f, "id", 40), p_choice: s(f, "route", 40) }); });
}
export async function proposeMapping(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const [kind, component] = s(f, "what", 60).split(":");
    await rpc("gl_mapping_propose", { p: JSON.stringify({ kind, component, debit: s(f, "debit", 40), credit: s(f, "credit", 40), from: s(f, "from", 10) }) });
    return "Proposed. Another officer must approve it.";
  });
}
export async function decideMapping(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("gl_mapping_decide", { p_id: s(f, "id", 40), p_approve: s(f, "decision", 10) === "approve" }); });
}
export async function prepareJournal(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const lines = [0, 1, 2, 3, 4, 5].map((i) => ({ account: s(f, `account${i}`, 20), debit: amount(f, `debit${i}`) ?? 0, credit: amount(f, `credit${i}`) ?? 0 })).filter((l) => l.account || l.debit || l.credit);
    const ref = await rpc<string>("journal_prepare", { p_doc: JSON.stringify({ kind: s(f, "kind", 20), date: s(f, "date", 10), narration: s(f, "narration", 200), sourceRef: s(f, "sourceRef", 60), key: s(f, "key", 80), lines }) });
    return `${ref} sent for approval.`;
  });
}
export async function actJournal(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const what = s(f, "decision", 10), id = s(f, "id", 40), reason = s(f, "reason", 200);
    if (what === "reverse") return `${await rpc<string>("journal_reverse", { p_id: id, p_reason: reason })} sent for approval.`;
    return `${await rpc<string>("journal_decide", { p_id: id, p_approve: what === "approve", p_reason: reason })}.`;
  });
}
export async function backfillBooks(): Promise<FormState> {
  return run(async () => `${await rpc<number>("journal_backfill")} transactions added to the books.`);
}
export async function closeYear(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    if (f.get("confirm") !== "on") throw new UserError("Tick the confirmation to close the year.");
    await rpc("year_close", { p_start: s(f, "start", 10), p_surplus: s(f, "surplus", 20) });
    return "The financial year is closed and its months are locked.";
  });
}

export async function proposeRule(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const domain = s(f, "domain", 40), max = amount(f, "max"), method = s(f, "method", 30);
    const stages = [1, 2, 3, 4].flatMap((i) => { const above = amount(f, `above${i}`), by = s(f, `by${i}`, 20); return by && above !== null ? [{ above_paise: String(above), by }] : []; });
    const value = domain === "approval.levels" ? { stages } : domain === "approval.sanctioner_releases" ? { allow: "true" } : domain.startsWith("approval.") ? { max_paise: max } : domain === "loan.repayment" ? { method } : {};
    await rpc("rule_propose", { p_domain: domain, p_value: JSON.stringify(value), p_note: s(f, "note", 500), p_from: s(f, "from", 10) });
    return "Proposed. It has no effect until another officer approves it.";
  });
}
export async function decideRule(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("rule_decide", { p_id: s(f, "id", 40), p_approve: s(f, "decision", 10) === "approve", p_official: f.get("official") === "on" }); });
}

export async function submitClaim(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const me = await getSession();
    if (!me) throw new UserError("Please sign in again.");
    const file = me.memberId ? await saveUpload(f.get("document"), "member-documents", "document", me.memberId) : null;
    const ref = await rpc<string>("claim_submit", { p_kind: s(f, "kind", 20), p_details: s(f, "details", 1000), p_requested: amount(f, "requested"), p_member_no: s(f, "memberNo", 30), p_files: JSON.stringify(file ? [file] : []) });
    return `Claim ${ref} submitted.`;
  });
}
export async function actClaim(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => `${await rpc<string>("claim_act", { p_id: s(f, "id", 40), p_action: s(f, "decision", 10), p_amount: amount(f, "amount"), p_remark: s(f, "remark", 300) })}.`);
}
export async function payClaim(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    await rpc("claim_pay", { p_claim: s(f, "id", 40), p_paid_on: s(f, "paidOn", 10), p_mode: s(f, "mode", 20), p_reference: s(f, "reference", 60), p_key: s(f, "key", 80) || randomUUID() });
    return "Payment recorded and sent for approval.";
  });
}
export async function releaseSurety(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("surety_release", { p_id: s(f, "id", 40), p_reason: s(f, "reason", 200) }); return "Surety released."; });
}

/** Columns: Date (YYYY-MM-DD or DD/MM/YYYY), Description, Reference, and either Amount or Credit and Debit. */
export async function importStatement(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const file = f.get("file");
    if (!(file instanceof File) || !file.size) throw new UserError("Choose the statement file.");
    if (file.size > 2 * 1024 * 1024) throw new UserError("The file is larger than 2 MB.");
    const bytes = await file.arrayBuffer();
    let table: string[][] = [];
    try {
      if (/\.csv$/i.test(file.name)) table = Papa.parse<string[]>(Buffer.from(bytes).toString("utf8").replace(/^\uFEFF/, ""), { skipEmptyLines: true }).data;
      else if (/\.xlsx$/i.test(file.name)) {
        const wb = new ExcelJS.Workbook(); await wb.xlsx.load(bytes);
        wb.worksheets[0]?.eachRow((row) => table.push(Array.from({ length: row.cellCount }, (_, i) => { const c = row.getCell(i + 1); return c.value instanceof Date ? c.value.toISOString().slice(0, 10) : c.text; })));
      } else throw new UserError("Only .csv and .xlsx files are accepted.");
    } catch (e) { throw e instanceof UserError ? e : new UserError("The file could not be read."); }
    const head = (table[0] ?? []).map((h) => h.toLowerCase().trim());
    const col = (name: string) => head.indexOf(name);
    const [d, desc, ref, amt, cr, dr] = ["date", "description", "reference", "amount", "credit", "debit"].map(col);
    if (d < 0 || (amt < 0 && (cr < 0 || dr < 0))) throw new UserError("The file needs Date and Amount columns, or Date, Credit and Debit.");
    const errors: string[] = [];
    const rows = table.slice(1).filter((r) => r.some((c) => c?.trim())).map((r, i) => {
      const text = (r[d] ?? "").trim(), m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
      const date = m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : text;
      const value = amt >= 0 ? parsePaise(r[amt] ?? "") : (parsePaise((r[cr] ?? "").trim() || "0") ?? NaN) - (parsePaise((r[dr] ?? "").trim() || "0") ?? NaN);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) errors.push(`Row ${i + 2}: the date is not valid.`);
      if (!value) errors.push(`Row ${i + 2}: the amount is not valid.`);
      return { date, description: r[desc] ?? "", reference: r[ref] ?? "", amount: value };
    });
    if (errors.length) throw new UserError(errors.slice(0, 8).join(" "));
    const n = await rpc<number>("bank_import_for", { p_bank: s(f, "bank", 40), p_label: s(f, "label", 80), p_hash: createHash("sha256").update(Buffer.from(bytes)).digest("hex"), p_rows: JSON.stringify(rows) });
    return `${n} statement lines imported. Nothing has been posted.`;
  });
}
export async function actBankLine(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const what = s(f, "decision", 10);
    if (what === "unmatch") await rpc("bank_unmatch", { p_match: Number(s(f, "match", 20)) });
    else if (what === "note") await rpc("bank_note", { p_line: s(f, "id", 40), p_note: s(f, "note", 300) });
    else await rpc("bank_match", { p_line: s(f, "id", 40), p_voucher: s(f, "voucher", 30), p_amount: amount(f, "amount") });
  });
}

export async function proposeRecordUpdate(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    await rpc("record_propose", { p_ref: s(f, "ref", 30), p_member: s(f, "memberId", 40), p_fields: JSON.stringify(f.getAll("field").map(String)) });
    return "Sent for approval. The record is unchanged until another officer applies it.";
  });
}
export async function decideRecordUpdate(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("record_decide", { p_id: s(f, "id", 40), p_approve: s(f, "decision", 10) === "approve", p_reason: s(f, "reason", 200) }); });
}
