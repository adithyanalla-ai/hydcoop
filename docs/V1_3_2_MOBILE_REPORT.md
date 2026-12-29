# HydCoop V1.3.2: mobile alignment, responsive corrections and visual QA

29 December 2026. All checks below ran in **desktop Chromium emulating phone sizes**. No physical phone,
no Safari or WebKit, and not the hosted Preview (it is behind Vercel sign-in).

## Versions

- Production: `60654eb` (merge of pull request 21, V1.3.1). The live site shows V1.3.1 features, so the
  deployment is neither outdated nor cached.
- Corrected: the head of `feature/hydcoop-v1-2-complete-launch` in this pull request.

## Root cause

The shared section header kept its side link on one line and never let it shrink. On a phone the heading
was squeezed until long words ran underneath the link. The old tests only checked that the page did not
scroll sideways, which this fault never does. It was an incomplete V1.3.1 fix, not a deployment problem.

## What changed

- Section headers: the side link moves below the heading when both do not fit (every page that uses them).
- Home page order: quick services, About, member resources, loans and savings, then member assistance last.
- Cards and tiles use as many columns as fit, one when two would be cramped. Amounts no longer split.
- Loan schemes on phones: the scheme name has its own line above rate, limit and months.
- Header logo larger at 360–399px; hero buttons fit on one line at 360px.
- Filters, dashboard figures, chart labels, statement buttons, nominee rows and application steps fit 320px.
- No database migration. Calculations, permissions and approval steps are unchanged.

## Verified

- Public, member and administrator pages in English, Telugu and Hindi at 320, 360, 375, 390, 393, 412,
  414, 430, 480, 768, 1024, 1280, 1440 and 1920px: no overlapping, spilling or mid-word breaks found.
- Landscape (640×360, 740×360, 932×430) on the home, services, board and sign-in pages.
- Open navigation menus in all three languages at 320px; photograph changes on a phone size without the
  headline moving.
- These are now permanent tests: `tests/e2e/visual.spec.ts` with `tests/e2e/overlap.ts`.
- Home page read top to bottom at 360px in English and Telugu.

## Test results

Type check, lint and production build pass. Unit 51/51, database permission 342/342, concurrency 8/8,
performance and local backup-restore totals match. Browser suite: 84 of 85 passed. The one failure, a
glossary pop-up not opening, passed 4 of 4 when re-run; it is intermittent and was also seen before these
changes. Accessibility: the existing automated audit of public, member and administrator pages passed.
It is not a manual screen-reader check.

## Screenshots (`docs/screenshots/v132/`)

`compare-resources-360.jpg` shows the overlap and its fix side by side. `before-*` is the code now in Production and `after-*` is this branch, both run locally with fictional
demonstration data. They are not captures of the hosted sites.

## Remaining

- Text enlarged to 130%: a few single long words split in narrow places (membership application at 320px;
  member profile labels, some member page titles and two Telugu labels). 200% text was not re-tested.
- Some demonstration content (welfare text, loan scheme names, notice types) is English in Telugu and Hindi.
  It is stored content, not interface wording.
- On the narrowest phones a long announcement is cut at the screen edge until it scrolls.
- Your Android screenshot was not received, so it has not been reproduced or compared.

## Deploying

Review the Preview, then merge the pull request. Vercel deploys the default branch by itself. There is no
database step. To undo, use Vercel's Instant Rollback to the `60654eb` deployment.
