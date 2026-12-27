# Launch checklists

Public informational launch and financial operation are separate decisions.

## A. Public information site
- [ ] Society approves names, photographs, history, address, schemes and notices
- [ ] No demonstration mode, demo passwords or fictional figures on the public address
- [ ] Telugu and Hindi read by native speakers
- [ ] Phone, tablet and desktop check after deployment

## B. Deployment
- [ ] Separate Supabase projects for staging and production; separate keys
- [ ] Vercel variables set per environment (PRODUCTION.md); `APP_MODE=production`
- [ ] Server key and session secret never in the repository or browser
- [ ] Explicit written approval to deploy and to leave informational mode

## C. Migration
- [ ] Back up first and confirm the backup opens
- [ ] Apply `supabase/migrations` in number order, each once, then `supabase/seed/reference.sql`
- [ ] Run `supabase/verify.sql`; never run `supabase/tests/*` or demo seed files
- [ ] Record what was applied. There are no down scripts

## D. Security
- [ ] Public sign-up disabled; leaked-password protection on; all buckets private
- [ ] Two-step sign-in required for officers
- [ ] Named officers only; no shared accounts; at least two approvers
- [ ] SMTP and recovery link verified (EMAIL_AND_RECOVERY.md)
- [ ] Malware scanning and shared rate limiting decided
- [ ] Independent security, privacy and legal review

## E. Reconciliation (before members see figures)
- [ ] Member count equals the source
- [ ] Share, thrift, voluntary, MBF and loan totals equal the source on the cut-over date
- [ ] Trial balance agrees; bank balance explained line by line
- [ ] Every import exception settled; signed by the accounts officer and manager

## F. Backup
- [ ] Automatic database backups on; storage files copied separately
- [ ] One restore rehearsed on a hosted project, with totals compared

## G. Pilot
- [ ] A few officers and consenting members, one payroll cycle, run beside Smart CBS
- [ ] Daily comparison; written criteria to continue or stop

## H. Rollback
- [ ] Previous deployment identified in Vercel
- [ ] Database: restore into a new project and repoint; agree how entries made since are re-entered
- [ ] Smart CBS stays the system of record until sign-off
