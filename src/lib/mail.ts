import "server-only";
import { after } from "next/server";
import nodemailer from "nodemailer";
import { privileged } from "./identity";
import { isDemo, siteUrl } from "./config";

export interface Message { to: string; subject: string; body: string }
export const demoOutbox = ((globalThis as { __outbox?: Message[] }).__outbox ??= []);
export const SMTP_VARIABLES = ["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"] as const;
/** Names only, never values, so the settings screen can say what is still needed. */
export const mailMissing = () => (isDemo ? [] : [...SMTP_VARIABLES, ...(process.env.SUPABASE_SERVICE_ROLE_KEY ? [] : ["SUPABASE_SERVICE_ROLE_KEY"])].filter((v) => !process.env[v]));

export async function send(m: Message) {
  const text = `${m.body}\n\n${siteUrl()}\nThis is an automated message. Do not reply with passwords or account details.`;
  if (isDemo) return void demoOutbox.push({ ...m, body: text });
  const port = Number(process.env.SMTP_PORT) || 587;
  const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
  await transport.sendMail({ from: process.env.SMTP_FROM, to: { name: "", address: m.to }, subject: m.subject, text });
}
/** Sends what is queued. A failure stays in the queue and is tried again, up to five times. */
export async function flushOutbox(limit = 20): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 };
  if (mailMissing().length) return result;
  for (const m of await privileged<(Message & { id: number })[]>("mail_claim", { p_limit: limit })) {
    try { await send(m); result.sent++; await privileged("mail_done", { p_id: m.id, p_ok: true, p_error: "" }); }
    // The provider's error code only: its full text can repeat addresses.
    catch (e) { result.failed++; await privileged("mail_done", { p_id: m.id, p_ok: false, p_error: String((e as { code?: string }).code ?? "send failed") }); }
  }
  return result;
}
/** Sends after the response, so a slow mail server never delays or fails the action that caused the message. */
export function flushSoon() {
  try { after(() => flushOutbox().catch(() => console.error("mail queue not sent"))); }
  catch { /* outside a request */ }
}
