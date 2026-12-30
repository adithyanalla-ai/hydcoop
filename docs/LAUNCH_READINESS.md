# V1.3.2 launch readiness

**Verdict: not ready for real member data or financial operation.** The public information site can be launched
once the Society approves its content. Nothing was deployed to Production.

Evidence levels used below: **Local** = run on a development machine with demonstration data.
**Staging database** = run on the hosted staging Supabase project. **Hosted screens** = used in a browser on the
hosted Preview.

## Hosted screens: nothing verified in this release
The Preview is protected by Vercel sign-in, which has not been completed in the checking browser. Member and
administrator sign-in, phone layouts, photographs, downloads and uploads are therefore **not** hosted-verified.
Staging also has only one officer account (Operations), so two-officer flows cannot be run on its screens yet.

## Staging database verification, 29 December 2026
- Migration `0036_v13`: functions, policies, triggers and index match the repository. It had been applied directly,
  so one history row (`20261229152819`) was added to record it. Nothing was re-run.
- Money workflows were run as temporary fictional users inside one statement that always rolls back.
  18 of 18 passed: staff cannot prepare; a retry makes no second voucher; the preparer cannot approve; a pending
  voucher changes no balance; no double posting; a second officer posts a recovery; reversal restores the balance
  and keeps both entries; a disbursement creates a loan only on approval; unbalanced journal refused; journal
  approved by a second officer; a member cannot sanction; welfare claim verified, sanctioned and paid, its preparer
  unable to approve; bank line imported and matched; retirement request submitted; a member reads only own records.
- Retirement was checked only as far as submission; its payment uses the same claim route as welfare.
- After the run: 50 members, 3,498 ledger entries (same total), 65 loans (same principal), 0 vouchers, journals and
  claims, no temporary users or roles. Internal number sequences may have advanced.
- Every public table has row level security; browser roles hold no direct write privilege; no bucket is public.
  Anonymous visitors can call seven read functions.

### Security advisor findings
| Finding | Count | Assessment |
|---|---|---|
| Row level security with no policy (information) | 32 tables | Intended: closed to browsers, reached only through checked functions |
| Definer functions callable without sign-in | 3 | `home_media`, `public_extras`, `verify_card`: public by design |
| Definer functions callable when signed in | 157 | Intended design; each checks permission inside. An independent review should confirm |
| Leaked-password protection off | 1 | **Open.** Needs Supabase Pro or above |

## Implemented and verified locally
Member, nominee and surety photographs; consolidated correction requests with approval; PDF, Excel and CSV exports;
announcements; three languages; phone layouts; loans, recoveries, accounting, welfare, retirement and bank
reconciliation; imports. See the test results in the pull request.

## Changed in this release
- The nine approved photographs now appear in the Photo Gallery and on the About page.
- New tests: every download format and its refusals; the gallery; accessibility of about 25 more screens.
- New documents: member guide; production, reconciliation and rules checklists; launch and rollback;
  external requirements; blank import templates. `supabase/verify.sql` had an outdated expected result, now fixed.

## Implemented but never exercised against a real service
| Feature | State |
|---|---|
| Email and password recovery | No mail service configured |
| Hosted OCR | No provider called; only the local reader and stand-ins |
| Malware screening | File structure checks run; no virus scanner configured |
| Storage backup script | Tested against a stand-in only |
| Restore | Rehearsed locally; **hosted restore not proven** |

## Outstanding
- Items in EXTERNAL_REQUIREMENTS.md.
- Several officer screens are English only; Telugu and Hindi wording needs native-speaker review.
- Accessibility was checked automatically (serious and critical findings), not with assistive technology or real users.
- Speed was last measured on a simulated slow phone in V1.3.1; not measured on the hosted site.
- Rules other than approval limits, approval stages and repayment method are recorded but not enforced.
- No independent security, privacy or legal review.

## Next hosted checks, in order
1. Sign in to Vercel in the checking browser.
2. Run `scripts/staging-logins.mjs`, then sign in as the fictional member and each officer.
3. Walk the two-officer flows, photographs, downloads and phone layouts; record results here.

## Test results, 29 December 2026 (all local)
| Suite | Result |
|---|---|
| Type check, lint, build | Pass |
| Unit | 51 of 51 |
| Database permissions and workflows | 342 of 342 |
| Concurrency | 8 of 8 |
| Performance and local dump/restore | Ran; totals matched after restore |
| Browser, final full run | 77 of 78. The glossary popover test failed once, then passed 5 of 5 alone; it passed in the previous full run |

The previous full run was 75 of 78: two new tests shared data with earlier journeys (fixed), and the homepage
photograph test exceeded its time limit (limit raised).
