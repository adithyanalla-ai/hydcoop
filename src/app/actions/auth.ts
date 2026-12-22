"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db, audit } from "@/data/store";
import { createChallenge, checkChallenge } from "@/lib/otp";
import { rateLimit } from "@/lib/ratelimit";
import { setSession, clearSession, requireMember } from "@/lib/session";
import { isDemo } from "@/lib/config";
import { getT } from "@/lib/i18n";
import type { FormState } from "@/components/client";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 100);
const NOT_CONFIGURED = "Online accounts are not configured on this site yet.";
async function throttled(kind: string) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "local";
  return !rateLimit(`ip:${kind}:${ip}`, Number(process.env.AUTH_IP_LIMIT || 30), 15 * 60_000);
}
const TOO_MANY = "Too many attempts. Please wait 15 minutes and try again.";
const FAIL = "The details could not be verified. Check them and try again.";

export async function requestOtp(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await getT();
  if (!isDemo) return { error: NOT_CONFIGURED };
  if (await throttled("otp")) return { error: t(TOO_MANY) };
  const id = str(f, "identifier");
  const purpose = str(f, "purpose");
  let challenge: string | null;
  if (purpose === "staff") challenge = createChallenge(db().staff.find((u) => u.login === id.toLowerCase())?.id ?? "", "staff");
  else if (purpose === "activate") {
    const m = db().members.find((x) => x.societyNo.toLowerCase() === id.toLowerCase() && x.dob === str(f, "dob") && x.mobile.endsWith(str(f, "last4")) && str(f, "last4").length === 4);
    challenge = createChallenge(m && !db().activated.includes(m.id) ? m.id : "", "activate");
  } else {
    const m = db().members.find((x) => (x.societyNo.toLowerCase() === id.toLowerCase() || x.mobile === id) && db().activated.includes(x.id));
    challenge = createChallenge(m?.id ?? "", "login");
  }
  if (!challenge) return { error: t(TOO_MANY) };
  redirect(`${purpose === "staff" ? "/staff-login" : purpose === "activate" ? "/activate" : "/login"}?c=${challenge}`);
}

export async function verifyOtp(_: FormState, f: FormData): Promise<FormState> {
  const { t } = await getT();
  if (!isDemo) return { error: NOT_CONFIGURED };
  if (await throttled("verify")) return { error: t(TOO_MANY) };
  const purpose = str(f, "purpose") as "login" | "staff" | "activate";
  const subject = checkChallenge(str(f, "challenge"), str(f, "code"), purpose);
  if (!subject) return { error: t(FAIL) };
  if (purpose === "staff") {
    const u = db().staff.find((x) => x.id === subject)!;
    await setSession({ uid: u.id, role: u.role });
    audit(u.name, "Signed in", u.role);
    redirect(u.role === "content" ? "/cms" : u.role === "committee" ? "/management" : u.role === "sysadmin" ? "/management/access" : "/staff");
  }
  if (purpose === "activate") { db().activated.push(subject); audit(subject, "Account activated", subject); }
  await setSession({ uid: subject, role: "member" });
  redirect("/member");
}

export async function requestStepUp(): Promise<void> {
  const { member } = await requireMember();
  const c = createChallenge(member.id, "stepup");
  redirect(c ? `/member/verify?c=${c}` : "/member/verify?limited=1");
}
export async function verifyStepUp(_: FormState, f: FormData): Promise<FormState> {
  const { session, member } = await requireMember();
  if (checkChallenge(str(f, "challenge"), str(f, "code"), "stepup") !== member.id) return { error: FAIL };
  await setSession({ uid: session.uid, role: "member", stepUp: Date.now() });
  redirect("/member/services/new?category=Bank%20details%20update");
}
export async function logout() {
  await clearSession();
  redirect("/");
}
