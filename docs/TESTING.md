# Test results (22 December 2026)

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | Passed |
| Lint | `npm run lint` | Passed, no warnings |
| Unit tests | `npm test` | 20 passed |
| Production build | `npm run build` | Passed |
| End-to-end, Chromium, demo mode | `npm run test:e2e` | 18 passed |
| Database security, PostgreSQL 16 | `npm run test:rls` | 76 passed, 0 failed |
| Link and page crawl, 9 roles at 360 px | `npm run test:crawl` | 721 requests, 0 problems |
| Dependency audit | `npm audit` | 0 known vulnerabilities |

The end-to-end tests cover the write journeys through server actions (there is no separate integration suite):
corrections with second-officer approval, information requests, financial discrepancies, photographs, nominations,
member add and edit, Board and notice publication, file import, loan application, role limits and activation.

**Not tested:** a real Supabase project (including SMS and administrator password sign-in), the create-admin script,
a Vercel deployment, other browsers, physical devices, screen readers, load, and independent security testing.
