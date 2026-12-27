# Email delivery and administrator password recovery

## What the software does
- `/admin/forgot` accepts a registered email. The reply is identical whether or not the address is known.
- The server sends a link only to accounts holding an administrator role, at most 3 per address and 10 per
  source in 15 minutes. Requests and password changes are written to the audit log.
- Supabase Auth creates, expires and consumes the link. Opening the page does not use it; submitting a valid
  new password does. All earlier sessions are then ended. Two-step sign-in still applies at the next sign-in.
- Members have no real email address on their identity, so they cannot use this. The Society office issues
  them a new temporary password.

## Configuration needed (owner, in the Supabase dashboard, per environment)
1. Authentication → Emails → SMTP settings: a mail service approved by the Society (host, port, user,
   password, sender). Enter these in Supabase only; never in this repository or in chat. Supabase's built-in
   mail sends only a few messages to the project team and is not for real use.
2. Authentication → Emails → "Reset password" template, set the link to
   `{{ .SiteURL }}/admin/reset?token_hash={{ .TokenHash }}`
3. Authentication → URL configuration → Site URL: the address of that environment.
4. Set the link expiry (Authentication → Providers → Email) to one hour or less.
5. In Vercel, `NEXT_PUBLIC_SITE_URL` must match, and `SUPABASE_SERVICE_ROLE_KEY` must be set.
6. Each administrator account needs a real email address they control.

## Verification after configuration
Request a link for a test administrator, use it once, confirm the old password fails and the link cannot be
reused. Until this has been done on the hosted site, recovery is **not** verified there.

## Member and applicant email (sent by this application)
Sent for: online account created, password changed, access changed, membership application status changed, and
new member notifications. Messages are generic. They carry no amount, balance, password, link token or document.
Nothing is queued until an administrator ticks **Settings → Email notifications → Send email notifications**.
Addresses are the email on the member or application record; they are not verified by the applicant, so confirm
them at the office. No message is sent when a public application is submitted, only when its status changes.

### Exact configuration needed (owner, per environment, in Vercel → Settings → Environment Variables)
| Variable | Value |
|---|---|
| `SMTP_HOST` | server name from the mail provider the Society approves |
| `SMTP_PORT` | `587` (STARTTLS, default) or `465` |
| `SMTP_USER` | SMTP user name from the provider |
| `SMTP_PASSWORD` | SMTP password or app password; mark it Sensitive |
| `SMTP_FROM` | sender, for example `Society name <no-reply@your-domain>` on a domain the Society controls |
| `SUPABASE_SERVICE_ROLE_KEY` | already needed for accounts |
| `NEXT_PUBLIC_SITE_URL` | the environment's address, printed in each message |
| `CRON_SECRET` | optional, 16+ random characters; opens the retry endpoint `GET /api/cron/mail` |

With the provider, also publish the SPF and DKIM records it gives for the sender's domain. Never paste any of
these values into chat or the repository. Redeploy after changing variables.

### Test
1. Settings → **Send a test to my address**. It goes only to the signed-in officer's own sign-in email.
2. Tick **Send email notifications**, make one change on a fictional staging member who has an inbox you control,
   and confirm arrival.
3. A failed message stays queued and is tried again, up to five times. Messages are sent after the action that
   caused them; **Send waiting messages** or a scheduled call to the retry endpoint sends the rest.

**Status:** the queue rules are covered by database tests. Delivery through a real mail server has **not** been
tested: no SMTP account exists yet.
