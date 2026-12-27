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

## Other email
Account activation, status updates and security notices appear as in-portal notifications only. No separate
mail sender is built: it needs an approved provider and verified member email addresses.
