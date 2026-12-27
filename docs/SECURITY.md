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
| New members need a recorded office verification and a different approver | database constraint and tests, browser tests |
| Online applications can be submitted only through the server, limited per address | database tests (limit itself not load tested) |
| Application scans are hidden from website editors and other administrators | database tests |
| Register entries cannot be edited or deleted from the application | database tests |
| Migrations work without Supabase's old default table grants | local run with the grants removed |
| Service-role key used only in a server module | code inspection |

## Not verified
- Anything on a real Supabase project: Auth, the data API, storage policies and signed links, two-step enrolment.
- Penetration testing, dependency review beyond `npm audit`, load testing, backup restore.

## Known weaknesses
- The verification checklist records what an officer says they saw; it cannot prove the applicant attended.
- Existing-member imports create members without an application, approved by a second officer.
- Online applications can be used to send junk; there is no CAPTCHA.
- Five wrong attempts lock an employee code for 15 minutes, so someone who knows a code can lock it on purpose.
- An officer who can reset passwords can sign in as that member. Resets are audited; review them.
- An administrator who has not yet enrolled two-step sign-in can have it enrolled by anyone holding the password.
- The per-address limit trusts `x-forwarded-for` from the host. Behind any other proxy, confirm it cannot be forged.
- The in-memory rate limit applies to each server instance separately.
- Uploads get signature, size and structural checks; virus scanning needs a ClamAV daemon, which is not configured.

## Changes of 28 December 2026 (on staging since 28 December)
| Control | Checked by |
|---|---|
| Accounts role cannot read nominees, member photographs or documents, or applications; only financial scans | database tests |
| Files with scripts, launch actions, embedded files or encryption, and the EICAR test file, are refused and recorded | unit and database tests (the scanner client against a stand-in) |
| Staged approvals need a different officer at each stage, never the preparer | database and concurrency tests |
| A bank account needs a second officer; statements match only transactions of the same account | database tests |
| Queued mail holds no amounts or passwords and is closed to browser roles | database tests |

The Accounts restriction was also checked on staging in a rolled-back transaction. The production database has not been changed.
