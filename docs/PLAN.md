# Plan, information architecture and data model

## Implementation stages
1. Foundations: brand tokens, logo, typography, demo data, session and roles.
2. Public website and leadership pages.
3. Member portal.
4. Staff, management and CMS portals.
5. PostgreSQL schema, row level security, storage policies.
6. Tests, rendered-page inspection, documentation.

**Not done:** connecting the application to Supabase (see PRODUCTION.md).

## Information architecture and routes
| Area | Routes |
|---|---|
| Public: the Society | `/` `/about` `/history` `/membership` `/leadership` `/leadership/[id]` `/directors` `/committee` `/former-committees` |
| Public: services | `/loan-schemes` `/savings` `/welfare` `/downloads` `/faq` `/contact` |
| Public: news | `/activities` `/activities/[id]` `/gallery` `/notices` `/notices/[id]` `/transparency` |
| Access | `/login` `/activate` `/staff-login` `/verify/[token]` `/privacy` |
| Member (`/member`) | dashboard, `profile` `nominees` `loans` `loans/[id]` `loans/apply` `loans/calculator` `loans/applications/[ref]` `savings` `savings/[type]` `deductions` `surety` `services` `services/new` `services/[ref]` `welfare` `statements` `id-card` `retirement` `directory` `announcements` `notifications` `help` `settings` `verify` |
| Staff (`/staff`) | overview, `members` `members/[id]` `requests` `loans` `demand` `imports` `correspondence` `tasks` `reports` `directory` |
| Management (`/management`) | overview, `audit` `access` |
| CMS (`/cms`) | list, `new`, `[id]` |
| Server endpoints (`/api`) | `files/[id]` `forms/[slug]` `statements/[type]` `id-card` `export/[kind]` |

## Code layout
`src/app` routes and server actions; `src/components` UI; `src/lib` rules, money, EMI, sessions, uploads, PDF, import;
`src/data` demo store and queries; `supabase/` migrations, seed, database tests.

## Database model (`supabase/migrations`)
| Group | Tables |
|---|---|
| Identity and access | user_profiles, roles, permissions, role_permissions, user_roles, member_account_links |
| Members | members, member_service_details, member_bank_accounts, member_photographs, member_documents |
| Nomination | nomination_versions, nominees, nominee_photographs, nominee_documents |
| Savings | account_types, financial_accounts, ledger_entries |
| Loans | loan_schemes, loan_applications, loan_accounts, repayment_schedules, loan_transactions, sureties |
| Demand and recovery | monthly_demands, recovery_transactions, financial_adjustments |
| Services and welfare | service_categories, service_requests, request_attachments, request_status_history, welfare_schemes, welfare_applications, settlement_requests, approval_workflows |
| Leadership and content | leadership_positions, office_bearer_profiles, management_committees, committee_memberships, committee_tenures, content_items, event_gallery_images, content_translations |
| Operations | notifications, tasks, correspondence, audit_logs |
| Smart CBS | import_batches, import_records, reconciliation_records, integration_status |

Principles: deny by default; money as integer paise; financial history is append-only and corrected by reversal;
the checker differs from the maker; Smart CBS stays the accounting system of record.
