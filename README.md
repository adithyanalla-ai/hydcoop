# City Police Co-operative Credit Society Ltd., Hyderabad
**One Society. One Account. Every Service.**

Public website, member portal, staff operations, management and CMS in one Next.js application.

> **Status:** a working **demonstration build** on synthetic, in-memory data. It is not ready for real members or money.
> Read [docs/PRODUCTION.md](docs/PRODUCTION.md) before any deployment.

## Run locally
Needs Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local      # then set SESSION_SECRET: openssl rand -hex 32
npm run dev                     # http://localhost:3000
```

## Demo sign-in
No passwords and no SMS: the one-time code is shown on screen (demo mode only). Data resets when the server restarts.

| Who | Page | Enter | Can do |
|---|---|---|---|
| Member | /login | `DEMO-0001` (also 0002, 0004, 0005, 0006) | Own accounts, loans, requests |
| First-time member | /activate | `DEMO-0003`, date of birth 3 Sep 1995, last four `0003` | Activate, then sign in |
| Staff | /staff-login | `staff` | Verify requests, process loans |
| Accounts | /staff-login | `accounts` | Stage imports, demand, reports |
| Manager | /staff-login | `manager` | Approve, authorise imports, publish content |
| Committee | /staff-login | `committee` | Aggregate dashboard and reports |
| Content admin | /staff-login | `content` | Draft public content |
| System admin | /staff-login | `admin` | Roles, directory permissions, audit |

Maker-checker walk-through: as a member, request an address correction; verify it as `staff`; approve it as `manager`.
A sample import file is at `public/sample-import.csv`.

## Commands
| Command | Purpose |
|---|---|
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` / `npm run typecheck` | Static checks |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests; run `npm run build` and `npx playwright install chromium` first |
| `npm run test:rls` | Database isolation tests; needs local PostgreSQL 16 binaries |

## Documents
- [docs/PLAN.md](docs/PLAN.md): implementation plan, information architecture, routes, database model
- [docs/PRODUCTION.md](docs/PRODUCTION.md): Vercel, configuration checklist, security assumptions, outstanding work
- [docs/TESTING.md](docs/TESTING.md): what was run and the results
