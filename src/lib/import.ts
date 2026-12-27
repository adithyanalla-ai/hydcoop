import { parsePaise } from "./money";

type Kind = "text" | "society" | "money" | "date" | "month" | "int" | "mobile";
export interface Column { key: string; label: string; kind: Kind; required?: boolean; sample: string; aliases?: string[] }
const society: Column = { key: "societyNo", label: "Society Number", kind: "society", required: true, sample: "DEMO-0001", aliases: ["society no", "membership no"] };
const money = (key: string, label: string, required = false, sample = "0"): Column => ({ key, label, kind: "money", required, sample });
const col = (key: string, label: string, kind: Kind, sample: string, required = true, aliases?: string[]): Column => ({ key, label, kind, sample, required, aliases });

/** One definition per import type drives the template, column mapping and validation. Confirm against real Smart CBS exports. */
export const IMPORT_KINDS = {
  members: { label: "Member master data", columns: [society, col("name", "Member Name", "text", "Sample Member", true, ["name"]), col("dob", "Date of Birth", "date", "1990-01-31"), col("mobile", "Mobile Number", "mobile", "9000000099"),
    { ...col("employeeId", "Employee Code", "text", "EMP-1", false), aliases: ["Employee ID"] }, col("generalNo", "General Number", "text", "GN-1", false), col("rank", "Rank", "text", "Police Constable", false), col("unit", "Unit", "text", "Central Zone", false), col("admissionDate", "Admission Date", "date", "2015-04-01", false)] },
  service: { label: "Member service information", columns: [society, col("employeeId", "Employee Code", "text", "EMP-1", false), col("generalNo", "General Number", "text", "GN-1", false), col("rank", "Rank", "text", "Head Constable", false),
    col("unit", "Unit", "text", "Central Zone", false), col("posting", "Posting", "text", "Sample Station", false), col("joinedService", "Police Joining Date", "date", "2012-06-01", false), col("retirementDate", "Retirement Date", "date", "2047-05-31", false), col("serviceStatus", "Service Status", "text", "Serving", false)] },
  nominees: { label: "Nominee details", columns: [society, col("name", "Nominee Name", "text", "Sample Nominee"), col("relation", "Relationship", "text", "Spouse"), col("dob", "Date of Birth", "date", "1992-05-10"), col("share", "Share Percent", "int", "100"), col("guardian", "Guardian", "text", "", false)] },
  share: { label: "Share balances", columns: [society, money("balance", "Share Balance", true, "20000.00")] },
  thrift: { label: "Thrift balances", columns: [society, money("balance", "Thrift Balance", true, "60000.00")] },
  voluntary: { label: "Voluntary thrift balances", columns: [society, money("balance", "Voluntary Thrift Balance", true, "5000.00")] },
  mbf: { label: "MBF balances", columns: [society, money("balance", "MBF Balance", true, "8000.00")] },
  loans: { label: "Loan accounts", columns: [society, col("loanRef", "Loan Reference", "text", "LN-0001"), col("scheme", "Loan Scheme", "text", "Sample Long-Term Loan"), col("sanctionedOn", "Sanction Date", "date", "2025-01-15"),
    money("amount", "Sanctioned Amount", true, "100000"), money("outstanding", "Loan Outstanding", true, "80000"), col("rateBps", "Rate Basis Points", "int", "1000"), col("months", "Tenure Months", "int", "60"), col("paid", "Instalments Paid", "int", "12"), money("emi", "EMI", false, "2125")] },
  repayments: { label: "Loan repayments", columns: [society, col("loanRef", "Loan Reference", "text", "LN-0001"), col("date", "Repayment Date", "date", "2026-11-28"), money("principal", "Principal Paid", true, "1500"), money("interest", "Interest Paid", true, "625"), col("reference", "Repayment Reference", "text", "RPY-0001")] },
  demands: { label: "Monthly demands", columns: [society, col("month", "Month", "month", "2026-12"), money("share", "Share"), money("thrift", "Thrift"), money("voluntary", "Voluntary"), money("mbf", "MBF"), money("principal", "Loan Principal"), money("interest", "Loan Interest"), money("other", "Other")] },
  recoveries: { label: "Recovery records", columns: [society, col("month", "Month", "month", "2026-11"), col("date", "Recovery Date", "date", "2026-11-28"), money("amount", "Amount Recovered", true, "5000"), col("reference", "Recovery Reference", "text", "RCV-0001")] },
  sureties: { label: "Surety information", columns: [society, col("loanRef", "Loan Reference", "text", "LN-0001"), col("startDate", "Start Date", "date", "2025-01-15")] },
  accounts: { label: "Chart of accounts", columns: [col("code", "Account Code", "text", "TEST-1001"), col("name", "Account Name", "text", "Sample Cash"), col("type", "Account Type", "text", "asset"), col("money", "Cash Or Bank", "text", "cash", false), col("test", "Test Account", "text", "yes", false)] },
  claims: { label: "Welfare and retirement applications", columns: [society, col("type", "Claim Type", "text", "welfare"), col("details", "Details", "text", "Sample request"), money("amount", "Amount Requested", false, "2500")] },
  payments: { label: "Welfare disbursements and retirement settlements", columns: [society, col("claimRef", "Claim Reference", "text", "CLM-000001"), col("date", "Payment Date", "date", "2026-11-28"), money("amount", "Amount Paid", true, "2500"), col("reference", "Payment Reference", "text", "PAY-0001"), col("mode", "Payment Mode", "text", "Bank transfer", false)] },
  history: { label: "Historical account transactions", columns: [society, col("account", "Account", "text", "thrift"), col("date", "Transaction Date", "date", "2025-04-30"), money("amount", "Amount", true, "1000"), col("reference", "Transaction Reference", "text", "OLD-0001")] },
  schedules: { label: "Repayment schedules", columns: [society, col("loanRef", "Loan Reference", "text", "LN-0001"), col("instalment", "Instalment Number", "int", "1"), col("date", "Due Date", "date", "2026-12-28"), money("principal", "Principal Due", true, "1500"), money("interest", "Interest Due", true, "625")] },
  openings: { label: "Accounting opening balances", columns: [col("code", "Account Code", "text", "TEST-1001"), money("debit", "Debit"), money("credit", "Credit")] },
  documents: { label: "Member photographs and document references", columns: [society, col("fileName", "File Name", "text", "DEMO-0001-photo.jpg"), col("documentType", "Document Type", "text", "Photograph")] },
} satisfies Record<string, { label: string; columns: Column[] }>;
export type ImportKind = keyof typeof IMPORT_KINDS;

const norm = (h: string) => h.trim().toLowerCase().replace(/[_.]+/g, " ").replace(/\s+/g, " ");
/** What each category does with a row. Shown to the officer and written into the Excel template. */
export const IMPORT_RULES: Record<ImportKind, string> = {
  members: "Inserts new members. A society number that already exists is rejected, never overwritten.",
  service: "Updates existing members. Only filled cells change; the previous value is kept in the audit history.",
  nominees: "Inserts a first nomination. All rows for a member must total 100%. A member who already has one is rejected.",
  share: "Sets the balance to the source figure by posting an adjustment entry for any difference.",
  thrift: "Sets the balance to the source figure by posting an adjustment entry for any difference.",
  voluntary: "Sets the balance to the source figure by posting an adjustment entry for any difference.",
  mbf: "Sets the balance to the source figure by posting an adjustment entry for any difference.",
  loans: "Inserts a new loan reference, or updates outstanding principal and instalments paid for an existing one.",
  repayments: "Inserts repayment history. A reference already imported is rejected. Outstanding balances are not changed.",
  demands: "Inserts a month's demand. A demand that already exists for the month is rejected.",
  recoveries: "Each row that equals that month's demand exactly becomes a salary recovery voucher awaiting a second officer. Balances change only when the voucher is posted. Other rows are rejected with the reason.",
  sureties: "Links a surety to a loan. An existing link is left as it is.",
  accounts: "Adds new ledger accounts. An existing code is rejected, never overwritten. Test unless the Test Account column says no.",
  claims: "Records applications as Submitted. Each is then verified, approved and paid in the usual way.",
  payments: "Each row becomes a payment voucher for an approved claim, awaiting a second officer. The amount must equal the sanctioned amount. Payment Mode is Bank transfer, Cheque or Cash.",
  history: "Loads earlier transactions as read-only history. Current balances are not changed. A second officer executes it.",
  schedules: "Loads the Society's repayment schedule for a loan. Every row must be valid, instalments must run in order and principal must total the sanctioned amount.",
  openings: "The whole file becomes one opening journal awaiting a second officer. Every row must be valid and debits must equal credits.",
  documents: "Records which files each member should have. Attach each file afterwards on this page. A second officer executes it.",
};
/** Suggests a column for each field; the officer confirms or changes it. */
export function suggestMapping(kind: ImportKind, headers: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of IMPORT_KINDS[kind].columns as Column[]) {
    const names = [c.label, c.key, ...(c.aliases ?? [])].map(norm);
    const i = headers.findIndex((h) => names.includes(norm(h)));
    if (i >= 0) out[c.key] = i;
  }
  return out;
}
const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
/** Format checks only. Membership, duplicate and consistency checks happen in the database. */
export function mapRows(kind: ImportKind, mapping: Record<string, number>, rows: string[][]) {
  const columns = IMPORT_KINDS[kind].columns as Column[];
  const missing = columns.filter((c) => c.required && !(mapping[c.key] >= 0)).map((c) => c.label);
  const records = rows.map((r, idx) => {
    const data: Record<string, string> = {}, errors: string[] = [];
    for (const c of columns) {
      const raw = (mapping[c.key] >= 0 ? (r[mapping[c.key]] ?? "") : "").trim().slice(0, 200);
      if (!raw) { if (c.required) errors.push(`${c.label} is missing`); continue; }
      let v: string | null = raw;
      if (c.kind === "money") { const p = parsePaise(raw); v = p === null || p < 0 ? null : String(p); }
      else if (c.kind === "date") v = validDate(raw) ? raw : null;
      else if (c.kind === "month") v = /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? raw : null;
      else if (c.kind === "int") v = /^\d{1,6}$/.test(raw) ? raw : null;
      else if (c.kind === "mobile") v = /^\d{10}$/.test(raw) ? raw : null;
      else if (c.kind === "society") v = raw.toUpperCase();
      if (v === null) errors.push(`${c.label} is not valid`); else data[c.key] = v;
    }
    return { line: idx + 2, data, errors };
  });
  return { missing, records };
}
/** Stops a spreadsheet treating stored text as a formula. */
export const csvSafeCell = (v: string | number) => (typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? "'" + v : v);
export const csvSafe = (v: string | number) => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (rows: (string | number)[][]) => rows.map((r) => r.map(csvSafe).join(",")).join("\r\n");
