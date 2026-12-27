import type { Line } from "./fields";
import { COMPONENTS } from "../posting";

/**
 * Reads transaction rows from a recognised table. Nothing is guessed: the column order comes from the
 * table's own heading, and a row whose amounts do not match the heading is returned with a warning and
 * no amounts, for a person to type from the scan.
 */
export interface TableRow { id: string; idKind: "society" | "employee"; loanRef: string; amounts: Record<string, string>; total: string; confidence: number | null; page: number; warning: string | null }

const HEADINGS: [string, RegExp][] = [
  ["share", /share(\s*capital)?/i], ["voluntary", /voluntary(\s*thrift)?/i], ["thrift", /(regular\s*)?thrift/i], ["mbf", /mbf|member\s*benefit(\s*fund)?/i],
  ["loan_principal", /(loan\s*)?principal/i], ["loan_interest", /(loan\s*)?interest/i], ["total", /(row\s*)?total/i],
];
const AMOUNT = /^(₹|rs\.?)?\d{1,3}(,?\d{2,3})*(\.\d{1,2})?$/i;
const LOAN = /^[A-Z]{1,6}-[A-Z0-9-]*LN[A-Z0-9-]*$|^LN-[A-Z0-9-]+$/i;

/** Providers return a table cell by cell; cells on the same printed line are joined left to right. */
export function visualRows(lines: Line[]): Line[] {
  const boxed = lines.filter((l) => l.box).sort((a, b) => a.page - b.page || a.box![1] - b.box![1]);
  const groups: Line[][] = [];
  for (const l of boxed) {
    const g = groups.at(-1), first = g?.[0];
    const mid = l.box![1] + l.box![3] / 2;
    if (g && first!.page === l.page && mid >= first!.box![1] && mid <= first!.box![1] + first!.box![3]) g.push(l);
    else groups.push([l]);
  }
  const joined = groups.map((g) => {
    g.sort((a, b) => a.box![0] - b.box![0]);
    const conf = g.map((x) => x.confidence).filter((c): c is number => c !== null);
    return { text: g.map((x) => x.text).join(" "), confidence: conf.length ? Math.min(...conf) : null, page: g[0].page } as Line;
  });
  return [...joined, ...lines.filter((l) => !l.box)];
}

/** The amount columns named in a heading line, in the order printed. */
export function headingColumns(text: string): string[] {
  const found: { key: string; at: number }[] = [];
  let rest = text;
  for (const [key, re] of HEADINGS) {
    const m = rest.match(re);
    if (!m) continue;
    found.push({ key, at: m.index! });
    rest = rest.slice(0, m.index) + " ".repeat(m[0].length) + rest.slice(m.index! + m[0].length);
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.key);
}

export function readTable(lines: Line[]): TableRow[] {
  const rows: TableRow[] = [];
  let columns: string[] = [], idKind: TableRow["idKind"] = "society";
  for (const line of visualRows(lines)) {
    const cols = headingColumns(line.text);
    if (cols.filter((c) => c !== "total").length && /(employee|member(ship)?\s*(no|number|code)|society\s*(no|number)|emp\.?\s*code)/i.test(line.text)) {
      columns = cols;
      idKind = /employee|emp\.?\s*code/i.test(line.text) ? "employee" : "society";
      continue;
    }
    if (!columns.length) continue;
    const words = line.text.replace(/[|]/g, " ").trim().split(/\s+/).filter((w) => !/^(₹|rs\.?)$/i.test(w));
    if (words.length < 2 || /^(grand\s*)?total\b/i.test(line.text.trim())) continue;
    // Serial numbers come before the identifier; an identifier has a letter or a hyphen, or is a long code.
    const at = words.findIndex((w) => /\d/.test(w) && (/[A-Za-z-]/.test(w) || /^\d{5,}$/.test(w)) && !LOAN.test(w));
    if (at < 0) continue;
    const loanRef = words.find((w) => LOAN.test(w)) ?? "";
    const tail: string[] = [];
    for (let i = words.length - 1; i > at; i--) {
      if (/^[-–—]$/.test(words[i])) tail.unshift("");
      else if (AMOUNT.test(words[i])) tail.unshift(words[i].replace(/^(₹|rs\.?)/i, "").replaceAll(",", ""));
      else break;
    }
    const fits = tail.length === columns.length;
    const amounts: Record<string, string> = fits ? Object.fromEntries(columns.map((c, i): [string, string] => [c, tail[i]]).filter(([c, v]) => c !== "total" && v !== "")) : {};
    const total = fits && columns.includes("total") ? tail[columns.indexOf("total")] : "";
    const sum = Object.values(amounts).reduce<number>((a, v) => a + Math.round(Number(v) * 100), 0);
    const warning = !fits ? `Found ${tail.length} amounts for ${columns.length} columns. Type this row from the scan.`
      : total && Math.round(Number(total) * 100) !== sum ? "The amounts do not add up to the row total."
      : line.confidence !== null && line.confidence < 70 ? "Low confidence: check against the scan." : null;
    rows.push({ id: words[at].toUpperCase(), idKind, loanRef: loanRef.toUpperCase(), amounts, total, confidence: line.confidence, page: line.page, warning });
    if (rows.length >= 2000) break;
  }
  return rows;
}

/** The same header and rows that a recovery file has, so one set of checks serves both. */
export function toCsvText(rows: TableRow[]): string {
  const head = ["Employee Code", "Membership Number", "Loan Reference", ...COMPONENTS.map(([, l]) => l), "Row Total"];
  return [head, ...rows.map((r) => [r.idKind === "employee" ? r.id : "", r.idKind === "society" ? r.id : "", r.loanRef, ...COMPONENTS.map(([k]) => r.amounts[k] ?? ""), r.total])].map((r) => r.join(",")).join("\n");
}
