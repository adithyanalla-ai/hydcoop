import "server-only";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { isDemo, hasBackend, SUPABASE_URL, SUPABASE_KEY } from "./config";
import { setDemoSession, clearDemoSession } from "./demo-session";
import { demoDb } from "@/data/demo-db";
import { ACTIVE_COOKIE, IDLE_SECONDS } from "./idle";

/**
 * The only place that handles passwords. Production uses Supabase Auth; demo mode keeps scrypt hashes
 * in the in-memory database. Who may sign in, and what they may then see, is decided in the database.
 */
export const hashPassword = (password: string, salt = randomBytes(16).toString("hex")) => `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
const matches = (password: string, stored: string) => timingSafeEqual(Buffer.from(hashPassword(password, stored.split(":")[0])), Buffer.from(stored));
const DUMMY = hashPassword("no such account");

/** Accounts need the server-only key in production. Without it nobody can sign in or be provisioned. */
export const canAuthenticate = () => hasBackend && (isDemo || !!process.env.SUPABASE_SERVICE_ROLE_KEY);
const service = () => createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
const throwaway = () => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

/** Runs a database function that only the server itself may call. */
export async function privileged<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  if (!isDemo) {
    const { data, error } = await service().rpc(fn, args);
    if (error) throw Object.assign(new Error(error.code === "P0001" ? error.message : "Account service unavailable"), { code: error.code });
    return data as T;
  }
  const keys = Object.keys(args);
  const sql = `select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`;
  return (await (await demoDb()).query<{ r: T }>(sql, keys.map((k) => (args[k] !== null && typeof args[k] === "object" ? JSON.stringify(args[k]) : args[k])))).rows[0].r;
}

/** Stores a file for someone with no account. Callers must have obtained the path from a database check. */
export async function privilegedUpload(bucket: string, path: string, bytes: Uint8Array, contentType: string) {
  const { error } = await service().storage.from(bucket).upload(path, bytes, { contentType, upsert: false });
  if (error) throw new Error("The file could not be stored");
}

export async function createIdentity(password: string): Promise<string> {
  const email = `${randomUUID()}@members.invalid`;
  if (!isDemo) {
    const { data, error } = await service().auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw new Error("Account service unavailable");
    return data.user.id;
  }
  const db = await demoDb(), id = randomUUID();
  await db.query("insert into auth.users(id, email) values ($1, $2)", [id, email]);
  await db.query("insert into demo.passwords values ($1, $2)", [id, hashPassword(password)]);
  return id;
}
export async function deleteIdentity(id: string) {
  if (!isDemo) { await service().auth.admin.deleteUser(id); return; }
  const db = await demoDb();
  await db.query("delete from demo.passwords where user_id = $1", [id]);
  await db.query("delete from auth.users where id = $1", [id]);
}
export async function setPassword(id: string, password: string) {
  if (!isDemo) {
    const { error } = await service().auth.admin.updateUserById(id, { password });
    if (error) throw new Error("Account service unavailable");
    return;
  }
  await (await demoDb()).query("update demo.passwords set hash = $2 where user_id = $1", [id, hashPassword(password)]);
}
/** Checks a password without creating or changing a session. `email` may be empty: the work is done anyway. */
export async function passwordIsRight(id: string | null, email: string | null, password: string): Promise<boolean> {
  if (!isDemo) {
    const { error } = await throwaway().auth.signInWithPassword({ email: email ?? `${randomUUID()}@members.invalid`, password });
    return !error && !!email;
  }
  const row = id ? (await (await demoDb()).query<{ hash: string }>("select hash from demo.passwords where user_id = $1", [id])).rows[0] : undefined;
  return matches(password, row?.hash ?? DUMMY) && !!row;
}
export async function startSession(id: string, email: string, password: string, epoch = 0) {
  if (isDemo) return setDemoSession(id, epoch);
  const { error } = await (await supabase()).auth.signInWithPassword({ email, password });
  if (error) throw new Error("Account service unavailable");
  (await cookies()).set(ACTIVE_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: IDLE_SECONDS });
}
export async function endSession() {
  if (isDemo) return clearDemoSession();
  if (!hasBackend) return;
  await (await supabase()).auth.signOut();
  (await cookies()).delete(ACTIVE_COOKIE);
}
