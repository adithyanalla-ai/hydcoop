# Production setup, limits and remaining work

Start with `STAGING.md` and `SETUP.md`. See also `BACKUP-AND-RECOVERY.md`, `SECURITY.md` and `DEPENDENCIES.md`.

## Verification status
The application code calls Supabase (Auth, database functions, private storage with 60-second signed links).
**None of this has been run against a real Supabase project.** The migrations and security tests run on a local
PostgreSQL 16 with a small stand-in for Supabase's `auth` and `storage` schemas. Use a separate test project first.

## Supabase setup
1. Create a new project.
2. In the SQL editor or CLI, run `supabase/migrations/0001` to `0013` in order, then `supabase/seed/reference.sql`.
   Never run `supabase/tests/*` there.
3. Run migrations as the `postgres` role: the permission-checked functions assume their owner bypasses row level security.
4. Check in the dashboard that every bucket is private and that only the `public` schema is exposed by the API.

## Authentication
Everyone signs in with a password held by Supabase Auth. No SMS provider is needed.

**Supabase settings**
- Enable the Email provider. **Disable public sign-ups.** Phone sign-in can be switched off.
- Turn on "Secure password change" and leaked-password protection where your plan offers them.
- Set the web host's `SUPABASE_SERVICE_ROLE_KEY` (server only). Without it, sign-in and account creation are refused.

**How member sign-in works.** The member types an employee code. The server (service role) finds the matching identity,
whose e-mail is a random `…@members.invalid` address that is never shown to other people, and checks the password with
Supabase Auth. The database counts attempts: 5 per code and 100 per source address in 15 minutes.

**Giving a member access** (Admin Dashboard → Member Accounts; roles `staff` and `manager`)
1. Make sure the member record is approved and has its employee code (member page, Service tab, or the member import).
2. Verify identity, select up to the 25 members on a page, and create access.
3. Hand over each temporary password privately. It is random, shown once, expires in 72 hours, and opens nothing until
   the member has replaced it. The database enforces this on every data path.

**Recovery** is office-assisted: record how identity was checked, then reset. There is no self-service recovery,
because nothing has been verified that could safely receive it.

**Idle sessions** end after 20 minutes.

**First administrator** (run on your own machine, never on the web host):

```bash
NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run admin:create -- person@example.org "Full Name" sysadmin
```
The password is typed at a hidden prompt. Create at least two approving officers: a correction, nomination, import or
publication cannot be approved by the person who prepared it.

## Migrating an existing deployment
1. Back up the database.
2. Check for employee codes that differ only by case or spaces; 0011 upper-cases and trims them and will stop on a clash:
   `select upper(btrim(employee_id)), count(*) from member_service_details where employee_id is not null group by 1 having count(*) > 1;`
   Codes must be 2 to 20 letters, digits, `/` or `-`.
3. Run `0011_employee_login.sql`, then
   `insert into role_permissions(role, permission) values ('staff','accounts.manage'), ('manager','accounts.manage') on conflict do nothing;`
4. Members who had activated with a phone code have **no working sign-in** after this. For each, delete the row in
   `member_account_links`, the `member` row in `user_roles` and the old user in Supabase Auth, then create access again.
5. Run `0012_operations.sql` and `0013_membership_registers.sql`, then `supabase/verify.sql`.
6. Set `SUPABASE_SERVICE_ROLE_KEY` on the web host and deploy.

## Storage
Migrations create the buckets and policies. Member and nominee photographs and documents are private; a link is issued
for 60 seconds only after row level security allows the caller to see the file record. Uploads are limited to 4 MB and
checked by file signature (JPEG, PNG, WebP, PDF).

## Environment variables (web host)
| Name | Use |
|---|---|
| APP_MODE | `production` |
| SESSION_SECRET | 32+ random characters |
| NEXT_PUBLIC_SITE_URL | https address, used in ID-card QR links |
| NEXT_PUBLIC_SUPABASE_URL | Project URL |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Publishable key |
| SUPABASE_SERVICE_ROLE_KEY | **Secret, server only.** Sign-in by employee code and account management |
| AUTH_IP_LIMIT | Optional per-server rate limit |

The service-role key bypasses row level security: keep it out of the repository, client code and logs, and restrict who
can read the host settings. In production mode without Supabase settings the site shows no
records and refuses sign-in; demo data is never loaded.

## Hosted demo (current Vercel site or a preview of this branch)
Demo data lives in the memory of each server instance. On serverless hosting a password change, request or upload can disappear
on the next click. Use `npm run build && npm start` on one machine for a dependable demonstration. Anyone who can open
a demo can sign in as any demo user, so enter no real information. Set `SESSION_SECRET` there too.

## Smart CBS
It remains the accounting system of record. There is no scraping and no assumed API: data arrives by CSV/XLSX upload
with column mapping, validation, preview, a second officer's execution and a failed-row report.
Needed from the Society: a real export sample for each of members, nominees, share, thrift, MBF, loans, demands,
recoveries and sureties; the meaning of each column; sign-on to who executes imports; and a reconciliation routine.
The current templates are assumptions until checked against those samples.

## Remaining before real use
1. Run the whole flow on a test Supabase project: sign-in, provisioning, reset, session ending and storage policies.
2. Administrator two-step sign-in is built but has never been run against real Supabase (see `SETUP.md`).
3. Malware scanning of uploads; shared rate limiting (limits are currently per server instance); monitoring and backups.
4. Official content: names, photographs, history, address, schemes, rates, welfare rules.
5. Telugu: only the public site and part of the member area are translated, the Admin Dashboard is English only,
   PDFs are English only. A native speaker should review all of it.
6. Independent security review, privacy and legal review, accessibility audit, load testing.
7. SMS, e-mail or WhatsApp notifications are not implemented (notifications are in-app only).

No regulatory compliance, certification or financial readiness is claimed.

## Note on the logo
The supplied emblem reads "SOCIETY LTTD.". It is used unaltered; supply a corrected master if that is a mistake.

## Known limits of sign-in
- Anyone who knows an employee code can lock it for 15 minutes with five wrong attempts.
- An officer with `accounts.manage` can reset a member's password and so sign in as them. Each reset is audited with the
  officer and the stated verification; review that history.
- An already-issued Supabase access token lasts until it expires (set a short lifetime). It reads nothing while the
  account is suspended or awaiting a new password.
