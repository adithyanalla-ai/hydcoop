import "server-only";
import { cookies, headers } from "next/headers";
import { sign, verify } from "./token";
import { sessionSecret, isDemo } from "./config";

const COOKIE = "cpccs_session";
export const SESSION_TTL = 20 * 60;
export async function setDemoSession(uid: string) {
  const h = await headers();
  (await cookies()).set(COOKIE, sign({ uid }, sessionSecret(), SESSION_TTL), { httpOnly: true, sameSite: "lax", secure: h.get("x-forwarded-proto") === "https", path: "/", maxAge: SESSION_TTL });
}
export const clearDemoSession = async () => (await cookies()).delete(COOKIE);
export async function demoUid(): Promise<string | null> {
  if (!isDemo) return null;
  return verify<{ uid: string }>((await cookies()).get(COOKIE)?.value, sessionSecret())?.uid ?? null;
}
