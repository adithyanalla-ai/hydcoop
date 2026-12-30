# What is needed from the Society or owner

One list of every credential, service, document and approval. Do not send secrets in chat or commit them;
type them into the Supabase or Vercel settings, or a hidden terminal prompt.

| # | Needed | Why | May cost | Blocks |
|---|---|---|---|---|
| 1 | Sign in to Vercel in the browser used for checking | The staging Preview is protected | No | Hosted screen verification |
| 2 | Run `node scripts/staging-logins.mjs <officer email>` | Creates test Accounts and Manager officers; resets one fictional member and your officer sign-in | No | Hosted sign-in and maker-checker checks |
| 3 | Mail service, `SMTP_*`, SPF and DKIM records, Supabase SMTP settings | Recovery and notification email | Likely | Password recovery, email |
| 4 | OCR provider, written data-handling approval, keys | Reading scanned forms | Yes | Hosted OCR |
| 5 | ClamAV server or approved scanning service (`CLAMAV_HOST`, `CLAMAV_PORT`) | Virus scanning; Vercel cannot run it | Likely | Malware screening |
| 6 | Supabase plan decision | Leaked-password protection needs Pro; backups depend on plan | Yes | Production security |
| 7 | Approval for a separate restore-drill project | Recovery is unproven until restored | Possibly | Backup sign-off |
| 8 | Production Supabase project and Vercel Production variables, with written approval | Live operation | Likely | Launch |
| 9 | One real Smart CBS export of each kind, with column meanings | Templates are assumptions until checked | No | Migration |
| 10 | Written Society rules (RULES_CHECKLIST.md) | Limits and calculations | No | Financial operation |
| 11 | Approved public names, photographs, history, address, notices | Publication | No | Public launch |
| 12 | Native-speaker review of Telugu and Hindi | Wording quality | Possibly | Public launch |
| 13 | Named officers with their own email addresses, at least two approvers | No shared accounts | No | Financial operation |
| 14 | Independent security, privacy and legal review | Not certified by anyone | Likely | Real member data |
| 15 | Domain name, and a decision on shared rate limiting and monitoring | Production operation | Likely | Launch |
