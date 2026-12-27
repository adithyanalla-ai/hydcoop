"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { rateLimit } from "@/lib/ratelimit";
import { secondFactorDue } from "@/lib/mfa";
import { flushSoon } from "@/lib/mail";
import { canAuthenticate, endSession, passwordIsRight, privileged, setPassword, startSession } from "@/lib/identity";
import { passwordProblem } from "@/lib/password";
import { redeemRecoveryLink, sendRecoveryLink } from "@/lib/recovery";
import { getSession } from "@/lib/session";
import { getT } from "@/lib/i18n";
import type { FormState } from "@/components/client";

const NOT_CONFIGURED = "Online accounts are not configured on this site yet.";
const TOO_MANY = "Too many attempts. Please wait 15 minutes and try again.";
const WRONG = "The employee code or password is not correct.";
const WRONG_ADMIN = "The username or password is not correct.";
const UNAVAILABLE = "This account cannot be used at present. Contact the Society office.";
const EXPIRED = "The temporary password has expired. Ask the Society office for a new one.";

async function source() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}
interface Begin { locked: boolean; userId?: string | null; email?: string | null }
interface Done { state: "ok" | "unavailable" | "expired"; mustChange?: boolean; epoch?: number }

async function signIn(kind: "member" | "admin", f: FormData): Promise<FormState> {
  const { t } = await getT();
  if (!canAuthenticate()) return { error: t(NOT_CONFIGURED) };
  const identifier = String(f.get("identifier") ?? "").trim().slice(0, 100);
  const password = String(f.get("password") ?? "").slice(0, 100);
  if (!identifier || !password) return { error: t(kind === "member" ? "Enter your employee code and password." : "Enter your username and password.") };
  const ip = await source();
  if (!rateLimit(`ip:signin:${ip}`, Number(process.env.AUTH_IP_LIMIT || 30), 15 * 60_000)) return { error: t(TOO_MANY) };
  const found = await privileged<Begin>("login_begin", { p_kind: kind, p_identifier: identifier, p_source: ip });
  if (found.locked) return { error: t(TOO_MANY) };
  const right = await passwordIsRight(found.userId ?? null, found.email ?? null, password);
  if (!right) return { error: t(kind === "member" ? WRONG : WRONG_ADMIN) };
  await privileged("login_release", { p_source: ip });
  const done = await privileged<Done>("login_succeeded", { p_kind: kind, p_identifier: identifier, p_user: found.userId });
  if (done.state !== "ok") return { error: t(done.state === "expired" ? EXPIRED : UNAVAILABLE) };
  await startSession(found.userId!, found.email!, password, done.epoch);
  if (kind === "admin" && (await secondFactorDue())) redirect("/admin/mfa");
  redirect(kind === "admin" ? "/admin/dashboard" : done.mustChange ? "/member/set-password" : "/member/dashboard");
}
export async function memberLogin(_: FormState, f: FormData) { return signIn("member", f); }
export async function adminLogin(_: FormState, f: FormData) { return signIn("admin", f); }

/** First-login setup and ordinary password change. The current password is always asked for again. */
export async function changePassword(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await getT();
  if (!canAuthenticate()) return { error: t(NOT_CONFIGURED) };
  const me = await getSession();
  if (!me) redirect("/member/login");
  const current = String(f.get("current") ?? "").slice(0, 100), next = String(f.get("next") ?? "").slice(0, 100), again = String(f.get("again") ?? "").slice(0, 100);
  const member = !!me.account;
  // The identifier is read from the signed-in record, never from the form.
  const identifier = await privileged<string>("login_identifier", { p_user: me.uid });
  const code = member ? identifier : "";
  const ip = await source();
  const found = await privileged<Begin>("login_begin", { p_kind: member ? "member" : "admin", p_identifier: identifier, p_source: ip });
  if (found.locked) return { error: t(TOO_MANY) };
  if (found.userId !== me.uid || !(await passwordIsRight(me.uid, found.email ?? null, current))) return { error: t("The current password is not correct.") };
  await privileged("login_release", { p_source: ip });
  await privileged("login_succeeded", { p_kind: member ? "member" : "admin", p_identifier: identifier, p_user: me.uid });
  const problem = passwordProblem(next, code);
  if (problem) return { error: t(problem) };
  if (next !== again) return { error: t("The new passwords do not match.") };
  if (next === current) return { error: t("Choose a password different from the current one.") };
  const first = !!me.account?.mustChange;
  await setPassword(me.uid, next);
  const epoch = await privileged<number>("password_replaced", { p_user: me.uid });
  flushSoon();
  // Every earlier session has just been ended, so this one is started afresh.
  await startSession(me.uid, found.email!, next, epoch);
  if (first) redirect("/member/dashboard");
  return { ok: t("Your password has been changed.") };
}

const SENT = "If that address belongs to an administrator account, a reset link has been sent to it. The link can be used once and expires.";
const BAD_LINK = "This reset link is not valid or has expired. Request a new one.";

/** The answer is the same whether or not the address is registered. */
export async function requestReset(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await getT();
  if (!canAuthenticate()) return { error: t(NOT_CONFIGURED) };
  const email = String(f.get("identifier") ?? "").trim().toLowerCase().slice(0, 100);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: t("Enter your registered email address.") };
  const ip = await source();
  if (!rateLimit(`ip:recover:${ip}`, Number(process.env.AUTH_IP_LIMIT || 10), 15 * 60_000)) return { error: t(TOO_MANY) };
  if (await privileged<boolean>("recovery_begin", { p_email: email, p_source: ip })) await sendRecoveryLink(email);
  return { ok: t(SENT) };
}

export async function resetPassword(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await getT();
  if (!canAuthenticate()) return { error: t(NOT_CONFIGURED) };
  const next = String(f.get("next") ?? "").slice(0, 100), again = String(f.get("again") ?? "").slice(0, 100);
  // Checked first, so that a weak or mistyped password does not use up the link.
  const problem = passwordProblem(next, "");
  if (problem) return { error: t(problem) };
  if (next !== again) return { error: t("The new passwords do not match.") };
  if (!rateLimit(`ip:reset:${await source()}`, Number(process.env.AUTH_IP_LIMIT || 10), 15 * 60_000)) return { error: t(TOO_MANY) };
  const who = await redeemRecoveryLink(String(f.get("token") ?? "").slice(0, 200));
  if (!who) return { error: t(BAD_LINK) };
  const id = who.id ?? (await privileged<Begin>("login_begin", { p_kind: "admin", p_identifier: who.email, p_source: "recovery" })).userId;
  if (!id || !(await privileged<boolean>("recovery_allowed", { p_user: id }))) return { error: t(BAD_LINK) };
  await setPassword(id, next);
  // Ends every earlier session and records the change.
  await privileged("password_replaced", { p_user: id });
  redirect("/admin/login?reset=done");
}

export async function logout() {
  const wasAdmin = !!(await getSession())?.roles.length;
  await endSession();
  redirect(wasAdmin ? "/admin/login" : "/member/login");
}
