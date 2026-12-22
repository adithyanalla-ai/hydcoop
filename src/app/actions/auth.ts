"use server";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { createChallenge, checkChallenge } from "@/lib/otp";
import { rateLimit } from "@/lib/ratelimit";
import { setDemoSession, clearDemoSession } from "@/lib/demo-session";
import { supabase } from "@/lib/supabase";
import { sign, verify } from "@/lib/token";
import { isDemo, hasBackend, sessionSecret } from "@/lib/config";
import { getT } from "@/lib/i18n";
import { rpc } from "@/data/rpc";
import { demoDb, asUser } from "@/data/demo-db";
import type { Me } from "@/lib/session";
import type { FormState } from "@/components/client";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 100);
const NOT_CONFIGURED = "Online accounts are not configured on this site yet.";
const TOO_MANY = "Too many attempts. Please wait 15 minutes and try again.";
const FAIL = "The details could not be verified. Check them and try again.";
const PENDING = "cpccs_pending";
async function throttled(kind: string) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "local";
  return !rateLimit(`ip:${kind}:${ip}`, Number(process.env.AUTH_IP_LIMIT || 30), 15 * 60_000);
}

export async function requestOtp(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await getT();
  if (!hasBackend) return { error: NOT_CONFIGURED };
  if (await throttled("otp")) return { error: t(TOO_MANY) };
  const purpose = str(f, "purpose") as "login" | "activate" | "staff";
  const id = str(f, "identifier");
  const back = purpose === "staff" ? "/admin/login" : purpose === "activate" ? "/activate" : "/member/login";

  if (!isDemo) {
    if (purpose === "staff") return { error: FAIL };
    const mobile = (purpose === "activate" ? str(f, "mobile") : id).replace(/\D/g, "");
    if (!/^\d{10}$/.test(mobile)) return { error: "Enter your registered 10 digit mobile number." };
    // The result is deliberately ignored: the response must not reveal whether an account exists.
    await (await supabase()).auth.signInWithOtp({ phone: `+91${mobile}`, options: { shouldCreateUser: purpose === "activate" } });
    (await cookies()).set(PENDING, sign({ mobile, purpose, societyNo: id, dob: str(f, "dob") }, sessionSecret(), 600), { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 600 });
    redirect(`${back}?c=sms`);
  }

  const db = await demoDb();
  const one = async (sql: string, v: unknown[]) => (await db.query<{ id: string }>(sql, v)).rows[0]?.id ?? "";
  let subject = "";
  if (purpose === "staff") subject = await one("select id from user_profiles where login = lower($1)", [id]);
  else if (purpose === "activate") {
    const last4 = str(f, "last4"), dob = str(f, "dob");
    if (/^\d{4}$/.test(last4) && /^\d{4}-\d{2}-\d{2}$/.test(dob)) {
      const m = await one("select id from members m where society_no = upper($1) and date_of_birth = $2 and right(mobile,4) = $3 and not exists (select 1 from member_account_links where member_id = m.id)", [id, dob, last4]);
      if (m) subject = `${m}|${id}|${dob}`;
    }
  } else subject = await one("select l.user_id id from member_account_links l join members m on m.id = l.member_id where m.society_no = upper($1) or m.mobile = $1", [id]);
  const challenge = createChallenge(subject, purpose);
  if (!challenge) return { error: t(TOO_MANY) };
  redirect(`${back}?c=${challenge}`);
}

export async function verifyOtp(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await getT();
  if (!hasBackend) return { error: NOT_CONFIGURED };
  if (await throttled("verify")) return { error: t(TOO_MANY) };
  const purpose = str(f, "purpose") as "login" | "staff" | "activate";

  if (!isDemo) {
    const jar = await cookies();
    const p = verify<{ mobile: string; purpose: string; societyNo: string; dob: string }>(jar.get(PENDING)?.value, sessionSecret());
    if (!p || p.purpose !== purpose) return { error: t(FAIL) };
    const sb = await supabase();
    const { error } = await sb.auth.verifyOtp({ phone: `+91${p.mobile}`, token: str(f, "code"), type: "sms" });
    if (error) return { error: t(FAIL) };
    try { if (purpose === "activate") await rpc("link_member", { p_society_no: p.societyNo, p_dob: p.dob }); }
    catch { await sb.auth.signOut(); return { error: t(FAIL) }; }
    const me = await rpc<Me>("whoami");
    if (!me.memberId) { await sb.auth.signOut(); return { error: t(FAIL) }; }
    jar.delete(PENDING);
    redirect("/member/dashboard");
  }

  const subject = checkChallenge(str(f, "challenge"), str(f, "code"), purpose);
  if (!subject) return { error: t(FAIL) };
  if (purpose === "activate") {
    const [member, societyNo, dob] = subject.split("|");
    const db = await demoDb();
    const uid = crypto.randomUUID();
    await db.query("insert into auth.users(id, phone) select $1, '91' || mobile from members where id = $2", [uid, member]);
    await asUser(uid, (tx) => tx.query("select link_member($1, $2)", [societyNo, dob]));
    await setDemoSession(uid);
    redirect("/member/dashboard");
  }
  await setDemoSession(subject);
  redirect(purpose === "staff" ? "/admin/dashboard" : "/member/dashboard");
}

/** Administrator sign-in in production: e-mail and password held by Supabase Auth. */
export async function adminPasswordLogin(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await getT();
  if (isDemo || !hasBackend) return { error: NOT_CONFIGURED };
  if (await throttled("admin")) return { error: t(TOO_MANY) };
  const sb = await supabase();
  const { error } = await sb.auth.signInWithPassword({ email: str(f, "email"), password: String(f.get("password") ?? "").slice(0, 200) });
  if (error) return { error: t(FAIL) };
  if (!(await rpc<Me>("whoami")).roles.length) { await sb.auth.signOut(); return { error: t(FAIL) }; }
  redirect("/admin/dashboard");
}

export async function logout() {
  if (isDemo) await clearDemoSession();
  else if (hasBackend) await (await supabase()).auth.signOut();
  redirect("/");
}
