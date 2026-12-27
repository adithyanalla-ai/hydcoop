import { parsePaise } from "./money";

/** One row per member; one column per component. Blank cells mean nothing to post for that component. */
export const COMPONENTS = [
  ["share", "Share Capital"], ["thrift", "Regular Thrift"], ["voluntary", "Voluntary Thrift"], ["mbf", "Member Benefit Fund"],
  ["loan_principal", "Loan Principal"], ["loan_interest", "Loan Interest"],
] as const;
export const KINDS = [
  ["salary_recovery", "Monthly salary recovery"], ["contribution", "Contribution or deposit"], ["loan_repayment", "Loan repayment"],
  ["withdrawal", "Withdrawal"], ["adjustment", "Adjustment"],
] as const;
export const TEMPLATE_HEADERS = ["Employee Code", "Membership Number", "Loan Reference", ...COMPONENTS.map(([, l]) => l), "Row Total"];
export interface Line { employeeCode: string; societyNo: string; loanRef: string; component: string; amount: number }

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** Turns a header row and data rows into voucher lines. Amounts are read as text into paise. */
export function toLines(table: string[][]): { lines: Line[]; errors: string[] } {
  const errors: string[] = [], lines: Line[] = [];
  const head = (table[0] ?? []).map(norm);
  const at = (name: string) => head.indexOf(norm(name));
  const code = at("Employee Code"), society = at("Membership Number"), loan = at("Loan Reference"), totalAt = at("Row Total");
  const columns = COMPONENTS.map(([key, label]) => [key, at(label)] as const).filter(([, i]) => i >= 0);
  if (code < 0 && society < 0) errors.push("The file needs an Employee Code or Membership Number column.");
  if (!columns.length) errors.push("The file needs at least one amount column, for example Share Capital.");
  if (errors.length) return { lines, errors };
  table.slice(1).forEach((row, n) => {
    const cell = (i: number) => (i < 0 ? "" : (row[i] ?? "").trim());
    if (row.every((c) => !c.trim())) return;
    let sum = 0, bad = false;
    for (const [component, i] of columns) {
      const text = cell(i);
      if (!text) continue;
      const amount = parsePaise(text);
      if (amount === null) { errors.push(`Row ${n + 2}: "${text.slice(0, 20)}" is not an amount.`); bad = true; continue; }
      if (amount === 0) continue;
      sum += amount;
      lines.push({ employeeCode: cell(code), societyNo: cell(society), loanRef: component.startsWith("loan_") ? cell(loan) : "", component, amount });
    }
    if (!bad && cell(totalAt) && parsePaise(cell(totalAt)) !== sum) errors.push(`Row ${n + 2}: the Row Total does not equal the amounts in the row.`);
  });
  return { lines, errors };
}
