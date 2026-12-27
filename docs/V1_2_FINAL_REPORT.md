# HydCoop V1.2 report, 28 December 2026 (second update)

## Readiness
- **Public information site:** live at hydccs.vercel.app, from the production branch, **not** this pull request.
- **Financial operation with real members: not ready.** Keep this pull request in draft.
- **Staging is behind the code.** Migrations 0031 to 0035 are not applied: the Supabase connector asked for
  confirmation and no answer came. Until they are, the Preview's new screens (approvals, bank accounts, bank statement
  import, email settings, refused uploads, import posting) will fail, and officer access to some member and
  application screens will be refused.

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
- **Translation:** detail screens were not audited; file-name labels, some fragments and role names remain English.
  No native speaker has reviewed any translation.
- **Signed-in hosted verification** (member and officer sign-in, voucher, approval, posting, statements, reports,
  isolation): not run.
- **Hosted OCR:** not run; no provider configured (OCR.md).
- **Hosted restore** of database and storage: not run (BACKUP-AND-RECOVERY.md).
- **Staging performance:** not measured.
- **Reports:** not re-checked for search, sorting and paging on every report.

## Financial reconciliation
Local, fictional data only: trial balance debits equal credits in the database tests; dashboard figures are identical
before and after optimisation; restored totals matched the source. **No reconciliation against Society records.**

## Security
Test results are in TEST_EVIDENCE.md, controls in SECURITY.md, the repository review in REPOSITORY_VISIBILITY.md.
Supabase advisors were not re-run, because the new migrations are not applied; at the last run leaked-password
protection was off.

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
1. Ask for the migrations to be applied to staging and approve the Supabase prompt.
2. Create the two test officers (STAGING.md) and sign in when the journeys are run.
3. Configure SMTP; decide on the scanner and the document reader.
4. Decide on repository visibility after checking the Vercel plan.
5. Supply the official inputs and arrange translation and independent review.
6. Authorise merge and production separately. Neither has been done.
