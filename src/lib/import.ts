import { parsePaise, type Paise } from "./money";

/** Header aliases for approved Smart CBS exports. Adjust once a real export sample is supplied. */
export const FIELD_MAP = {
  societyNo: ["society no", "society number", "membership no", "gl id"],
  name: ["member name", "name"],
  shareBalance: ["share balance", "share capital"],
  thriftBalance: ["thrift balance", "regular thrift"],
  loanPrincipal: ["loan outstanding", "loan principal", "outstanding principal"],
} as const;
export type Field = keyof typeof FIELD_MAP;
export const MONEY_FIELDS = ["shareBalance", "thriftBalance", "loanPrincipal"] as const;

export interface ImportRow {
  line: number; societyNo: string; name: string;
  values: Partial<Record<(typeof MONEY_FIELDS)[number], Paise>>;
  errors: string[]; mismatches: string[]; duplicate: boolean;
}
export interface Known { societyNo: string; name: string; shareBalance: Paise; thriftBalance: Paise; loanPrincipal: Paise }

export function mapHeaders(headers: string[]): Partial<Record<Field, number>> {
  const norm = headers.map((h) => h.trim().toLowerCase().replace(/[_.]+/g, " ").replace(/\s+/g, " "));
  const out: Partial<Record<Field, number>> = {};
  for (const [field, aliases] of Object.entries(FIELD_MAP)) {
    const i = norm.findIndex((h) => (aliases as readonly string[]).includes(h));
    if (i >= 0) out[field as Field] = i;
  }
  return out;
}

/** Validates and reconciles rows. It never changes balances: differences are only reported. */
export function stageImport(table: string[][], known: Known[]): { rows: ImportRow[]; missing: Field[] } {
  const [headers = [], ...body] = table;
  const map = mapHeaders(headers);
  const missing = (["societyNo", "name"] as Field[]).filter((f) => map[f] === undefined);
  if (missing.length) return { rows: [], missing };
  const seen = new Set<string>();
  const rows = body.filter((r) => r.some((c) => c.trim())).map((r, idx) => {
    const row: ImportRow = { line: idx + 2, societyNo: (r[map.societyNo!] ?? "").trim(), name: (r[map.name!] ?? "").trim(), values: {}, errors: [], mismatches: [], duplicate: false };
    if (!row.societyNo) row.errors.push("Society number is missing");
    if (!row.name) row.errors.push("Name is missing");
    if (row.societyNo) { row.duplicate = seen.has(row.societyNo); seen.add(row.societyNo); }
    if (row.duplicate) row.errors.push("Duplicate society number in this file");
    const match = known.find((k) => k.societyNo === row.societyNo);
    if (row.societyNo && !match) row.errors.push("No matching member account");
    for (const f of MONEY_FIELDS) {
      const col = map[f];
      if (col === undefined || !(r[col] ?? "").trim()) continue;
      const v = parsePaise(r[col]);
      if (v === null || v < 0) row.errors.push(`Invalid amount for ${f}`);
      else { row.values[f] = v; if (match && match[f] !== v) row.mismatches.push(f); }
    }
    if (match && row.name && match.name.toLowerCase() !== row.name.toLowerCase()) row.mismatches.push("name");
    return row;
  });
  return { rows, missing };
}

export const csvSafe = (v: string | number) => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (rows: (string | number)[][]) => rows.map((r) => r.map(csvSafe).join(",")).join("\r\n");
