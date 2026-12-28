# Test evidence

All of this was run locally on 28 December 2026 against throwaway databases with fictional data. **None of it is
a test of the hosted site.**

## Results, 28 December 2026
| Check | Result |
|---|---|
| Type check, lint, production build | clean |
| Unit tests | 51 passed |
| Staging after migrations 0031 to 0035 | records unchanged; new functions match a local build; Accounts restriction checked (rolled back) |
| Database permission and workflow tests | 325 passed |
| Concurrency | 8 passed |
| Browser tests | 54 in the full run: 53 passed, 1 failed because the test browser ran out of memory in the public accessibility audit. That test passed when run alone |

## Hosted public site (production branch, not this pull request)
PageSpeed Insights for https://hydccs.vercel.app/, one run each, 27 December 2026 20:00 UTC, lab data only (no
real-user data):

| | Performance | Accessibility | Best practices | SEO | FCP | LCP | TBT | CLS | Speed index |
|---|---|---|---|---|---|---|---|---|---|
| Mobile (slow 4G) | 100 | 100 | 100 | 100 | 0.9 s | 1.8 s | 20 ms | 0.001 | 1.2 s |
| Desktop | 100 | 100 | 100 | 100 | 0.2 s | 0.4 s | 0 ms | 0.001 | 0.5 s |

Signed-in pages and the staging database were not load tested.

## Concurrency (`npm run test:concurrency`): 8 of 8 passed
Same request twice; same reference twice; two approvers of one voucher; two withdrawals against one balance; one
claim paid twice; one loan disbursed twice; one bank line matched twice; a batch with a bad line.
Not covered: simultaneous imports, repayments, member edits, network failure and reader retries.

## Speed (`npm run test:performance`): 10,034 members, 720,010 ledger entries, one test machine
| Operation | Median |
|---|---|
| Member directory / search | 27 ms / 17 ms |
| One member's statement | 7 ms |
| Trial balance (few journals in this dataset) | 4 ms |
| Management dashboard, before migration 0035 | 1.8 s |
| Management dashboard, after (identical figures) | 0.31 to 0.34 s |
| Check / save a 5,000-line batch | 4.1 s / 4.3 s |
| Approve and post a 5,000-line batch | 0.8 s |

These time the database only, not page loads or many users at once. Supabase's default time limit for a signed-in
request is a few seconds, so **try a full-size batch on staging** before relying on 5,000 lines.

## Restore drill
`pg_dump` (7.2 MB) restored into a separate local database. Members, ledger entries and total,
vouchers, voucher line total, journal debit and credit, loan principal, audit entries, access policies and
function count all matched. This does **not** show that a Supabase backup, the sign-in identities or stored files
can be restored.
