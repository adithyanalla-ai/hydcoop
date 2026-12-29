# HydCoop V1.3.1: phone experience

Branch `feature/hydcoop-v1-2-complete-launch`. Not merged; Production not touched.

## 1. What changed
- **Public header and menu:** one row from 320 px with logo, language, member login and menu. The menu has collapsible sections, marks the current page and closes on a choice or Escape.
- **Homepage:** all nine photographs keep faces in frame at portrait and landscape phone sizes. Held sideways, the words sit beside the photograph so both buttons are on the first screen. The next slide downloads only after the page has loaded.
- **Announcements:** one line, pause and play, choose one to read it in full.
- **Public pages:** two-column Board cards and footer, one-line section links on About.
- **Member portal:** bottom bar with Home, Loans, Finances, Profile and More (every other service and sign out). It hides while the keyboard is up. Desktop keeps the sidebar.
- **Long screens:** loan facts, quick services, older transactions, correction field groups and secondary table columns open on request. No field was removed.
- **Admin:** drawer menu, two figures to a row, two-column filters, record details on request.
- **Touch targets:** small header, explanation, footer and link targets enlarged.
- No database change, no new environment variable, no change to permissions, approval rules or financial figures. Export routes are unchanged.

## 2. Verification (local demonstration build, not hosted)
| Check | Result |
|---|---|
| Type check, lint, production build | pass |
| Unit tests | 51 passed |
| Database permission tests | 342 passed |
| Concurrency tests | 8 passed |
| Database performance and local backup-restore test | ran, restored counts and totals matched |
| Browser tests (includes 12 new phone tests and desktop journeys) | 70 of 71 passed in the last full run. "No sideways scrolling at any supported width" exceeded its 240 s limit there and passed alone in 29 s; it did the same in V1.3. |

Widths checked for sideways scrolling: 320, 360, 390 and 430 px on the main public pages (English, Telugu, Hindi); member screens at 320 px in all three; homepage header at 320 to 1920 px. Phone accessibility scan (axe): no serious or critical findings on the main public, member and admin screens, the public menu and the More panel. This is an automated scan, not a test with a screen reader or a real device.

Simulated slow phone (1.6 Mbit/s, 300 ms delay, 4x slower processor, local server):

| Page | Main content shown | Layout shift | Transferred |
|---|---|---|---|
| Home | 1.9 s | 0.001 | 422 kB |
| Board | 1.0 s | 0 | 261 kB |
| Member login | 1.0 s | 0 | 268 kB |

An earlier home page reading of 6.6 s was taken on a just-started server; treat these as indicative only.

## 3. Migration 0036 on Hyd CCS staging
Checked read-only: the 16 functions, three tables, triggers, index, row security, grants and storage rules match the repository file. It is not listed in the Supabase migration history, so it was evidently run directly. Counts read: 50 members, 65 loans, 3,498 ledger entries, none created since 22 December.

## 4. Screenshots
`docs/screenshots/v131/`, fictional data.

## 5. Open items and launch blockers
- **Hosted Preview not verified.** It needs a signed-in Vercel session and staging sign-ins: widths, signed-in workflows, private photographs, exports.
- Not tried on a physical Android phone or iPhone, on browser zoom, or with a screen reader.
- The Gallery is empty until the Society approves publishing the nine photographs there (`GALLERY_APPROVED` in `src/lib/society-photos.ts`).
- Official content: About page facts, Board names and photographs, definitions of financial terms.
- Native-speaker review of Telugu and Hindi.
- Earlier blockers in `LAUNCH_CHECKLISTS.md` (real data reconciliation, email, restore drill, security review) are unchanged.
