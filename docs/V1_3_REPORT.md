# HydCoop V1.3: final report

Branch `feature/hydcoop-v1-2-complete-launch`. Not merged; Production not touched.

## 1. Completed functionality
- **Member dashboard:** announcements, compact identity card, then active loans (account number, progress, latest recovery, expected completion only where a disbursal exists), savings, demand, transactions, quick services, nominees and sureties, pending items.
- **Broken photographs:** the storage read rule compared a file's path with its name, so no private file could open on Supabase. Fixed in migration 0036. Screens now fall back to initials.
- **Surety photographs:** on loan details, Surety Details and the office surety list, taken from the member record, within the existing permissions.
- **Announcements:** scrolling bar with pause; office screen with draft, approval, publication, dates, audience, order, link, on/off.
- **About the Society, Board, Former Committees, navigation:** editorial About page with office editor; configurable leadership tiers; menu regrouped with Membership under Member Services.
- **Gallery:** albums, categories, full-screen viewer (keyboard and swipe), captions and order in the office.
- **Corrections:** one request for several details, one reference, field-level decisions; the verifying and approving officers must differ.
- **Amounts:** rupee figures no longer break mid-number.
- **Languages:** English, Telugu and Hindi for the new text.

## 2. Verification (local demonstration build, not hosted)
| Check | Result |
|---|---|
| Type check, lint, production build | pass |
| Unit tests | 51 passed |
| Database permission tests | 342 passed |
| Concurrency tests | 8 passed |
| Browser tests | 58 of 59 passed in the last full run. "No sideways scrolling" exceeded its 240 s limit in that run and passed alone in 39 s. An earlier run had a different single timeout (homepage photographs), which also passed alone. |

New V1.3 screens were checked for sideways scrolling and wrapped amounts at 320, 375, 390, 768, 1024, 1280, 1440 and 1920 px in English, and at 320 and 1280 px in Telugu and Hindi.

**Hosted staging verification has not been done.** It needs migration 0036 on staging and a signed-in session.

## 3. Database migrations
`supabase/migrations/0036_v13.sql`, applied to no hosted database. It adds three correction tables, board tier/unit/former columns and functions, and replaces the storage read policy. It does not change balances or transactions. Apply to staging only after approval.

## 4. Screenshots
`docs/screenshots/v13/`, desktop and mobile, fictional data.

## 5. External services and credentials
No new service or environment variable.

## 6. Official content and approvals needed
- Approval to publish the nine homepage photographs in the Gallery and About page (then set `GALLERY_APPROVED = true` in `src/lib/society-photos.ts`).
- About page: history, milestones, establishment year, registration number, address, jurisdiction, membership figures, office hours, contacts. The default general wording needs Society approval.
- Board names, designations, hierarchy, photographs and tenures.
- Definitions of share capital, thrift, MBF and related terms.
- Native-speaker review of Telugu and Hindi.

## 7. Remaining launch blockers
- Migration 0036 and hosted verification on staging, including that photographs open.
- The official content above.
- Earlier blockers in `LAUNCH_CHECKLISTS.md` (real data reconciliation, email, restore drill, security review) are unchanged by this work.

## Known limitation
A published announcement that is switched off or not yet started is hidden on the site, but its text can still be read through the public data API. Keep drafts unpublished until the text may be seen.
