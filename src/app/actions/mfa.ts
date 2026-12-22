"use server";
import { redirect } from "next/navigation";
import { requireSignedInAdmin } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { isDemo } from "@/lib/config";
import { rateLimit } from "@/lib/ratelimit";

export type MfaState = { error?: string; factorId?: string; qr?: string; secret?: string };

/** Supabase holds the authenticator secret; it is shown once, to the officer setting it up, and never stored here. */
export async function mfaStep(previous: MfaState, f: FormData): Promise<MfaState> {
  const me = await requireSignedInAdmin();
  if (isDemo) return { error: "Two-step sign-in needs a Supabase project. It is not available in the demonstration." };
  if (!rateLimit(`mfa:${me.uid}`, 10, 15 * 60_000)) return { error: "Too many attempts. Please wait 15 minutes and try again." };
  const auth = (await supabase()).auth.mfa;
  const { data: factors, error } = await auth.listFactors();
  if (error) return { error: "Two-step sign-in is unavailable at present." };
  const verified = factors.totp[0];
  const code = String(f.get("code") ?? "").replace(/\s/g, "");
  if (!code) {
    if (verified) return { factorId: verified.id };
    // Abandoned set-ups are cleared so that a fresh code can be issued.
    for (const x of factors.all.filter((x) => x.status === "unverified")) await auth.unenroll({ factorId: x.id });
    const made = await auth.enroll({ factorType: "totp", friendlyName: "CPCCS admin" });
    if (made.error) return { error: "The authenticator could not be set up." };
    return { factorId: made.data.id, qr: made.data.totp.qr_code, secret: made.data.totp.secret };
  }
  const factorId = verified?.id ?? String(f.get("factorId") ?? "");
  if (!/^\d{6}$/.test(code) || !factorId) return { ...previous, error: "Enter the 6 digit code from your authenticator." };
  const done = await auth.challengeAndVerify({ factorId, code });
  if (done.error) return { ...previous, error: "That code was not accepted." };
  redirect("/admin/dashboard");
}
