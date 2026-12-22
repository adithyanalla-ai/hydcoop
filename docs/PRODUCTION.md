# Deployment, configuration and security

## Do not go live yet
The application reads and writes **only an in-memory demo store**. The Supabase migrations and policies exist and are tested
locally, but the application is not connected to them. With `APP_MODE=production`, public content is empty, member and
staff sign-in is refused, and no demonstration figures are served.

## Deploy a demonstration to Vercel
1. Push the project to a private Git repository and import it in Vercel (preset: Next.js).
2. Set `APP_MODE=demo`, `SESSION_SECRET` (`openssl rand -hex 32`) and `NEXT_PUBLIC_SITE_URL` (the deployed https address).
3. Deploy, then redeploy if you changed the site URL.

**Limitation:** serverless instances do not share memory. A sign-in code, submitted request or upload can be missing on the
next request. For a dependable demonstration, run `npm run build && npm start` on one server.
Anyone who can open a demo deployment can sign in as any demo user: restrict access and enter no real data.

## Environment variables
| Name | Use |
|---|---|
| APP_MODE | `demo` or `production` |
| SESSION_SECRET | 32+ random characters |
| NEXT_PUBLIC_SITE_URL | Used in ID-card QR links |
| NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY | Reserved; not read yet |
| SMS_ENABLED, EMAIL_ENABLED, WHATSAPP_ENABLED | Reserved; keep `false` |
| AUTH_IP_LIMIT, OTP_LIMIT | Optional rate limits (defaults 30 and 5 per 15 minutes). Raise only for testing |

## Work required before production
1. Supabase data adapter for every query and server action.
2. Supabase Auth with a real OTP provider, activation checks and staff multi-factor sign-in.
3. Signed-URL file storage and malware scanning of uploads.
4. Shared rate limiting and durable audit logging.
5. Smart CBS: obtain real export samples, confirm field mapping, define authorised posting. Today an accepted import is
   recorded for reconciliation only and changes no balance.
6. Official content: leadership, history, addresses, statistics, schemes, rates, eligibility, welfare rules.
7. Settlement and retirement rules approved by the Society (no estimator is provided).
8. Full Telugu translation and native-speaker review. Only part of the interface is translated; PDFs are English only.
9. Independent security review, privacy and legal review, accessibility audit, load testing.
10. External SMS, e-mail or WhatsApp with consent records, if wanted.

## Configuration checklist
- [ ] Items 1 to 9 above complete
- [ ] New Supabase project; run migrations in order, then `supabase/seed/reference.sql`
- [ ] Re-run isolation tests against that project, including storage
- [ ] All buckets private; service role key only on the server
- [ ] `APP_MODE=production`, new secrets, https domain
- [ ] No demo records, `.env.local` or real member files in the repository
- [ ] Backups and restore rehearsal; monitoring without personal data in logs
- [ ] Named approvers for each maker-checker step

## Security assumptions and limits
- The server decides access; the session cookie is signed, expires after 20 minutes and the role is re-read on the server.
- One Node.js process in demo mode. Rate limits, codes, sessions' data and audit history are lost on restart.
- TLS and a trusted `x-forwarded-for` header are provided by the hosting platform.
- Uploads are checked by file signature and size (4 MB), not scanned for malware.
- The database tests use a local stand-in for Supabase's `auth` and `storage` schemas.
- No regulatory compliance, certification or financial readiness is claimed.

## Still needed from the Society
- Smart CBS screenshots and export samples (the screenshots mentioned in the brief were not received).
- A corrected logo master if unintended: the supplied emblem reads "SOCIETY LTTD.". It is used unaltered.
- Official photographs. Initials and placeholders are shown; no portraits are generated.
