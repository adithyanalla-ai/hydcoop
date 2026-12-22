import "server-only";
import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { rpc, currentDemoUid } from "@/data/rpc";
import { hasBackend, isDemo } from "./config";
import { demoSession } from "./demo-session";
import { supabase } from "./supabase";

export interface Account { suspended: boolean; mustChange: boolean; epoch: number }
export interface Me { uid: string; name: string; memberId: string | null; account: Account | null; roles: string[]; perms: string[]; mfaPending: boolean }

/** Identity and permissions are read from the database on every request, never from the cookie. */
export const getSession = cache(async (): Promise<Me | null> => {
  if (!hasBackend) return null;
  const demo = isDemo ? await demoSession() : null;
  // A demo session that predates a password change, reset or suspension counts as signed out.
  const signedIn = isDemo ? !!demo && !!(await currentDemoUid()) : !!(await (await supabase()).auth.getUser()).data.user;
  if (!signedIn) return null;
  const me = await rpc<Me>("whoami");
  if (me.account?.suspended) return null;
  return me.memberId || me.account || me.roles.length ? me : null;
});
export const isAdmin = (me: Me | null) => !!me && me.roles.length > 0;
export async function requireMember() {
  const me = await getSession();
  if (me?.account?.mustChange) redirect("/member/set-password");
  if (!me?.memberId) redirect("/member/login");
  return me as Me & { memberId: string };
}
/** For the second-factor page only: an administrator who may not yet hold any permission. */
export async function requireSignedInAdmin() {
  const me = await getSession();
  if (!me || !isAdmin(me)) redirect("/admin/login");
  return me;
}
/** Any one of the listed permissions is enough. */
export async function requireAdmin(...perms: string[]) {
  const me = await getSession();
  if (!me || !isAdmin(me)) redirect("/admin/login");
  // The database withholds every permission until the second factor is used.
  if (me.mfaPending) redirect("/admin/mfa");
  if (perms.length && !perms.some((p) => me.perms.includes(p))) notFound();
  return me;
}
