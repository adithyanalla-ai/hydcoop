# Staff and administrator operating guide

Every change to money or to a member's record is prepared by one officer and approved by a second. No password
is ever shown again after it is issued, and nobody can view an existing password.

| Task | Who | Steps |
|---|---|---|
| 1. Sign in | All officers | `/admin/login`, username or email and password; then the two-step code if required |
| 2. Forgot administrator password | The officer | **Forgot your password?** on the sign-in page. Needs email set up |
| 3. Give a member access | Staff, manager | Member Accounts → verify identity → **Create access for selected** → hand over each temporary password privately |
| 4. Reset a member's password | Staff, manager | Member Accounts → record how identity was checked → **Reset password** |
| 5. Create an officer | Holder of the server key | `scripts/create-admin.mjs`; the password is typed at a hidden prompt |
| 6. Change officer roles | System administrator | User Management → **Save roles** |
| 7. New membership | Staff, then manager | Membership Applications → **Record application** → verify → approve |
| 8. Change a member's record | Staff, then manager | Members → open the member → **Save changes**; sensitive changes wait for approval |
| 9. Nominees | Staff, then manager | Nominees → **Approve** or **Decline** |
| 10. Scan a form or voucher | Staff, accounts | Document Digitisation → upload → compare every field with the scan → **Save draft**, then create the record or propose the voucher |
| 11. Post salary recoveries | Accounts, then manager | Posting and approvals → **Check without saving** → **Send for approval** → manager approves |
| 12. Disburse a sanctioned loan | Accounts, then manager | Loans → enter payment mode and reference → **Send for approval**. The sanctioning officer cannot disburse |
| 13. Welfare or retirement claim | Staff, manager, accounts | Claims and settlements → verify → sanction → **Record payment** → approve the voucher |
| 14. Reverse a wrong entry | Accounts, then manager | Posting and approvals → open the posted entry → request reversal with a reason. Entries are never deleted |
| 15. Import a file | Accounts, then manager | Data Imports → check → **Send for approval** → a second officer approves → compare the result totals (MIGRATION_GUIDE.md) |
| 16. Reconcile the bank | Accounts | Reconciliation → **Import** → **Match** or **Record exception**. Never post a balancing entry to force agreement |
| 17. Approve above a configured amount | Each named officer or committee member | Approvals → open the queue → approve your stage. A different person takes each stage |
| 18. Add a bank account | Accounts, then manager | Accounting → Bank accounts → save; a second officer approves |
| 19. Refused upload | Manager | Documents → Refused uploads. Ask the sender for a clean copy; do not open the refused file |
| 20. Send queued email | System administrator | Website settings → Email → send test, then **Send queued** |
| 21. Books and year end | Accounts, manager | Accounting → journals and mappings; Books and registers → export; **Close year** only after sign-off |
| 22. Member correction request | Staff, then a different officer | Corrections → check the proof → **Verify** → approve or refuse each item. Money figures cannot be changed here |
| 23. Announcements | Content editor, then publisher | Announcements → save → publish |

## Daily and monthly routine
- Daily: clear Approvals, Corrections, Grievances and Refused uploads; check that no queued email is stuck.
- Monthly: record demands, post salary recoveries, reconcile each bank account, export the trial balance, lock the month.
- Monthly: review officer roles and remove anyone who has left.

Publishing photographs and notices: Homepage Media and Website Management. Publish nothing showing private data.
