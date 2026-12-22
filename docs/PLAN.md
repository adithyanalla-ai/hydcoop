# Unified Member and Admin revision

## What changed
- Staff, Management and CMS portals are consolidated into one **Admin Dashboard** with per-permission menus.
- "Principal Office Bearers" and "Board of Directors" are one section, **Board of Co-op Credit Society** (`/board`):
  Director and Secretary first with larger cards, then other members in the order set by an administrator.
- Member records are **read-only**. Changes go through **Grievances & Requests**, enforced in the database.
- Grievance workflow: Submitted, Under Review, Additional Information Required, Approved, Resolved, Rejected, Closed,
  with timeline, internal and member-visible remarks, documents, and second-officer approval of corrections.
- Every read and write is a PostgreSQL function, so demo and Supabase modes share one set of rules.
- **Removed:** the member directory and the old `/member/help`, `/member/verify` and announcements pages.

## Routes
| Area | Routes |
|---|---|
| Public | `/` `/board` `/about` `/history` `/membership` `/former-committees` `/loan-schemes` `/savings` `/welfare` `/downloads` `/faq` `/contact` `/activities` `/gallery` `/notices` `/transparency` `/privacy` |
| Access | `/member/login` `/member/forgot-password` `/member/set-password` `/admin/login` `/verify/[token]` |
| Member (`/member`) | `dashboard` `profile` `nominees` `loans` `accounts` `deductions` `sureties` `statements` `grievances` `notifications` `settings` `id-card` `welfare` `retirement` |
| Admin (`/admin`) | `dashboard` `members` `nominees` `financial-records` `loans` `recoveries` `grievances` `board` `content` `imports` `reports` `users` `audit-logs` `settings` `correspondence` |

Old addresses (`/leadership`, `/directors`, `/committee`, `/login`, `/staff-login`, `/staff/*`, `/management/*`,
`/cms/*` and renamed member pages) redirect; see `next.config.mjs`.

## Code layout
`src/app` routes and server actions · `src/components` UI · `src/data` database calls and demo seed ·
`src/lib` money, EMI, sessions, uploads, PDF, import mapping · `supabase/` migrations, reference seed, security tests.

## Database
Migrations `0001`-`0003` are the original schema. This revision adds:

| File | Adds |
|---|---|
| 0004_unified | Grievances (renamed from service_requests), messages, files, record corrections, permissions |
| 0005_api | Member and public functions, row level security for new tables |
| 0006_admin_api | Grievance actions, members, nominations, loans, recoveries, reports |
| 0007_content_imports | Website, Board, settings, users, audit, Smart CBS file imports |
| 0008_grants_storage | Function grants (closed by default), storage buckets and policies |
| 0009_member_link | First-time member activation |
| 0010_file_meta | File access, card verification, exports |

Existing tables are reused where they already covered a requirement (for example `office_bearer_profiles` for the Board).
Money is integer paise. Ledger, history and audit tables are append-only.
