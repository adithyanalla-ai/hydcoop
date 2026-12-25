import "server-only";
import { isDemo, hasBackend } from "@/lib/config";
import { demoSession } from "@/lib/demo-session";
import { supabase } from "@/lib/supabase";
import { asUser, demoDb } from "./demo-db";
import type { Database } from "./database.types";

/** An error whose message is written for the person using the site. */
export class UserError extends Error {}
export class NotConfigured extends Error { constructor() { super("Member services are not configured on this site yet."); } }

/** The single door to the database. Scalars are passed as they are; arrays and objects as JSON. */
export async function rpc<T = unknown>(fn: keyof Database["public"]["Functions"], args: Record<string, unknown> = {}): Promise<T> {
  if (!hasBackend) throw new NotConfigured();
  if (!/^[a-z_]+$/.test(fn) || !Object.keys(args).every((k) => /^p(_[a-z0-9_]+)?$/.test(k))) throw new Error("Invalid call");
  if (!isDemo) {
    const { data, error } = await (await supabase()).rpc(fn, args);
    if (error) throw toError(error);
    return data as T;
  }
  const keys = Object.keys(args);
  const values = keys.map((k) => (args[k] !== null && typeof args[k] === "object" ? JSON.stringify(args[k]) : args[k]));
  const uid = await currentDemoUid();
  try {
    return await asUser(uid, async (tx) => (await tx.query<{ r: T }>(`select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`, values)).rows[0].r);
  } catch (e) { throw toError(e as { code?: string; message: string }); }
}
/** A demo session ends when the account's password, reset or suspension moved on after it began. */
export async function currentDemoUid() {
  const session = await demoSession();
  if (!session) return null;
  const row = (await (await demoDb()).query<{ session_epoch: number }>("select session_epoch from member_logins where user_id = $1", [session.uid])).rows[0];
  return row && row.session_epoch !== session.epoch ? null : session.uid;
}
function toError(e: { code?: string; message: string }) {
  if (e.code === "P0001") return new UserError(e.message);
  if (e.code === "42501") return new UserError(e.message.startsWith("permission denied") ? "You do not have permission for this action." : e.message);
  if (e.code === "23505") return new UserError("A record with these details already exists.");
  if (e.code?.startsWith("22") || e.code === "23514") return new UserError("One of the values is not valid. Check the dates and numbers.");
  console.error("database error", e.code); // never log values: they may be personal data
  return new Error("The request could not be completed.");
}
