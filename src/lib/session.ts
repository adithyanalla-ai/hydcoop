import "server-only";
import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { rpc } from "@/data/rpc";
import { hasBackend, isDemo } from "./config";
import { demoUid } from "./demo-session";
import { supabase } from "./supabase";

export interface Me { uid: string; name: string; memberId: string | null; roles: string[]; perms: string[] }

/** Identity and permissions are read from the database on every request, never from the cookie. */
export const getSession = cache(async (): Promise<Me | null> => {
  if (!hasBackend) return null;
  const signedIn = isDemo ? !!(await demoUid()) : !!(await (await supabase()).auth.getUser()).data.user;
  if (!signedIn) return null;
  const me = await rpc<Me>("whoami");
  return me.memberId || me.roles.length ? me : null;
});
export const isAdmin = (me: Me | null) => !!me && me.roles.length > 0;
export async function requireMember() {
  const me = await getSession();
  if (!me?.memberId) redirect("/member/login");
  return me as Me & { memberId: string };
}
/** Any one of the listed permissions is enough. */
export async function requireAdmin(...perms: string[]) {
  const me = await getSession();
  if (!me || !isAdmin(me)) redirect("/admin/login");
  if (perms.length && !perms.some((p) => me.perms.includes(p))) notFound();
  return me;
}
