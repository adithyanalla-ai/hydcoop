"use server";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { canAuthenticate, createIdentity, deleteIdentity, setPassword } from "@/lib/identity";
import { temporaryPassword } from "@/lib/password";
import { rpc, UserError } from "@/data/rpc";
import { flushSoon } from "@/lib/mail";
import { run, s } from "./run";
import type { FormState } from "@/components/client";

/** Temporary passwords exist only in this reply. They are never stored in readable form or logged. */
export type Issued = { error?: string; issued?: { name: string; code: string; password: string }[]; failed?: string[] };

interface Row { memberId: string; name: string; employeeId: string | null }
const BATCH = 50;

async function find(code: string): Promise<Row | undefined> {
  const list = await rpc<{ rows: Row[] }>("admin_accounts", { p_q: code });
  return list.rows.find((r) => r.employeeId === code.toUpperCase());
}

export async function provisionAccounts(_: Issued, f: FormData): Promise<Issued> {
  await requireAdmin("accounts.manage");
  if (!canAuthenticate()) return { error: "Account creation needs the server-side Supabase key. See the setup guide." };
  const codes = [...new Set(f.getAll("code").map(String))].slice(0, BATCH);
  if (!codes.length) return { error: "Select at least one member." };
  if (f.get("verified") !== "yes") return { error: "Confirm that each member's identity has been verified." };
  const issued: NonNullable<Issued["issued"]> = [], failed: string[] = [];
  for (const code of codes) {
    let id: string | undefined;
    try {
      const row = await find(code);
      if (!row) throw new UserError("No member holds this employee code.");
      const password = temporaryPassword();
      id = await createIdentity(password);
      await rpc("account_register", { p_member: row.memberId, p_user: id });
      issued.push({ name: row.name, code, password });
    } catch (e) {
      unstable_rethrow(e);
      if (id) await deleteIdentity(id);
      failed.push(`${code}: ${e instanceof UserError ? e.message : "could not be created"}`);
    }
  }
  revalidatePath("/admin/accounts"); flushSoon();
  return { issued, failed };
}

export async function resetAccountPassword(_: Issued, f: FormData): Promise<Issued> {
  await requireAdmin("accounts.manage");
  if (!canAuthenticate()) return { error: "Password reset needs the server-side Supabase key." };
  const code = s(f, "code", 20).toUpperCase();
  try {
    const row = await find(code);
    if (!row) return { error: "No member holds this employee code." };
    // The database closes member access and ends sessions first.
    const user = await rpc<string>("account_reset", { p_member: row.memberId, p_verification: s(f, "verification", 200) });
    const password = temporaryPassword();
    try { await setPassword(user, password); }
    catch {
      // The old password is still set, and could be used to choose a new one. Suspend until a reset succeeds.
      await rpc("account_set_status", { p_member: row.memberId, p_active: false, p_reason: "Password reset could not be completed" });
      revalidatePath("/admin/accounts");
      return { error: "The password could not be replaced, so the account has been suspended. Reset it again, then reactivate it." };
    }
    revalidatePath("/admin/accounts");
    return { issued: [{ name: row.name, code, password }] };
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof UserError ? e.message : "The password could not be reset." };
  }
}

export async function setAccountStatus(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const active = s(f, "active", 5) === "yes";
    await rpc("account_set_status", { p_member: s(f, "member", 40), p_active: active, p_reason: s(f, "reason", 300) });
    return active ? "Account reactivated." : "Account suspended.";
  });
}
