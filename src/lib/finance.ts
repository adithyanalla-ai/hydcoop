import { formatINR } from "./money";

export const CLAIM_KINDS: [string, string][] = [["welfare", "Welfare"], ["scholarship", "Scholarship"], ["family", "Family assistance"], ["mbf", "Member Benefit Fund"], ["retirement", "Retirement settlement"]];
export const RULE_DOMAINS: [string, string][] = [["approval.levels", "Additional approval stages"], ["approval.payment", "Payment approval limit"], ["approval.loan_sanction", "Loan sanction limit"], ["approval.claim_sanction", "Claim sanction limit"], ["approval.sanctioner_releases", "Sanctioning officer may release payment"],
  ["loan.repayment", "Loan repayment method"], ["loan.interest", "Loan interest"], ["recovery.allocation", "Recovery allocation"], ["surety", "Sureties"], ["share", "Share capital"], ["thrift", "Thrift"], ["mbf", "Member Benefit Fund"], ["welfare", "Welfare"], ["retirement", "Retirement"]];
export const BOOK_REPORTS: [string, string][] = [["trial_balance", "Trial balance"], ["income_expenditure", "Income and expenditure"], ["cash_book", "Cash book"], ["bank_book", "Bank book"], ["ledger", "General ledger"],
  ["unbooked", "Transactions not yet in the books"], ["loan_register", "Loan register"], ["overdue", "Overdue principal"], ["surety_register", "Surety register"], ["claims", "Welfare and retirement claims"], ["payroll_recovery", "Salary recovery reconciliation"], ["reconciliation", "Bank reconciliation"]];
export interface Report { title: string; head: string[]; money: number[]; rows: (string | number | null)[][] }
export const reportCell = (r: Report, v: string | number | null, column: number) => v === null || v === "" ? "" : r.money.includes(column) ? formatINR(Number(v), { paise: true }) : String(v);
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const date = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
export const reportArgs = (q: { report?: string; from?: string; to?: string; account?: string }) => ({
  p_report: BOOK_REPORTS.some(([k]) => k === q.report) ? q.report! : "trial_balance", p_from: date(q.from), p_to: date(q.to), p_arg: (q.account ?? "").slice(0, 20),
});
