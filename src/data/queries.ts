/** Pure calculations over records already fetched. */
import type { Member, Account, Loan, Demand, AccountKey } from "./types";
import { computeEmi } from "@/lib/emi";
import { sum } from "@/lib/money";

export const balance = (a: Account) => a.opening + sum(a.txns.map((t) => (t.kind === "withdrawal" ? -t.amount : t.amount)));
/** null means no record is available, which is not the same as a zero balance. */
export const acct = (m: Member, k: AccountKey) => { const a = m.accounts.find((x) => x.key === k); return a ? balance(a) : null; };
export const ACCOUNT_LABEL = { share: "Share capital", thrift: "Regular thrift", voluntary: "Voluntary thrift", mbf: "MBF contributions" } as const;

/** Outstanding principal, instalments paid and recoveries are the recorded figures; only the end date is derived. */
export function loanView(l: Loan) {
  const emi = l.emi ?? computeEmi(l.amount, l.rateBps, l.months).emi;
  const end = new Date(l.disbursed); end.setUTCMonth(end.getUTCMonth() + l.months);
  // Instalment number and running balance are worked backwards from the recorded outstanding principal.
  let balance = l.outstanding;
  const raw = l.repayments ?? [];
  const repayments = [...raw].reverse().map((r, i) => { const row = { ...r, n: l.paid - i, balance }; balance += r.principal; return row; }).reverse();
  return { ...l, emi, repayments, principalPaid: l.amount - l.outstanding, interestPaid: repayments.length ? sum(repayments.map((r) => r.interest)) : null,
    outstanding: l.outstanding, remaining: l.closed ? 0 : Math.max(0, l.months - l.paid), progress: l.closed ? 100 : Math.round((l.paid / l.months) * 100), closure: end.toISOString().slice(0, 10) };
}
export const demandTotal = (d: Demand) => sum(Object.values(d.lines));
export const demandPending = (d: Demand) => Math.max(0, demandTotal(d) - d.recovered - d.adjustments);
