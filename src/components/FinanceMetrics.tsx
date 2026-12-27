import Link from "next/link";
import { rpc } from "@/data/rpc";
import { SectionHead } from "@/components/ui";
import { Term } from "@/components/Term";
import { getT } from "@/lib/i18n";
import type { TermId } from "@/lib/glossary";
import { formatINR } from "@/lib/money";
import type { Claim } from "@/data/types";
import type { Report } from "@/lib/finance";

/** Figures from the books, claims and reconciliation. A figure with no basis is shown as unavailable, never as zero. */
export async function FinanceMetrics({ perms }: { perms: string[] }) {
  const can = (...p: string[]) => p.some((x) => perms.includes(x));
  const books = can("financial.read", "finance.prepare", "finance.approve");
  const report = (name: string, from?: string) => rpc<Report>("books_report", { p_report: name, p_from: from ?? null, p_to: null, p_arg: "" }).catch(() => null);
  const now = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const yearStart = `${Number(now.slice(0, 4)) - (now.slice(5, 7) < "04" ? 1 : 0)}-04-01`;
  const [cash, bank, surplus, lines, claims, pending] = await Promise.all([
    books ? report("cash_book") : null, books ? report("bank_book") : null, books ? report("income_expenditure", yearStart) : null,
    books ? rpc<unknown[]>("bank_open").catch(() => null) : null,
    can("claims.process", "claims.approve", "finance.prepare", "finance.approve") ? rpc<Claim[]>("claim_list").catch(() => null) : null,
    books ? rpc<{ count: number }>("voucher_list", { p_status: "Pending approval", p_offset: 0 }).catch(() => null) : null,
  ]);
  const balance = (r: Report | null) => (r?.rows.length ? formatINR(Number(r.rows.at(-1)![6])) : null);
  const paid = (retirement: boolean) => claims && formatINR(claims.filter((c) => (c.kind === "retirement") === retirement && c.status === "Paid" && c.payment && c.payment.paidOn >= yearStart).reduce((a, c) => a + (c.sanctioned ?? 0), 0));
  const tiles: [string, string | null, string, string][] = [
    ...(books ? [["Cash balance", balance(cash), "/admin/books?report=cash_book", "As on today"], ["Bank balance (books)", balance(bank), "/admin/books?report=bank_book", "As on today"],
      ["Surplus or (deficit)", surplus?.rows.length ? formatINR(Number(surplus.rows.at(-1)![3])) : null, `/admin/books?report=income_expenditure&from=${yearStart}`, "This financial year"],
      ["Unreconciled statement lines", lines ? String(lines.length) : null, "/admin/reconciliation", "Now"], ["Transactions awaiting approval", pending ? String(pending.count) : null, "/admin/posting?status=Pending+approval", "Now"]] as [string, string | null, string, string][] : []),
    ...(claims ? [["Welfare paid", paid(false), "/admin/claims?status=Paid", "This financial year"], ["Retirement settlements paid", paid(true), "/admin/claims?status=Paid&kind=retirement", "This financial year"],
      ["Claims awaiting action", String(claims.filter((c) => ["Submitted", "Verified", "Approved"].includes(c.status)).length), "/admin/claims", "Now"]] as [string, string | null, string, string][] : []),
  ];
  if (!tiles.length) return null;
  const { t, lang } = await getT();
  const terms: Record<string, TermId> = { "Cash balance": "cashBalance", "Bank balance (books)": "bankBalance", "Surplus or (deficit)": "surplus", "Unreconciled statement lines": "unreconciled",
    "Transactions awaiting approval": "awaitingApproval", "Welfare paid": "claimsPaid", "Retirement settlements paid": "retirementSettlement", "Claims awaiting action": "awaitingApproval" };
  return (
    <section data-testid="finance-metrics"><SectionHead title="Books, claims and reconciliation" />
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{tiles.map(([label, value, href, when]) => <li key={label} className="card art-card relative !p-4">
        <span className="block text-sm text-muted">{t(label)} <Term id={terms[label]} lang={lang} /></span>
        <Link href={href} aria-label={`${t(label)}: ${value ?? t("Not available")}`} className="money block text-2xl font-bold text-navy after:absolute after:inset-0 after:rounded-xl">{value ?? <span className="text-base font-semibold text-muted">{t("Not available")}</span>}</Link>
        <span className="block text-xs text-muted">{t(when)}</span></li>)}</ul>
    </section>
  );
}
