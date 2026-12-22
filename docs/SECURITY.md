# Security verification report (22 December 2026)

This is the developer's own testing. It is **not** an independent review, certification or compliance statement.

## Controls and how they were checked
| Control | Checked by |
|---|---|
| Members read only their own records; no direct writes by browser roles | database tests with two members, PostgreSQL 16 |
| Admin permissions enforced in database functions, not only in menus | database and browser tests |
| Supabase-style default grants do not open tables or functions | test stand-in now applies those grants |
| Server-only sign-in functions unreachable from a browser session | database tests |
| Required two-step sign-in blocks a password-only admin session | database tests with simulated token claims |
| No self-approval of corrections, imports or publications | database tests |
| Lock-out, ended sessions, forced password change | database and browser tests, demo mode |
| Exports omit mobile, address, birth date and bank details, and are audited | database and browser tests |
| CSV formula injection neutralised | unit tests |
| Service-role key used only in a server module | code inspection |

## Not verified
- Anything on a real Supabase project: Auth, the data API, storage policies and signed links, two-step enrolment.
- Penetration testing, dependency review beyond `npm audit`, load testing, backup restore.

## Known weaknesses
- Five wrong attempts lock an employee code for 15 minutes, so someone who knows a code can lock it on purpose.
- An officer who can reset passwords can sign in as that member. Resets are audited; review them.
- An administrator who has not yet enrolled two-step sign-in can have it enrolled by anyone holding the password.
- The per-address limit trusts `x-forwarded-for` from the host. Behind any other proxy, confirm it cannot be forged.
- The in-memory rate limit applies to each server instance separately.
- Uploads are checked by file signature and size, not scanned for malware.
