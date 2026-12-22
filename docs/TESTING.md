# Test results (22 December 2026)

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | Passed |
| Lint | `npm run lint` | Passed, no warnings |
| Unit tests | `npm test` | 23 passed |
| Production build | `npm run build` | Passed |
| End-to-end, Chromium, demo mode | `npm run test:e2e` | 35 passed |
| Database security, PostgreSQL 16 | `npm run test:rls` | 135 passed, 0 failed |
| Link and page crawl, 9 roles at 360 px | `npm run test:crawl` | 869 requests; 1 problem, the intermittent hydration error below (on `/member/statements`) |
| Database types | `npm run types -- --check` | Up to date |
| Dependency audit | `npm audit` | 0 known vulnerabilities |

**Intermittent hydration error.** Over several crawls, some runs had no problems and some had one React error #418 on a
different page each time. The page still renders. The previous version shows it too (1 in 60 loads of the statements
page), so it did not arrive with this change; its cause has not been found.

There is no separate integration or API contract suite. The end-to-end tests exercise server actions against the real migrations:
valid and wrong credentials, leading-zero codes, lock-out, first sign-in restrictions, password change and ended
sessions, sign-out, suspension, provisioning and verified reset, role limits, member isolation, no demo accounts in
production mode, English and Telugu sign-in, illustration loading and proportions at 320, 375, 390, 768, 1024, 1440 and
1920 px, and the earlier grievance, nomination, import, publication and loan journeys.

**Not tested:** a real Supabase project (sign-in, provisioning, password reset, session ending, idle timeout,
two-step enrolment, storage), backup restore, the
create-admin script, the Vercel deployment, other browsers, physical phones and their keyboards, screen readers, load,
and independent security testing.
