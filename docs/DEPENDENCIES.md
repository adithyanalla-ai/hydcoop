# Unresolved production dependencies and gaps

## Needed from the Society
- A Supabase project (test and production), hosting settings and a named owner for each.
- Sample exports from Smart CBS for every import category, with column meanings. Current templates are assumptions.
- Approved member data, real photographs, Board details, schemes, rates, welfare rules and website text.
- Who holds each admin role, who approves, and who signs off reconciliation.
- Confirmation of the emblem text ("SOCIETY LTTD.").
- Legal, privacy and security review.

## Not built
- A direct Smart CBS connection. Data arrives by file; no vendor API is documented.
- Document upload by online applicants (the office scans the originals), applicant status tracking and applicant messages.
- Scanned letters attached to inward and outward register entries.
- Loan disbursements in transaction history (none are recorded as transactions).
- Membership resignation or transfer workflow.
- SMS, e-mail or WhatsApp messages, and member notification preferences.
- Malware scanning, shared rate limiting, monitoring and alerts, automated backups.
- Full Telugu: the Admin Dashboard and PDFs are English only.

## Differences from the brief
- Table names follow the existing schema; the mapping is at the top of `supabase/migrations/0004_unified.sql`.
- Demo employee codes are those in the demo data (for example `EMP-D5200`); `DEMO-0001` is a society number.
