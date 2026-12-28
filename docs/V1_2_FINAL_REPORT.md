# HydCoop V1.2 report, 28 December 2026 (third update)

## Readiness
- **Public information site:** live at hydccs.vercel.app. PR #17 (through commit c6d4d42) was merged by the repository
  owner on 28 December 2026 and deployed. After deployment, member and administrator sign-in both showed "not open
  yet". The translation and report-test changes made after that commit are in a follow-up pull request.
- **Financial operation with real members: not ready.**
- **Staging database is up to date.** Migrations 0031 to 0035 were applied on 28 December 2026. Member and financial
  table row counts and content hashes were identical before and after; the only changes are three new permissions,
  two new role grants and one setting (email off). The new functions match a local build of the same code.
- **Preview connection not verified.** The staging logs showed no requests in the previous 24 hours, and the
  documented Preview variables were limited to an earlier branch (STAGING.md, section 5).

## Completed and tested locally
| Module | Note |
|---|---|
| Imports: recoveries, payments, opening balances, history, schedules, document references | check → approval by a second officer → posting → result totals |
| Email | activation, application status, password recovery and security messages queued; SMTP sender, test button, scheduled sender. **No real message has been sent** |
| Document security | structural checks, quarantine, ClamAV client. **No scanner configured** |
| Least privilege | accounts reads financial scans only |
| Approval stages | up to four, amounts entered by the Society; none configured |
| Bank accounts | proposal and approval, routing of payments and receipts, reconciliation per account |
| Information icons | officer financial figures and accounting screens, three languages |
| Telugu and Hindi | about 440 more interface strings; review sheet TRANSLATION_REVIEW.csv (544 rows) |
| Management dashboard | 1.8 s to about 0.3 s, identical figures |
| Storage backup and restore script | stand-in tests only |

## Not complete
- **Translation:** record detail screens are now translated. Record contents, photograph buttons, the loan
  application and calculator screens, and some composed lines remain partly English. No native speaker has reviewed.
- **Signed-in hosted verification** (member and officer sign-in, voucher, approval, posting, statements, reports,
  isolation): not run.
- **Hosted OCR:** not run; no provider configured (OCR.md).
- **Hosted restore** of database and storage: not run (BACKUP-AND-RECOVERY.md).
- **Staging performance:** not measured.
- **Reports:** search, sorting and paging are tested on the dashboard transaction detail, not on every report.

## Financial reconciliation
Local, fictional data only: trial balance debits equal credits in the database tests; dashboard figures are identical
before and after optimisation; restored totals matched the source. **No reconciliation against Society records.**

## Security
Test results are in TEST_EVIDENCE.md, controls in SECURITY.md, the repository review in REPOSITORY_VISIBILITY.md.
On staging after the migrations, the Accounts role (checked in a rolled-back transaction) saw the financial scan
only: no membership scan, nominee record, member photograph or application list, and it could not create a
membership document. Supabase advisors: the three functions open to visitors are the intended public ones, tables
without policies are reached only through functions, and **leaked-password protection is off**.

## Configuration needed
| Item | Where |
|---|---|
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET` | EMAIL_AND_RECOVERY.md |
| `CLAMAV_HOST`, `CLAMAV_PORT` | CONFIGURATION_GUIDE.md |
| Document reader variables | OCR.md |

## Official inputs needed
Approval limits and stages, bank accounts, chart of accounts and mappings, opening balances and cut-over date, loan,
interest and benefit rules, one real Smart CBS export of each kind, approved public content. See CONFIGURATION_GUIDE.md.

## Production checklist
LAUNCH_CHECKLISTS.md. In addition: apply migrations only after a backup and written approval; fresh secrets; two-step
sign-in required; leaked-password protection on; scanner configured; hosted restore rehearsed; independent security,
privacy and legal review.

## Your actions, in order
1. Set the Preview variables for this branch and redeploy (STAGING.md, section 5).
2. Create the two test officers (STAGING.md, section 6) and sign in when the journeys are run.
3. Configure SMTP; decide on the scanner and the document reader.
4. Decide on repository visibility after checking the Vercel plan.
5. Supply the official inputs and arrange translation and independent review.
6. Review the follow-up pull request. Production financial operation needs separate authorisation.
