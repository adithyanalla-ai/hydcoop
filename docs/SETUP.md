# Setup and deployment guide

For copy-and-paste staging commands see `STAGING.md`. No step here has been run against a real Supabase or Vercel project. Use a separate **test** project first.
Never put real member data in a preview deployment or a demo.

## 1. Supabase project
Create a project for testing, and later a separate one for production. Note the project URL, publishable key and
service-role key.

## 2. Environment variables
Set these on the web host (see `.env.example`). Production and preview must point at different Supabase projects.

| Name | Value |
|---|---|
| `APP_ENVIRONMENT` (or `APP_MODE`) | `production` |
| `SESSION_SECRET` | 32 or more random characters |
| `APP_BASE_URL` (or `NEXT_PUBLIC_SITE_URL`) | the site's https address |
| `NEXT_PUBLIC_SUPABASE_URL` | project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | **secret, server only** |
| `AUTH_IP_LIMIT` | optional, sign-in attempts per address per server instance |

## 3. Database
For a new project, run `supabase/migrations/0001` to `0013` in order, then `supabase/seed/reference.sql`, as the
`postgres` role. Never run anything in `supabase/tests/` on a real project.
For a project already on `0001`-`0010`, follow "Migrating an existing deployment" in `PRODUCTION.md`, then run `0012` and `0013`.
Back up first (`BACKUP-AND-RECOVERY.md`).

## 4. Storage and sign-in settings
The migrations create the buckets and their policies. In the dashboard check that every bucket is private and only
`public` is exposed by the API. Enable the Email provider, **disable public sign-ups**, and keep TOTP multi-factor
available.

## 5. Verify row level security
Run `supabase/verify.sql` in the SQL editor and compare each result with its comment. Then, with two fictitious members,
confirm in the browser that neither can open the other's pages, files or statements.

## 6. First administrators
On your own machine, never on the web host:

```bash
NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run admin:create -- person@example.org "Full Name" sysadmin
```
Roles: `staff`, `accounts`, `manager`, `committee`, `content`, `sysadmin`. Create at least two officers who can
approve, because nobody may approve their own change. `sysadmin` is the Super Admin for users and settings; it cannot
read member or financial records.

**Two-step sign-in.** Each administrator enrols at `/admin/mfa`. Once all have enrolled, a `sysadmin` who signed in with
a code can require it in Settings. Enrol everyone first: until an administrator has enrolled, whoever holds their
password can enrol their own authenticator.

## 7. Demonstration accounts
These exist only in demo mode (`APP_MODE=demo`, no Supabase settings); the README lists them. Never create them in a
live project (`verify.sql` query 8 checks). For testing on Supabase, import fictitious members and provision them.

## 8. Member import
New members join through Admin → Membership Applications (office verification, then a second officer approves).
Existing members: Admin → Data Imports. Download the Excel template for the category, fill it, upload, map columns, review the preview,
and have a second officer execute it. Order: members, service information, nominees. Photographs are uploaded one
member at a time; only use real photographs supplied by the member or the Society.

## 9. Member accounts
Admin → Member Accounts. Confirm identity, select members, create access, and hand each random temporary password over
privately. It is shown once, expires in 72 hours and must be changed at first sign-in.

## 10. Financial data
Create the loan schemes first. Then import shares, regular thrift, voluntary thrift, MBF, loan accounts, repayments,
demands, recoveries and sureties. Each category's rule is shown on screen and in the template.

## 11. Reconciliation
Compare each batch's totals with the source report before a second officer executes it. Review Admin → Data Imports →
Reconciliation and resolve every difference with a note. Sign off totals against Smart CBS in writing.

## 12. Board
Admin → Board Management: Director, Secretary, other members, with real photographs and terms.

## 13. Website content
Admin → Website Management. Replace all placeholder text, rates and schemes with approved content; a second officer
publishes.

## 14. Preview deployment
Deploy the branch to a preview that uses the **test** project.

## 15. Acceptance testing
- [ ] Member first sign-in, password change, sign-out, idle timeout
- [ ] Reset, suspension and lock-out
- [ ] Two members cannot see each other's records or files
- [ ] Each admin role sees only its menus and data
- [ ] Two-step sign-in: enrol, sign in, require, recover a lost authenticator
- [ ] Photograph and document upload and download through real storage
- [ ] Every import category with a real (test-safe) Smart CBS export; totals match
- [ ] Statements checked line by line against the source
- [ ] Grievance from submission to resolution with attachments
- [ ] A backup restored into an empty project
- [ ] Physical phones, main browsers, Telugu reviewed by a native speaker

## 16. Production rollout approval
- [ ] Acceptance list signed by the Society
- [ ] Independent security review and privacy/legal review done
- [ ] Backups, retention and a named recovery owner in place
- [ ] Written authorisation to apply migrations, load member data and deploy
