import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { rateLimit } from "./ratelimit";

interface Challenge { hash: Buffer; subject: string; purpose: string; expires: number; tries: number; demoCode: string }
const g = globalThis as { __otp?: Map<string, Challenge> };
const store = (g.__otp ??= new Map());
const h = (c: string) => createHash("sha256").update(c).digest();

/** `subject` may be empty for unknown accounts so responses do not reveal who is a member. */
export function createChallenge(subject: string, purpose: "login" | "staff" | "activate" | "stepup"): string | null {
  if (!rateLimit(`otp:${purpose}:${subject || "unknown"}`, Number(process.env.OTP_LIMIT || 5), 15 * 60_000)) return null;
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const id = crypto.randomUUID();
  store.set(id, { hash: h(code), subject, purpose, expires: Date.now() + 5 * 60_000, tries: 0, demoCode: code });
  return id;
}
/** Only ever called in demo mode, where no messaging provider exists. */
export const demoCode = (id: string) => store.get(id)?.demoCode;

export function checkChallenge(id: string, code: string, purpose: string): string | null {
  const c = store.get(id);
  if (!c || c.purpose !== purpose || c.expires < Date.now()) return null;
  if (++c.tries > 5) { store.delete(id); return null; }
  if (!timingSafeEqual(c.hash, h(code)) || !c.subject) return null;
  store.delete(id);
  return c.subject;
}
