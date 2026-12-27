# Backup and recovery

**Hosted recovery has not been tested.** A database dump and restore was rehearsed locally with fictional data
(TEST_EVIDENCE.md, `npm run test:performance`). The procedures below must still be rehearsed on a hosted test project. Check your Supabase plan's current backup terms in its dashboard.

## What must be backed up
| Item | Holds |
|---|---|
| Database, including the `auth` schema | records, ledger, audit history, sign-in identities |
| Storage buckets | photographs and documents. **Database backups do not contain the files** |
| Repository | code and migrations |
| Secrets | kept in a password manager, never in the repository |

## Private storage files
`scripts/storage-backup.mjs` copies every private bucket with a checksum per file, restores into **another** project,
downloads each restored file and compares it. It never overwrites a file and refuses the source project or a public
target bucket. Its logic is tested against an in-memory stand-in only; **it has not been run against hosted storage.**

```bash
SOURCE_SUPABASE_URL=... SOURCE_SERVICE_ROLE_KEY=... node scripts/storage-backup.mjs backup ~/hydcoop-drill
TARGET_SUPABASE_URL=... TARGET_SERVICE_ROLE_KEY=... node scripts/storage-backup.mjs restore ~/hydcoop-drill
```
The folder then holds private documents: keep it encrypted, never inside the repository, and delete it after a drill.

## Hosted restore drill (needs your approval; may cost money)
1. Create a new, empty Supabase project used for nothing else (check whether your plan charges for it).
2. `pg_dump` staging, restore into the new project, then run the storage backup and restore above.
3. Compare member counts, ledger totals, policy and function counts, and the storage result (no mismatches).
4. Record the date, duration and results in TEST_EVIDENCE.md, then delete the drill project and the local folder.

## Retention (proposed, for the Society to confirm)
Daily database backups for 30 days, monthly for 12 months, and financial records for as long as co-operative and audit
rules require. Keep one encrypted copy outside Supabase, with access limited to named people.

## Before every migration or large import
```bash
pg_dump "$DATABASE_URL" --format=custom --file=before-change.dump
```
Store it encrypted; it contains personal and financial data. Copy storage buckets separately (Supabase CLI or S3 API).

## Restore
1. Create an empty project. Do not restore over the only copy.
2. Restore the database with the platform's restore or `pg_restore`, then the storage files under the same paths.
3. Run `supabase/verify.sql`, compare member counts and balance totals with the last reconciliation, and test sign-in.
4. Only then point the web host at the restored project.

## Rollback limits
Migrations have no down scripts. Ledger, history and audit tables are append-only, so a wrong import is corrected with
adjusting entries, not deletion. Restoring a backup loses everything entered after it. Redeploying older code does not
undo a migration.

## Rotating credentials
- `SUPABASE_SERVICE_ROLE_KEY`: issue a new key, update the host, redeploy, revoke the old one.
- `SESSION_SECRET`: replace and redeploy; everyone is signed out.
- Database password and dashboard access: rotate when anyone with access leaves.

## Emergency administrator recovery
- **Lost password:** reset that user in the Supabase dashboard or with the auth admin API, or create a new administrator
  with `npm run admin:create` and suspend the old one.
- **Lost authenticator:** delete the factor with the auth admin API (`auth.admin.mfa.deleteFactor`), then re-enrol.
- **Nobody can pass two-step sign-in:** as `postgres`, run
  `update app_settings set value = 'false' where key = 'require_admin_mfa';`, fix the accounts, and switch it on again.

Record who did it, when and why; changes made directly in the database are not in the application's audit log.
