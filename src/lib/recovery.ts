import "server-only";
import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { isDemo, siteUrl, SUPABASE_URL, SUPABASE_KEY } from "./config";

/**
 * Sends and redeems password reset links. Production uses Supabase Auth, which mails the link and makes it
 * single use and expiring. The Supabase "Reset password" email template must link to
 * {{ .SiteURL }}/admin/reset?token_hash={{ .TokenHash }} (see docs/EMAIL_AND_RECOVERY.md).
 * Demo mode sends nothing; tests may read links from the file named in DEMO_OUTBOX.
 */
const client = () => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const demoLinks = ((globalThis as { __recovery?: Map<string, { email: string; until: number }> }).__recovery ??= new Map());

export async function sendRecoveryLink(email: string): Promise<void> {
  if (!isDemo) {
    const { error } = await client().auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/admin/reset` });
    // The visitor always sees the same answer; the reason is for the server log, without the address.
    if (error) console.error("Password recovery mail was not sent:", error.status, error.code);
    return;
  }
  const token = randomUUID();
  demoLinks.set(token, { email, until: Date.now() + 60 * 60_000 });
  if (process.env.DEMO_OUTBOX) appendFileSync(process.env.DEMO_OUTBOX, `${email} /admin/reset?token_hash=${token}\n`);
}

/** Uses up a link and returns whose it was, or null when it is wrong, expired or already used. */
export async function redeemRecoveryLink(token: string): Promise<{ id?: string; email?: string } | null> {
  if (!isDemo) {
    const { data, error } = await client().auth.verifyOtp({ type: "recovery", token_hash: token });
    return error || !data.user ? null : { id: data.user.id, email: data.user.email };
  }
  const link = demoLinks.get(token);
  demoLinks.delete(token);
  return link && link.until > Date.now() ? { email: link.email } : null;
}
