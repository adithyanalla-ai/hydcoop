# Final launch and rollback procedures

Use with LAUNCH_CHECKLISTS.md. Public information and financial operation are launched separately.

## Launch 1: public information site
1. Society approves all published names, photographs, history, address, schemes and notices.
2. Confirm Production has no demonstration mode and no staging keys.
3. Owner approves in writing, then the pull request is merged by the owner.
4. Note the previous Production deployment in Vercel before the new one goes live.
5. Check on a phone and a computer: home, About, Board, Gallery, notices, all three languages.

## Launch 2: financial operation
1. PRODUCTION_CHECKLIST.md, RULES_CHECKLIST.md and EXTERNAL_REQUIREMENTS.md complete.
2. Restore drill passed on a hosted project.
3. Freeze entries in the source, export, import into Production, complete RECONCILIATION_CHECKLIST.md.
4. Pilot: a few officers and consenting members, one payroll cycle, beside Smart CBS, compared daily.
5. Written sign-off by the Society before members are told.

## Stop the launch if
- any total differs without explanation,
- a member can see another member's record,
- one person can both prepare and approve a transaction,
- sign-in or recovery fails for officers,
- a restore has not been proven.

## Rollback
| Problem | Action |
|---|---|
| Public page or screen fault | Vercel → Deployments → previous deployment → **Promote / Instant Rollback** |
| Wrong posting | Reverse it through Posting and approvals. Never delete |
| Wrong import | Stop entries, post adjustments, or restore (below) |
| Database damage or bad migration | Stop sign-ins, restore the backup into a **new** project, verify totals, repoint Vercel. Re-enter later work from vouchers |
| Suspected key exposure | Issue new keys, update Vercel, redeploy, revoke old ones, review the audit log |

Redeploying old code does not undo a migration; there are no down scripts.
