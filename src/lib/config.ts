export const APP_MODE: "demo" | "production" = process.env.APP_MODE === "production" ? "production" : "demo";
export const isDemo = APP_MODE === "demo";

export function sessionSecret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (!isDemo) throw new Error("SESSION_SECRET (32+ characters) is required in production.");
  const g = globalThis as { __demoSecret?: string };
  g.__demoSecret ??= crypto.randomUUID() + crypto.randomUUID();
  return g.__demoSecret;
}
export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
