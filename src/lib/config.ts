import { LAUNCH_MODE } from "./mode";
export { LAUNCH_MODE };
/** Demo only when asked for, or when no real backend is configured: a Supabase project never gets demo sign-ins by omission. */
const mode = process.env.APP_ENVIRONMENT || process.env.APP_MODE;
export const APP_MODE: "demo" | "production" = LAUNCH_MODE || mode === "production" || (mode !== "demo" && !!process.env.NEXT_PUBLIC_SUPABASE_URL) ? "production" : "demo";
export const isDemo = APP_MODE === "demo";
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
/** A data source exists. Production without Supabase settings shows no records and refuses sign-in. */
export const hasBackend = !LAUNCH_MODE && (isDemo || !!(SUPABASE_URL && SUPABASE_KEY));

export function sessionSecret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (!isDemo) throw new Error("SESSION_SECRET (32+ characters) is required in production.");
  const g = globalThis as { __demoSecret?: string };
  g.__demoSecret ??= crypto.randomUUID() + crypto.randomUUID();
  return g.__demoSecret;
}
export const siteUrl = () => process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
