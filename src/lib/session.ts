import "server-only";
import { cookies, headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { sign, verify } from "./token";
import { sessionSecret, isDemo } from "./config";
import { can, type Permission, type Role } from "./permissions";
import { db } from "@/data/store";

const COOKIE = "cpccs_session";
export const SESSION_TTL = 20 * 60;
export interface Session { uid: string; role: Role; stepUp?: number }

export async function setSession(s: Session) {
  const h = await headers();
  (await cookies()).set(COOKIE, sign(s, sessionSecret(), SESSION_TTL), {
    httpOnly: true, sameSite: "lax", secure: h.get("x-forwarded-proto") === "https", path: "/", maxAge: SESSION_TTL,
  });
}
export const clearSession = async () => (await cookies()).delete(COOKIE);

export async function getSession(): Promise<Session | null> {
  if (!isDemo) return null;
  const s = verify<Session>((await cookies()).get(COOKIE)?.value, sessionSecret());
  if (!s) return null;
  // The role is re-read from the server store; the cookie is never trusted for authorisation on its own.
  const real = s.role === "member" ? (db().members.some((m) => m.id === s.uid) ? "member" : null) : db().staff.find((u) => u.id === s.uid)?.role;
  return real === s.role ? s : null;
}

export async function requireMember() {
  const s = await getSession();
  if (!s || s.role !== "member") redirect("/login");
  return { session: s, member: db().members.find((m) => m.id === s.uid)! };
}
export async function requireStaff(permission?: Permission) {
  const s = await getSession();
  if (!s || s.role === "member") redirect("/staff-login");
  if (permission && !can(s.role, permission)) notFound();
  return { session: s, user: db().staff.find((u) => u.id === s.uid)! };
}
export const hasStepUp = (s: Session) => !!s.stepUp && Date.now() - s.stepUp < 5 * 60_000;
