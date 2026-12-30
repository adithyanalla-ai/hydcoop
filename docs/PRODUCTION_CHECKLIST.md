# Production database configuration checklist

Nothing here has been done. Each step needs the owner's written approval. Never point Production at the staging project.

## Project
- [ ] New Supabase project used only for Production, in a region the Society approves
- [ ] Plan chosen. Leaked-password protection needs Pro or above; check current backup terms
- [ ] Dashboard access limited to named people, each with two-step sign-in
- [ ] Database password and secret key kept in a password manager

## Schema
- [ ] Apply `supabase/migrations/0001` to `0036` in order, each once, as `postgres`
- [ ] Apply `supabase/seed/reference.sql` only. No demonstration seed, no `supabase/tests/*`
- [ ] Run `supabase/verify.sql` and keep the output with the date
- [ ] Run the security advisor; record a decision for each finding

## Authentication
- [ ] Email provider on, public sign-up off, phone sign-in off
- [ ] "Secure password change" and leaked-password protection on
- [ ] SMTP, reset template and Site URL set (EMAIL_AND_RECOVERY.md)

## Settings inside the application (all start switched off)
- [ ] `require_admin_mfa`: switch on once every officer has enrolled
- [ ] `online_applications`, `email_enabled`: only when the Society decides
- [ ] Approval limits and stages entered and approved (RULES_CHECKLIST.md)

## Web host (Vercel, Production environment only)
- [ ] `APP_MODE=production`, `SESSION_SECRET`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`,
      `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (sensitive)
- [ ] No staging value copied across

## People
- [ ] First system administrator created with `npm run admin:create`
- [ ] At least one preparer (accounts) and two different approvers
