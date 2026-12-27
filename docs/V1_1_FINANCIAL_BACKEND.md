# HydCoop V1.1 – Financial backend: audit and status (phase 1)

Date: 27 December 2026. **V1.1 is not complete.** This phase builds the posting foundation the rest depends on.

## 1. Audit of what existed

A = implemented and verified (automated tests) · B = implemented, not verified · C = partial · D = missing · E = blocked by missing Society rules

| Area | Status | Notes |
|---|---|---|
| Member master, history, unique Employee Code and membership number | A | |
| Employee Code sign-in, temporary passwords, suspension, admin two-step | A locally; B hosted | |
| Roles, RLS, private storage | A (database tests) | |
| Share, thrift, voluntary, MBF accounts and ledger | A for reads | Balances derived from an append-only ledger |
| Controlled posting, maker-checker, reversal, period lock | **was D, now A** | This phase |
| Monthly recovery updating balances | **was D, now A** | Previously recorded receipts only |
| Smart CBS imports | C | Balance, loan and demand imports exist. No Excel templates for welfare, retirement or accounting openings |
| Loan application stages | C | "Disbursed" changes status only: no loan account, disbursement posting or schedule is created |
| Loan schemes | C, E | No effective-dated versions; terms need approval |
| Repayment schedules | C, E | Table exists, not generated; calculation method not confirmed |
| Sureties | C | View only; no verification or release workflow |
| Nominees | A | |
| Welfare and scholarships | C, E | Programmes and applications; no sanction or disbursement posting |
| Retirement settlement | C, E | Request only |
| Double-entry accounting, cash and bank books, trial balance | D, E | Posting mappings need the accountant |
| Bank reconciliation, exception ageing | D | Import differences only |
| Dashboards and reports | C | Member and admin figures are database-derived; several reports in the brief are missing |
| Applications, digitisation, grievances, notifications | A/B | No hosted OCR, email or SMS |
| Backup and restore | D (unverified) | No restoration test has been performed |

## 2. What this phase adds (migration 0020, applied to staging)

- Tables `vouchers`, `voucher_lines`, `accounting_periods`; permissions `finance.prepare` (Accounts) and `finance.approve` (Manager). System Administrator gets neither.
- Lifecycle: Pending approval → Posted or Rejected; Posted → Reversed through a second approved voucher. Draft, Validated and Reconciled are not separate states yet.
- Posting is one database transaction: all lines or none. Retries are idempotent; a source reference cannot be reused.
- Posts contributions, withdrawals, adjustments, salary recoveries and loan repayments to the existing ledgers, loan balances, deduction record and member notifications.
- Locked months refuse new ledger, loan and recovery records from every route.
- Screen: Admin → Posting and approvals (file or typed rows, check without saving, approve, reject, reverse, lock months).
- **Fixed:** member statement history counted a withdrawal as money in. Staging holds no withdrawal rows.

## 3. Limits to know

- The older "recoveries" import records receipts without updating balances. Do not load the same payroll file through both routes; the old route should be retired after sign-off.
- Loan principal and interest are posted as given in the file. No allocation rule is applied.
- Excess over principal is refused; prepayment, penalty and overpayment handling need rules.
- Admin posting screen is English only.
- Accounts officers need an account on staging: there is none at present.

## 4. Verification

- Local: 35 unit, 222 database permission and posting checks, 49 browser tests (demo database).
- Hosted staging database: all nine new or replaced functions match the tested source; a prepare → approve → reverse cycle ran with synthetic officers and was rolled back (thrift and loan balances changed and returned; self-approval and double posting blocked). Nothing was committed.
- **Not** hosted-verified: the screens on a Vercel Preview.
- Not measured: performance at volume, simultaneous approvals under load. Not done: backup restore test.

## 5. Official decisions required

1. Share subscription, contribution, refund and settlement rules.
2. Thrift contribution, interest or dividend, withdrawal and minimum balance rules; which account types are withdrawable.
3. MBF contribution, eligibility and benefit rules.
4. Loan schemes: limits, rate, calculation method, tenure, charges, sureties, documents, approval hierarchy, prepayment and overdue treatment.
5. Allocation rule for combined recoveries.
6. Surety liability and release.
7. Welfare and scholarship programmes and amounts.
8. Retirement settlement rules and member access after retirement.
9. Chart of accounts, posting mappings, year-end treatment (accountant or auditor).
10. Who may prepare and approve each transaction type; backdating limits.

## 6. Proposed order of remaining work

1. Loan sanction and disbursement posting on the voucher engine.
2. Chart of accounts and journals with inactive mappings; trial balance, cash and bank books.
3. Welfare disbursement and retirement settlement vouchers.
4. Reconciliation workspace and remaining registers and exports.
5. Versioned rule configuration, import templates, backup restore drill.

## 7. Production

Nothing was merged or deployed to Production. Real financial operations should not start until the rules above are approved, opening balances reconciled, accounts provisioned, security tested and a restore verified.

## V1.2: loan disbursement (migration 0021)

- The officer with `finance.prepare` records a payment already made (date, mode, reference) on the Loans screen. An officer with `finance.approve` then approves it under Posting and approvals. Approval creates the loan account, links the sureties named on the application, updates the application, notifies the member and writes the audit record, in one transaction.
- The officer who sanctioned the loan cannot prepare the disbursement, and the preparer cannot approve it.
- A status change can no longer mark a loan Disbursed. A disbursement can be reversed (with approval) only while no repayment stands against the loan; the account is kept and marked cancelled.
- Recovery imports can be checked but not posted. Earlier receipt records are unchanged.
- Not included: EMI, repayment schedule, part disbursement and accounting journals. These await official Society rules.
- Applications already marked Disbursed with no loan account are flagged on screen and left unchanged.

## V1.2 additions (migrations 0022 to 0025)

- Books: configurable chart of accounts, maker-checker mappings and journals, cash, bank, ledger, trial balance, income and expenditure, year close. Nothing is classified in advance.
- Claims: welfare, scholarship, family, MBF and retirement, paid through the voucher engine. Amounts are entered by the sanctioning officer.
- Rules: effective-dated and approved by a second officer. Approval limits and the repayment method apply only once approved.
- Reconciliation: statement import and matching. It never posts.
- Documents: match to an existing member and apply selected fields after a second officer approves.

Applied to the staging project only. Not applied to any production database.

Not done: hosted OCR provider, administrator sign-in by email with password recovery, import templates for opening loans and claims, backup restore drill, Telugu and Hindi for most administrator screens, load testing.
