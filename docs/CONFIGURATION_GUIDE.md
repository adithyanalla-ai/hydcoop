# Society configuration guide

Nothing below is assumed by the software. Until an item is supplied and entered, the related calculation or
limit stays off, or is marked test-only.

Entered under **Rules and limits**: one officer proposes, a second approves and ticks "Confirmed by the Society".

| Input needed | Format | Module | Who approves | Status |
|---|---|---|---|---|
| Loan sanction limit | rupees, effective date, resolution number | Loans | Board | Awaiting |
| Claim sanction limit | rupees, effective date | Welfare and retirement | Board | Awaiting |
| Payment approval limit | rupees, effective date | Vouchers | Board | Awaiting |
| May a sanctioning officer also pay? | allowed / not allowed (default not) | Claims | Board | Awaiting |
| Loan repayment method | equal principal or reducing balance | Schedules, overdue | Board | Awaiting |
| Interest calculation (day count, rounding, penal) | written rule | Loans | Board, auditor | Awaiting; not implemented until supplied |
| Share, thrift, MBF rules | written rule | Member accounts | Board | Awaiting; recorded for reference |
| Recovery allocation order when salary recovery is short | ordered list | Payroll recovery | Board | Awaiting |
| Surety eligibility and release | written rule | Sureties | Board | Awaiting |
| Welfare, scholarship, family, retirement eligibility and amounts | written rule | Claims | Board | Awaiting |

| Approval stages above given amounts (officer or committee) | up to four: amount and who | Vouchers, journals | Board | Awaiting; none configured |

Other inputs

| Input | Where | Status |
|---|---|---|
| Chart of accounts with real codes | Accounting, or the Chart of accounts import | Awaiting; only test accounts exist |
| Debit and credit mapping for each transaction type | Accounting → Posting mappings (second officer approves) | Awaiting |
| Opening balances and cut-over date | Imports, then Accounting | Awaiting |
| Loan schemes: names, rates, tenures, limits, surety count | Website Management | Awaiting confirmation |
| Which account types allow withdrawal | database setting on account types | Awaiting |
| Retention period for documents and backups | policy; see BACKUP-AND-RECOVERY.md | Awaiting |
| Approved email service (SMTP) | Vercel environment variables and Supabase dashboard; see EMAIL_AND_RECOVERY.md | Awaiting |
| Approval to send documents to an external reader | see OCR.md | Awaiting |
| Real Smart CBS exports, one per data type | MIGRATION_GUIDE.md | Awaiting |
| Society bank accounts (name, bank, last four digits, IFSC, ledger code) | Accounting → Bank accounts; second officer approves | Awaiting |
| Virus scanner | `CLAMAV_HOST`, `CLAMAV_PORT` (server only) | Awaiting; needs a ClamAV daemon reachable from the server, on a private network |

## Virus scanning
Every upload gets structural checks. With `CLAMAV_HOST` set, each file is also sent to that ClamAV daemon, and uploads
are refused if it cannot be reached. ClamAV's protocol is neither encrypted nor authenticated: do not expose the daemon
to the internet. Vercel cannot run it, so the Society needs a small server or an approved scanning service. Test on the
Preview with the harmless EICAR test file (it must be refused and listed under Documents → Refused uploads).
