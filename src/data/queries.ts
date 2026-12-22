import "server-only";
import { db } from "./store";
import type { Member, Account, Loan, Demand } from "./types";
import { computeEmi } from "@/lib/emi";
import { sum } from "@/lib/money";

export const balance = (a: Account) => a.opening + sum(a.txns.map((t) => (t.kind === "withdrawal" ? -t.amount : t.amount)));
export const acct = (m: Member, k: Account["key"]) => balance(m.accounts.find((a) => a.key === k)!);
export const ACCOUNT_LABEL = { share: "Share capital", thrift: "Regular thrift", voluntary: "Voluntary thrift", mbf: "MBF contributions" } as const;

export function loanView(l: Loan) {
  const r = computeEmi(l.amount, l.rateBps, l.months);
  const done = r.schedule.slice(0, l.paid);
  const principalPaid = sum(done.map((s) => s.principal));
  const end = new Date(l.disbursed); end.setUTCMonth(end.getUTCMonth() + l.months);
  return { ...l, emi: r.emi, schedule: r.schedule, principalPaid, interestPaid: sum(done.map((s) => s.interest)),
    outstanding: l.closed ? 0 : l.amount - principalPaid, remaining: l.closed ? 0 : l.months - l.paid,
    progress: Math.round((l.paid / l.months) * 100), closure: end.toISOString().slice(0, 10),
    repayments: done.map((s) => { const d = new Date(l.disbursed); d.setUTCDate(5); d.setUTCMonth(d.getUTCMonth() + s.n); return { ...s, month: d.toISOString().slice(0, 7) }; }) };
}
export const loansOf = (memberId: string) => db().loans.filter((l) => l.memberId === memberId).map(loanView);

export const demandTotal = (d: Demand) => sum(Object.values(d.lines));
export const demandPending = (d: Demand) => Math.max(0, demandTotal(d) - d.recovered - d.adjustments);
export const demandsOf = (memberId: string) => db().demands.filter((d) => d.memberId === memberId).sort((a, b) => b.month.localeCompare(a.month));

/** Surety view exposes only what the guarantor is entitled to see about the borrower's loan. */
export function suretiesOf(memberId: string) {
  return db().loans.filter((l) => l.sureties.includes(memberId)).map((l) => {
    const borrower = db().members.find((m) => m.id === l.memberId)!;
    return { ref: l.ref, borrower: borrower.name, borrowerNo: borrower.societyNo, scheme: l.scheme, start: l.disbursed, status: l.closed ? "Released" : "Active" };
  });
}

export const memberById = (id: string) => db().members.find((m) => m.id === id);
export const requestsOf = (memberId: string) => db().requests.filter((r) => r.memberId === memberId);
export const applicationsOf = (memberId: string) => db().applications.filter((a) => a.memberId === memberId);
