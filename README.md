# City Police Co-operative Credit Society Ltd., Hyderabad
**One Society. One Account. Every Service.**

Three experiences in one Next.js application: the public website, the Member Dashboard and the Admin Dashboard.

> **Status:** runs as a demonstration on synthetic data. The Supabase (production) path is implemented but has **not been
> run against a real Supabase project**. Read [docs/PRODUCTION.md](docs/PRODUCTION.md) before using real data.

## Run locally
Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local      # set SESSION_SECRET: openssl rand -hex 32
npm run dev                     # http://localhost:3000
```

Demo mode needs no database: it runs the same migrations in an embedded PostgreSQL held in memory.

## Demo sign-in
Demo mode only, on fictional data. The password is `Password@` followed by the employee code or username, for example
`Password@EMP-D5200`. Real accounts never get predictable passwords. Data resets when the server restarts.

| Who | Page | Sign in as | For |
|---|---|---|---|
| Member (DEMO-0001) | /member/login | `EMP-D5200` | Serving, two active loans |
| Member (DEMO-0002) | /member/login | `EMP-D5201` | Serving |
| Member (DEMO-0003) | /member/login | `EMP-D5202` | First sign-in: must replace the password |
| Member (DEMO-0004) | /member/login | `EMP-D5203` | Retired |
| Member (DEMO-0005) | /member/login | `004512` | Employee code with leading zeroes |
| Member (DEMO-0006) | /member/login | `EMP-D5205` | Suspended account |
| Operations | /admin/login | `staff` | Requests, members, nominees, member accounts |
| Accounts | /admin/login | `accounts` | Imports, loans, reports |
| Approving authority | /admin/login | `manager` | Second-officer approvals, publication, member accounts |
| Content | /admin/login | `content` | Website and Board drafts |
| Committee | /admin/login | `committee` | Reports only |
| System administrator | /admin/login | `admin` | Users, settings, audit |

`DEMO-000N` is the society number, which is not a sign-in name.

Walk-through: as `EMP-D5200`, raise an *Address Correction*; start the review as `staff`; approve it as `manager`.

## Commands
| Command | Purpose |
|---|---|
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` / `npm run typecheck` | Static checks |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests; run `npm run build` and `npx playwright install chromium` first |
| `npm run test:rls` | Database security tests; needs local PostgreSQL 16 binaries |
| `npm run test:crawl` | Follows every link as each role; needs a demo server on port 3100 with `AUTH_IP_LIMIT=1000` |
| `npm run admin:create` | Creates an administrator in a Supabase project |

## Documents
- [docs/PLAN.md](docs/PLAN.md): routes, data model, what changed in this revision
- [docs/PRODUCTION.md](docs/PRODUCTION.md): Supabase setup, Smart CBS requirements, remaining work
- [docs/TESTING.md](docs/TESTING.md): what was run, results, what was not tested

Staging: `docs/STAGING.md` · Setup: `docs/SETUP.md` · Backup: `docs/BACKUP-AND-RECOVERY.md` · Security: `docs/SECURITY.md` ·
Open items: `docs/DEPENDENCIES.md`. Regenerate database types with `npm run types`.

## Illustrations
The supplied artwork is in `public/images/hydcoop/`, listed by name in `src/lib/assets.ts`. To rebuild it from new
originals: `python3 scripts/build-images.py <folder of PNGs>` (needs Pillow).
