import { T } from "@/components/T";
import { requireAdmin } from "@/lib/session";
import { rpc, UserError } from "@/data/rpc";
import { PageHead, Table, Field, Select } from "@/components/ui";
import { BOOK_REPORTS, reportArgs, reportCell, type Report } from "@/lib/finance";
import { Term } from "@/components/Term";
import { getT } from "@/lib/i18n";
import type { TermId } from "@/lib/glossary";

const REPORT_TERMS: Record<string, TermId> = { trial_balance: "trialBalance", reconciliation: "bankReconciliation", cash_book: "cashBalance", bank_book: "bankBalance", income_expenditure: "surplus", overdue: "overdue", surety_register: "surety", ledger: "ledgerAccount", unbooked: "postingMapping", payroll_recovery: "deductions", loan_register: "outstandingLoan", claims: "claimsPaid" };

export default async function Page({ searchParams }: { searchParams: Promise<{ report?: string; from?: string; to?: string; account?: string; page?: string }> }) {
  await requireAdmin("financial.read", "finance.prepare", "finance.approve", "loans.process", "loans.approve");
  const { lang } = await getT();
  const q = await searchParams, args = reportArgs(q), page = Math.max(1, Number(q.page) || 1);
  let r: Report | null = null, error = "";
  try { r = await rpc<Report>("books_report", args); } catch (e) { error = e instanceof UserError ? e.message : "This report is not available to your role."; }
  const params = new URLSearchParams(Object.entries({ report: args.p_report, from: args.p_from ?? "", to: args.p_to ?? "", account: args.p_arg }).filter(([, v]) => v));
  return (
    <div className="space-y-5">
      <PageHead title="Books and registers" intro="Balances are as on the end date. Income, expenditure and ledgers cover the period between the two dates." />
      <form className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <Select label="Report" name="report" options={BOOK_REPORTS} defaultValue={args.p_report} />
        <Field label="From" name="from" type="date" defaultValue={args.p_from ?? ""} />
        <Field label="To" name="to" type="date" defaultValue={args.p_to ?? ""} />
        <Field label="Ledger account code" name="account" defaultValue={args.p_arg} hint="General ledger only" />
        <button className="btn"><T s="Show" /></button>
      </form>
      {error && <p role="alert" className="card">{error}</p>}
      {r && <>
        <div className="flex flex-wrap items-center gap-2"><h2 className="mr-auto font-bold">{r.title} {REPORT_TERMS[args.p_report] && <Term id={REPORT_TERMS[args.p_report]} lang={lang} />}</h2>
          {["pdf", "xlsx", "csv"].map((f) => <a key={f} className="btn-2 !px-4 text-sm uppercase" href={`/api/export/books?${params}&format=${f}`}>{f}</a>)}</div>
        <Table head={r.head} rows={r.rows.slice((page - 1) * 50, page * 50).map((x) => x.map((v, i) => reportCell(r!, v, i)))} empty="No records for this selection." />
        {r.rows.length > 50 && <p className="flex gap-3">{page > 1 && <a className="link" href={`?${params}&page=${page - 1}`}><T s="Previous" /></a>}<span><T s="Page" />{" "}{page} of {Math.ceil(r.rows.length / 50)}</span>{page * 50 < r.rows.length && <a className="link" href={`?${params}&page=${page + 1}`}><T s="Next" /></a>}</p>}
      </>}
    </div>
  );
}
