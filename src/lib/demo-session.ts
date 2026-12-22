import "server-only";
import { cookies, headers } from "next/headers";
import { sign, verify } from "./token";
import { sessionSecret, isDemo } from "./config";
import { IDLE_SECONDS } from "./idle";

const COOKIE = "cpccs_session";
export async function setDemoSession(uid: string, epoch = 0) {
  const h = await headers();
  (await cookies()).set(COOKIE, sign({ uid, epoch }, sessionSecret(), IDLE_SECONDS), { httpOnly: true, sameSite: "lax", secure: h.get("x-forwarded-proto") === "https", path: "/", maxAge: IDLE_SECONDS });
}
export const clearDemoSession = async () => (await cookies()).delete(COOKIE);
export async function demoSession(): Promise<{ uid: string; epoch: number } | null> {
  if (!isDemo) return null;
  return verify<{ uid: string; epoch: number }>((await cookies()).get(COOKIE)?.value, sessionSecret());
}
export const demoUid = async () => (await demoSession())?.uid ?? null;
