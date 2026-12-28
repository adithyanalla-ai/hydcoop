# Supabase staging: exact steps

## Test officers (owner runs this; never send passwords in chat)
Two separate identities are needed, because nobody may approve what they prepared. On your own computer, in this
repository, with the staging URL and service key in your shell:
```bash
node scripts/create-admin.mjs <your-address+accounts@...> "Test Accounts" accounts
node scripts/create-admin.mjs <your-address+manager@...> "Test Manager" manager
```
Each asks for a temporary password without showing it. Sign in yourself on the Preview. Remove or suspend both after testing.

## Data
Staging uses **fictitious people only**. On 22 December 2026 the project `Hyd CCS` (`oqfrclrytvyhytireiry`) received
migrations `0001`–`0014`, the reference data and `supabase/seed/staging_demo.sql`: sections 1–3 are **already done there**.
Sign-ins, photographs, Vercel variables and everything in section 7 are still to do.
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
This applies `0001` to `0014` and the reference data, one transaction per file. If a file fails, stop and keep the error.
**Never run anything in `supabase/tests/` on a Supabase project.**

On another project that already has `0001`–`0011`, run only these, in order, after a backup:
```bash
psql "$DB_URL" -v ON_ERROR_STOP=1 -1 -f supabase/migrations/0012_operations.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -1 -f supabase/migrations/0013_membership_registers.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -1 -f supabase/migrations/0014_hardening_history.sql
```
`0012` adds imports, reports, two-step sign-in and a function sign-in depends on. `0013` adds membership applications,
registers, history, galleries and committees, and stops officers adding members directly. `0014` fixes function search
paths, adds opening and closing balances to transaction history, and refuses non-demonstration members in a database
marked fictional.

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
(`feature/hydcoop-v1-2-complete-launch` while PR #17 is open). Variables limited to an earlier branch do
not reach this one, and its Preview then runs on demonstration data.

| Name | Value |
|---|---|
| `APP_MODE` | `production` |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the `sb_publishable_…` key |
| `SUPABASE_SERVICE_ROLE_KEY` | the `sb_secret_…` key (mark Sensitive) |
| `SESSION_SECRET` | output of `openssl rand -hex 32` |
| `NEXT_PUBLIC_SITE_URL` | the branch preview address |

Then redeploy that branch. The preview keeps the demonstration banner (the records are fictional) but must no longer
offer demonstration sign-in hints. Production is unchanged.

## 6. Administrators
Forgotten passwords on the fictional staging project: `node scripts/staging-logins.mjs <your officer email>` resets
that officer and the demonstration member `EMP-D5200`, and creates or resets `+accounts` and `+manager` test
officers. The key and passwords are typed at hidden prompts.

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

## 6b. Demonstration member sign-ins and placeholder photographs
In the same shell, before the `unset` above:
```bash
node scripts/seed-staging-accounts.mjs oqfrclrytvyhytireiry
```
It gives all 50 demonstration members a sign-in (Node 22 needed; on Windows use Git Bash).
The password is always `Password@<Employee Code>`.

| Employee Code | Use for testing |
|---|---|
| `EMP-D5200` | primary demonstration member |
| `EMP-D5201`, `EMP-D5202` | serving members |
| `EMP-D5203` | retired |
| `EMP-D5206` | no active loan |
| `EMP-D5207` | suspended: sign-in must be refused |

The script stops unless the project reference matches, the database is marked fictional and every member number starts
`DEMO-`. These passwords are public knowledge: never use the pattern for real members. Photographs are drawn
silhouettes in private buckets.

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

## Document digitisation, online uploads and homepage media (migrations 0015 and 0016)

1. Apply `supabase/migrations/0015_documents_applications.sql`, then `0016_home_media.sql`. Both only add objects; no row is changed or deleted.
2. Text recognition is off unless configured. Forms are then typed in while viewing the scan.
   - `OCR_PROVIDER=tesseract` with `OCR_LANGUAGES=eng` needs tesseract and pdftoppm on the server (not available on Vercel).
   - `OCR_PROVIDER=http` with `OCR_ENDPOINT`, optional `OCR_API_KEY`, and `OCR_EXTERNAL_APPROVED=true`. Set the last only after the Society approves sending documents to that service.
   - Telugu and handwriting recognition have not been verified with any provider.
3. Homepage photographs: a user with the Content role uploads at Admin > Homepage Media; a user with the Manager role chooses which to show. Until then the homepage shows a still poster.
4. Official video: enter its MP4/WebM address on the same page. A host other than this site or Supabase must also be set as `MEDIA_ORIGIN` at build time.
5. Vercel Preview variables are scoped by branch: add them for each new branch, with its Supabase redirect URLs.

Not built: scan crop and perspective correction, a malware scanner, retention and archival settings, automatic creation of records in other workflows from non-membership forms.

## Management dashboard (migration 0017)

Apply `supabase/migrations/0017_admin_dashboard.sql` after 0016. It adds indexes and functions only.

- Every card and its list come from `app.metric_rows`, so their counts and totals use one definition.
- Balances are as of the period's end date; other money figures are for entries dated within the period.
- Shown as unavailable until the Society records and approves the underlying data: overdue loans (no repayment schedule), welfare disbursements (no amounts), cash and bank, income and expenditure (no accounting ledger), and retirement settlements while none has an amount.
- Recoveries are one amount per demand, so recovery is not split by component.
- Exports are CSV and Excel (no PDF) and are written to the audit log.
- Roles are unchanged. The System Administrator sees no financial figures; the Manager role is the management overview.

## A permanent staging environment

Preview variables are scoped to one Git branch, so each new feature branch starts in demonstration mode. To configure once:

1. Create a long-lived branch named `staging`.
2. In Vercel, add the six variables for Preview, limited to the `staging` branch. Set `NEXT_PUBLIC_SITE_URL` to that branch's address. Mark `SUPABASE_SERVICE_ROLE_KEY` and `SESSION_SECRET` as sensitive.
3. Test a feature by merging it into `staging`. Feature branches themselves stay in demonstration mode and never receive privileged keys.

Do not set these for all Preview branches: any branch could then read the service-role key. The application uses no Supabase redirect flows (sign-in is by password), so new preview addresses need no redirect URL.

PDF exports are Latin-script only and limited to 2,000 rows. Telugu covers the admin menu, dashboard and its lists; other admin screens are in English. The Telugu wording needs review by a native speaker.

## Homepage photographs (migration 0018)

Apply `0018_home_media_controls.sql` after 0017. It adds the time per photograph and refuses a photograph that is already in the library.

## Hindi (migration 0019)

Apply `0019_hindi.sql` after 0018. It is additive: it allows `hi` as a language and adds Hindi translations for notices and other published content. Hindi wording needs review by a native speaker before production use.
