# Supabase staging: exact steps

Staging uses **fictitious people only**. Nothing here has been run against a real Supabase project yet.
Do not add any Supabase variable to Vercel's **Production** environment until section 7 has passed.

## 1. Create the project
In supabase.com → New project. Name `hydcoop-staging`, region Mumbai (ap-south-1) or Hyderabad if offered, and a strong
database password kept in a password manager. Leave "Automatically expose new tables" **off**.

## 2. Apply the migrations (on your computer)
You need Git, Node 20+ and `psql`. In the dashboard press **Connect** and copy the *Session pooler* connection string.

```bash
git clone https://github.com/adithyanalla-ai/hydcoop && cd hydcoop && npm ci
read -rs -p "Connection string (with password): " DB_URL; echo
for f in supabase/migrations/*.sql supabase/seed/reference.sql; do
  echo "== $f"; psql "$DB_URL" -v ON_ERROR_STOP=1 -1 -q -f "$f" || break
done
psql "$DB_URL" -f supabase/verify.sql
```
This applies `0001` to `0013` and the reference data, one transaction per file. If a file fails, stop and keep the error.
**Never run anything in `supabase/tests/` on a Supabase project.**

On a project that already has `0001`–`0011`, run only these, in order, after a backup:
```bash
psql "$DB_URL" -v ON_ERROR_STOP=1 -1 -f supabase/migrations/0012_operations.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -1 -f supabase/migrations/0013_membership_registers.sql
```
`0012` adds imports, reports, two-step sign-in and a function sign-in depends on. `0013` adds membership applications,
registers, history, galleries and committees, and stops officers adding members directly.

Without `psql`: paste each file, in the same order, into the SQL Editor and run it.

## 3. Check the results of `verify.sql`
| Query | Expected |
|---|---|
| 1, 2, 4, 6, 8 | no rows |
| 3 | `file_meta`, `public_bundle`, `public_extras`, `verify_card` |
| 5 | seven buckets, every `public` = false |
| 7 | 7 roles, 4 account types, 18 categories, 2 positions |
| 9 | true, false, false |
| 10 | true, true |

## 4. Dashboard settings
- Authentication: Email provider on; **"Allow new users to sign up" off**; Phone off.
- Authentication → Multi-factor: TOTP enabled.
- Storage: all seven buckets private.

## 5. Vercel variables (Preview only, for one branch)
Project `hydccs` → Settings → Environment Variables. For each, select **Preview** only and choose the staging branch
(`feature/hydcoop-membership-registers` before merge).

| Name | Value |
|---|---|
| `APP_MODE` | `production` |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the `sb_publishable_…` key |
| `SUPABASE_SERVICE_ROLE_KEY` | the `sb_secret_…` key (mark Sensitive) |
| `SESSION_SECRET` | output of `openssl rand -hex 32` |
| `NEXT_PUBLIC_SITE_URL` | the branch preview address |

Then redeploy that branch. The demonstration banner must be gone on the preview and still present on production.

## 6. Administrators
```bash
export NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
read -rs -p "Secret key: " SUPABASE_SERVICE_ROLE_KEY; export SUPABASE_SERVICE_ROLE_KEY; echo
npm run admin:create -- you+sys@example.org "System Admin" sysadmin
npm run admin:create -- you+maker@example.org "Test Staff" staff
npm run admin:create -- you+checker@example.org "Test Manager" manager,content
npm run admin:create -- you+accounts@example.org "Test Accounts" accounts
unset SUPABASE_SERVICE_ROLE_KEY
```
Use addresses you control. Each password is typed at a hidden prompt.

## 7. Verification with fictitious data
Tick each on the preview. All must pass before production is considered.

- [ ] Staff records an office application, uploads a scanned *sample* form, records physical verification
- [ ] The same officer cannot approve; manager approves; staff creates online access
- [ ] Member signs in with the temporary password, changes it, signs out; idle sign-out after 20 minutes
- [ ] A second member; neither can open the other's pages, files, history or statements (try the addresses directly)
- [ ] A file link stops working after a minute and never works signed out
- [ ] Turn on online applications (Settings), submit one, confirm the sixth in an hour is refused
- [ ] Import each category from a made-up file; reconciliation totals match; transaction history shows them
- [ ] Register entries number in order; cancel one; download CSV
- [ ] Priority notice scrolls; event photographs appear only after publication; committee history publishes
- [ ] Administrators enrol two-step sign-in, then require it; recover one lost authenticator
- [ ] Back up, restore into an empty project, rerun `verify.sql` (see `BACKUP-AND-RECOVERY.md`)

## 8. Production (later, with written approval)
A separate project, the same steps, Production-scoped variables, an independent security review, and only then real
member data.
