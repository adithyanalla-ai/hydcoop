# Production setup, limits and remaining work

## Verification status
The application code calls Supabase (Auth, database functions, private storage with 60-second signed links).
**None of this has been run against a real Supabase project.** The migrations and security tests run on a local
PostgreSQL 16 with a small stand-in for Supabase's `auth` and `storage` schemas. Use a separate test project first.

## Supabase setup
1. Create a new project.
2. In the SQL editor or CLI, run `supabase/migrations/0001` to `0010` in order, then `supabase/seed/reference.sql`.
   Never run `supabase/tests/*` there.
3. Run migrations as the `postgres` role: the permission-checked functions assume their owner bypasses row level security.
4. Check in the dashboard that every bucket is private and that only the `public` schema is exposed by the API.

## Authentication
- **Members:** phone OTP. Enable the Phone provider with an approved SMS service (India: DLT registration and templates).
  Members sign in with the registered mobile number; first-time activation also checks society number and date of birth.
- **Administrators:** e-mail and password. Disable public e-mail sign-up.
- **First administrator** (run on your own machine, never on the web host):

```bash
NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run admin:create -- person@example.org "Full Name" sysadmin
```
The password is typed at a hidden prompt. Create at least two approving officers: a correction, nomination, import or
publication cannot be approved by the person who prepared it.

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
| AUTH_IP_LIMIT, OTP_LIMIT | Optional rate limits |

The service-role key does not belong on the web host. In production mode without Supabase settings the site shows no
records and refuses sign-in; demo data is never loaded.

## Hosted demo (current Vercel site or a preview of this branch)
Demo data lives in the memory of each server instance. On serverless hosting a code, request or upload can disappear
on the next click. Use `npm run build && npm start` on one machine for a dependable demonstration. Anyone who can open
a demo can sign in as any demo user, so enter no real information. Set `SESSION_SECRET` there too.

## Smart CBS
It remains the accounting system of record. There is no scraping and no assumed API: data arrives by CSV/XLSX upload
with column mapping, validation, preview, a second officer's execution and a failed-row report.
Needed from the Society: a real export sample for each of members, nominees, share, thrift, MBF, loans, demands,
recoveries and sureties; the meaning of each column; sign-on to who executes imports; and a reconciliation routine.
The current templates are assumptions until checked against those samples.

## Remaining before real use
1. Run the whole flow on a test Supabase project, including storage policies and SMS.
2. Multi-factor sign-in for administrators, and a password reset procedure.
3. Malware scanning of uploads; shared rate limiting (limits are currently per server instance); monitoring and backups.
4. Official content: names, photographs, history, address, schemes, rates, welfare rules.
5. Telugu: only the public site and part of the member area are translated, the Admin Dashboard is English only,
   PDFs are English only. A native speaker should review all of it.
6. Independent security review, privacy and legal review, accessibility audit, load testing.
7. SMS, e-mail or WhatsApp notifications are not implemented (notifications are in-app only).

No regulatory compliance, certification or financial readiness is claimed.

## Note on the logo
The supplied emblem reads "SOCIETY LTTD.". It is used unaltered; supply a corrected master if that is a mistake.
