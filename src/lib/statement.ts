import "server-only";
import type { Bundle, Member, Surety } from "@/data/types";
import { ACCOUNT_LABEL, demandTotal, demandPending, loanView, balance } from "@/data/queries";
import { formatINR, type Paise } from "./money";
import { fmtDate, fmtMonth } from "./rules";

const m2 = (p: Paise) => formatINR(p, { paise: true });
export interface Statement { title: string; head: string[]; rows: string[][] }
export function accountRows(member: Member, key: string, from = "", to = "", q = "") {
  const a = member.accounts.find((x) => x.key === key);
  if (!a) return null;
  let bal = a.opening;
  const all = [...a.txns].sort((x, y) => x.date.localeCompare(y.date)).map((t) => ({ ...t, balance: (bal += t.kind === "withdrawal" ? -t.amount : t.amount) }));
  const rows = all.filter((t) => (!from || t.date >= from) && (!to || t.date <= to) && `${t.label} ${t.kind} ${t.date}`.toLowerCase().includes(q.toLowerCase()));
  const total = (k: string) => a.txns.filter((t) => t.kind === k).reduce((s, t) => s + t.amount, 0);
  return { account: a, rows, current: bal, contributions: total("contribution"), withdrawals: total("withdrawal"), adjustments: total("adjustment") };
}
/** `data` holds only the signed-in member's records, so a foreign loan id cannot match. */
export function buildStatement(data: Bundle, type: string, q: { from?: string; to?: string; q?: string; loan?: string }, sureties: Surety[] = []): Statement | null {
  if (type === "summary") return { title: "Member account summary", head: ["Account", "Balance", "Last entry"],
    rows: [...data.member!.accounts.map((a) => [ACCOUNT_LABEL[a.key], m2(balance(a)), a.updated ? fmtDate(a.updated) : "-"]),
      ...data.loans.filter((l) => !l.closed).map((l) => [`Loan ${l.ref} outstanding`, m2(l.outstanding), "-"])] };
  if (type === "sureties") return { title: "Surety summary", head: ["Loan", "Borrower", "Society no", "Since", "Status"],
    rows: sureties.map((s) => [s.ref, s.borrower, s.borrowerNo, fmtDate(s.start), s.status]) };
  if (type in ACCOUNT_LABEL) {
    const r = accountRows(data.member!, type, q.from, q.to, q.q);
    if (!r) return null;
    return { title: `${ACCOUNT_LABEL[type as keyof typeof ACCOUNT_LABEL]} statement`, head: ["Date", "Particulars", "Type", "Amount", "Balance"],
      rows: [["", "Opening balance", "", "", m2(r.account.opening)], ...r.rows.map((t) => [fmtDate(t.date), t.label, t.kind, m2(t.amount), m2(t.balance)])] };
  }
  if (type === "deductions") return { title: "Monthly deduction statement", head: ["Month", "Demand", "Recovered", "Pending", "Adjustments"],
    rows: data.demands.map((d) => [fmtMonth(d.month), m2(demandTotal(d)), m2(d.recovered), m2(demandPending(d)), m2(d.adjustments)]) };
  if (type === "loan") {
    const l = data.loans.map(loanView).find((x) => x.id === q.loan);
    if (!l) return null;
    return { title: `Loan statement ${l.ref}`, head: ["Month", "Instalment", "Principal", "Interest", "Balance"],
      rows: l.repayments.filter((r) => !q.q || fmtMonth(r.month).toLowerCase().includes(q.q.toLowerCase())).map((r) => [fmtMonth(r.month), String(r.n), m2(r.principal), m2(r.interest), m2(r.balance)]) };
  }
  return null;
}
