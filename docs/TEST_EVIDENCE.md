# Test evidence

All of this was run locally on 28 December 2026 against throwaway databases with fictional data. **None of it is
a test of the hosted site.**

## Concurrency (`npm run test:concurrency`): 8 of 8 passed
Same request twice; same reference twice; two approvers of one voucher; two withdrawals against one balance; one
claim paid twice; one loan disbursed twice; one bank line matched twice; a batch with a bad line.
Not covered: simultaneous imports, repayments, member edits, network failure and reader retries.

## Speed (`npm run test:performance`): 10,034 members, 720,007 ledger entries, one test machine
| Operation | Median |
|---|---|
| Member directory / search | 27 ms / 17 ms |
| One member's statement | 7 ms |
| Trial balance (few journals in this dataset) | 4 ms |
| Management dashboard | 1.8 s |
| Check / save a 5,000-line batch | 4.1 s / 4.3 s |
| Approve and post a 5,000-line batch | 0.8 s |

These time the database only, not page loads or many users at once. Supabase's default time limit for a signed-in
request is a few seconds, so **try a full-size batch on staging** before relying on 5,000 lines.

## Restore drill
`pg_dump` (7.1 MB, 0.8 s) restored into a separate local database (3.1 s). Members, ledger entries and total,
vouchers, voucher line total, journal debit and credit, loan principal, audit entries, access policies and
function count all matched. This does **not** show that a Supabase backup, the sign-in identities or stored files
can be restored.
