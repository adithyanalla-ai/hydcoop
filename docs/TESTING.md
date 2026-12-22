# Test execution summary (22 December 2026)

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | Passed |
| Lint | `npm run lint` | Passed, no warnings |
| Unit tests | `npm test` | 23 passed |
| Production build | `npm run build` | Passed |
| End-to-end (Chromium) | `npm run test:e2e` | 17 passed |
| Database isolation, PostgreSQL 16 | `npm run test:rls` | 20 passed, 0 failed |
| Runtime dependency audit | `npm audit --omit=dev` | 0 known vulnerabilities |
| Page crawl at 320, 390, 768, 1366 px | `node scripts/shots.mjs` | No overflow; 202 links checked, none dead |

The crawl needs `AUTH_IP_LIMIT=1000 OTP_LIMIT=100 npx next start -p 3100` running.
Server actions are covered through the end-to-end tests; there is no separate integration suite.

**Not tested:** a real Supabase project, Vercel deployment, other browsers, physical devices, screen readers,
load, and independent security testing. The fix that withdraws public access to a file when its content is edited has no
dedicated automated test.
