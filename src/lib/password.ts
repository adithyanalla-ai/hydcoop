import { randomInt } from "node:crypto";

export const MIN_PASSWORD = 10;
/** Returns why a new password is unacceptable, or null. */
export function passwordProblem(password: string, code: string): string | null {
  if (password.length < MIN_PASSWORD || password.length > 72) return "Use 10 to 72 characters.";
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) return "Include a capital letter, a small letter and a number.";
  if (/^password/i.test(password) || (code && password.toLowerCase().includes(code.toLowerCase()))) return "Do not use the word password or your employee code.";
  return null;
}
/** A random temporary password without look-alike characters. Never derived from anything about the member. */
export function temporaryPassword(length = 14): string {
  const sets = ["abcdefghijkmnpqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789"];
  const all = sets.join("");
  const chars = sets.map((s) => s[randomInt(s.length)]);
  while (chars.length < length) chars.push(all[randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = randomInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join("");
}
