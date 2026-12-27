"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import ExcelJS from "exceljs";
import Papa from "papaparse";
import { rpc, UserError } from "@/data/rpc";
import { toLines } from "@/lib/posting";
import { flushSoon } from "@/lib/mail";
import { run, s } from "./run";
import type { FormState } from "@/components/client";

// Permissions, validation, maker-checker and atomic posting are all enforced inside the database functions.

interface Result { errors: string[]; total?: number; lines?: number; id?: string }

export async function prepareVoucher(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const file = f.get("file");
    let table: string[][] = [];
    if (file instanceof File && file.size) {
      if (file.size > 2 * 1024 * 1024) throw new UserError("The file is larger than 2 MB.");
      try {
        if (/\.csv$/i.test(file.name)) table = Papa.parse<string[]>((await file.text()).replace(/^\uFEFF/, ""), { skipEmptyLines: true }).data;
        else if (/\.xlsx$/i.test(file.name)) {
          const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await file.arrayBuffer());
          wb.worksheets[0]?.eachRow((row) => { table.push(Array.from({ length: row.cellCount }, (_, i) => row.getCell(i + 1).text)); });
        } else throw new UserError("Only .csv and .xlsx files are accepted.");
      } catch (e) { throw e instanceof UserError ? e : new UserError("The file could not be read."); }
    } else table = Papa.parse<string[]>(s(f, "rows", 20000).trim(), { skipEmptyLines: true }).data;
    if (table.length < 2) throw new UserError("Give a header row and at least one data row, by file or by typing.");
    const { lines, errors } = toLines(table);
    const show = (list: string[]) => new UserError(list.slice(0, 8).join(" ") + (list.length > 8 ? ` (${list.length - 8} more)` : ""));
    if (errors.length) throw show(errors);
    const doc = { kind: s(f, "kind", 20), date: s(f, "date", 10), month: s(f, "month", 7), sourceRef: s(f, "sourceRef", 60), narration: s(f, "narration", 200), key: s(f, "key", 80), lines };
    const check = s(f, "mode", 10) !== "submit";
    const r = await rpc<Result>("voucher_prepare", { p_doc: doc, p_dry_run: check });
    if (r.errors.length) throw show(r.errors);
    if (check) return `Checked: ${r.lines} lines, total ₹${((r.total ?? 0) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}. No errors. Nothing has been saved.`;
    redirect(`/admin/posting/${r.id}`);
  });
}

export async function decideVoucher(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const approve = s(f, "decision", 10) === "approve";
    const done = await rpc<string>("voucher_decide", { p_id: s(f, "id", 40), p_approve: approve, p_reason: s(f, "reason", 200) });
    flushSoon();
    revalidatePath("/", "layout");
    if (done === "Awaiting further approval") return "Your approval is recorded. Another officer must give the next one.";
    return approve ? "Posted. Member records are updated." : "Rejected. Nothing was posted.";
  });
}

export async function decideStage(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const fn = s(f, "type", 10) === "journal" ? "journal_decide" : "voucher_decide";
    const done = await rpc<string>(fn, { p_id: s(f, "id", 40), p_approve: s(f, "decision", 10) === "approve", p_reason: s(f, "reason", 200) });
    return `${done}.`;
  });
}

export async function reverseVoucher(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const ref = await rpc<string>("voucher_reverse", { p_id: s(f, "id", 40), p_reason: s(f, "reason", 200), p_key: s(f, "key", 80) });
    revalidatePath("/admin/posting");
    return `Reversal ${ref} is waiting for approval.`;
  });
}

export async function setPeriod(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const lock = s(f, "lock", 6) === "lock";
    await rpc("period_set", { p_month: `${s(f, "month", 7)}-01`, p_lock: lock, p_reason: s(f, "reason", 200) });
    revalidatePath("/admin/posting");
    return lock ? "Month locked." : "Month reopened.";
  });
}

export async function prepareDisbursement(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const id = await rpc<string>("disbursement_prepare", { p_application: s(f, "application", 40), p_paid_on: s(f, "paidOn", 10) || null, p_mode: s(f, "mode", 20), p_reference: s(f, "reference", 60), p_key: s(f, "key", 80) });
    redirect(`/admin/posting/${id}`);
  });
}
