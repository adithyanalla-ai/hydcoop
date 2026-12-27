# HydCoop V1.2 report, 28 December 2026

## Readiness, stated separately
- **Public information site:** live at hydccs.vercel.app and checked today (photographs show; no demo passwords,
  unapproved schemes or notices). It runs the production branch, **not** this pull request. Content still needs
  the Society's approval.
- **Financial operation with real members: not ready.** Signed-in journeys have not been verified on a hosted
  site, and official rules, data, email, malware scanning and independent review are missing.

## Module status
A hosted verified · B built and verified locally (database changes also on staging) · C waiting for external
setup · D waiting for Society policy · E waiting for real data · F not built.

| Module | Status | Note |
|---|---|---|
| Public website | A (production branch) | This branch's public changes are B |
| Member and officer sign-in, account provisioning | B | Hosted sign-in journey not run |
| Admin password recovery | B, C | Needs SMTP and email template |
| Status, activation and security emails | F | In-portal notices only; needs a provider and verified member emails |
| Scanning, review, proposed vouchers and records | B | Local reader only |
| Hosted document reading (Azure, Google) | B, C | Adapters tested against stand-ins only; no service called |
| Malware scanning; configurable retention | F, D | |
| Vouchers, approval, posting, reversal | B | |
| Loans, sureties, overdue | B, D | Repayment method and interest rules needed |
| Welfare, scholarship, family, MBF, retirement | B, D | Eligibility and amounts needed; nothing is auto-calculated |
| Approval limits | B, D | Multi-level approval not built |
| Double-entry books, year close | B, D, E | Real chart of accounts needed |
| Bank and payroll reconciliation | B | Choosing among several bank accounts is not built |
| Imports (19 types) and bank statements | B, E | Payments, history, schedules, opening balances and document references are checked only, not loaded |
| Member statements | B | |
| Reports and exports | B | Not every report has search, sorting and server-side pages; not re-checked against your list of 23. Members' own downloads are not audited |
| Telugu and Hindi | B | Many officer phrases added; some buttons, messages and PDFs remain English. Needs native-speaker review |
| Information icons on figures | B, partial | Member and public terms have them; officer financial cards do not |
| Backup and restore | B | Local drill only; hosted restore not attempted |
| Frontend performance measurement | F | Not measured |

## Database
Migrations 0001 to 0030 are on the Supabase **staging** project "Hyd CCS", none on production. New since the last
report: 0027 document processing, 0028 password recovery, 0029 imports, 0030 export audit. They add
`vouchers.document_id` and three columns on `digi_documents`; no data was removed or reseeded.

**Permission change to note:** the accounts role gained `documents.read` and `documents.process`, so that accounts
officers can turn scanned financial documents into proposed vouchers.

A voucher is prepared by one officer and posted by another, in one transaction, with a request key, unique source
reference, period lock and reversal by a new voucher. A scan can carry only one live voucher.

## Permission matrix (staging)
| Role | Permissions |
|---|---|
| staff | accounts.manage, claims.process, correspondence, documents.read/process, financial.read, grievances.manage, loans.process, members.read/write, nominees.write, tasks |
| accounts | documents.read/process, finance.prepare, financial.read, imports.stage, loans.process, members.read, reports, rules.propose, tasks |
| manager | accounts.manage, audit.read, claims.approve, content.publish, documents.read/approve, finance.approve, financial.read, grievances.manage/approve, imports.approve, loans.approve, members.read/write/approve, nominees.write/approve, reports, rules.approve, tasks |
| content | content.edit |
| committee | reports |
| sysadmin | audit.read, settings.manage, users.manage (no financial permission) |

## Test results
| Check | Result | Where |
|---|---|---|
| Type check, lint | clean | local |
| Unit tests | 44 passed | local; hosted readers are mocked |
| Database permission and workflow tests | 275 passed | local PostgreSQL with a Supabase stand-in |
| Concurrency | 8 passed | local |
| Browser tests | 53 of 53: 52 in one run, the public-page audit alone after it ran out of memory | local demonstration data |
| Accessibility (automated, serious and critical) and sideways scrolling, 9 widths, 3 languages | passed on the listed pages | local |
| Speed and restore drill | see TEST_EVIDENCE.md | local |
| Signed-in journeys A to H on the preview | **not run** | needs your test accounts |

Supabase security advisor (staging): tables with row security and no policy are intentionally closed (access is
through permission-checked functions); three public read functions are intentionally callable without sign-in;
**leaked-password protection is off** and needs your plan and dashboard setting.

No hosted screenshots or recordings were made of signed-in pages.

## What only you or the Society can do
1. Create fictional **Accounts** and **Manager** accounts on staging and sign in securely when asked, so journeys
   A to H can be run. Do not send passwords in chat.
2. Configure SMTP and the reset-password template (EMAIL_AND_RECOVERY.md).
3. Decide on a document reader, its data terms and cost (OCR.md).
4. Turn on leaked-password protection and require two-step sign-in.
5. Supply the items in CONFIGURATION_GUIDE.md and one real Smart CBS export of each kind.
6. Approve public content; arrange native-speaker and independent security, privacy and legal review.
7. Authorise merging and any production deployment. Neither has been done.

## Links
Branch `feature/hydcoop-v1-2-complete-launch`, draft pull request
https://github.com/adithyanalla-ai/hydcoop/pull/17. Guides in `docs/`: CONFIGURATION_GUIDE, OPERATIONS_GUIDE,
MIGRATION_GUIDE, OCR, EMAIL_AND_RECOVERY, LAUNCH_CHECKLISTS, BACKUP-AND-RECOVERY, TEST_EVIDENCE.
