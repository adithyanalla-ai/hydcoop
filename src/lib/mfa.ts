import "server-only";
import { isDemo } from "./config";
import { supabase } from "./supabase";

/** True when this account has a verified authenticator that the current session has not yet used. */
export async function secondFactorDue() {
  if (isDemo) return false;
  const { data } = await (await supabase()).auth.mfa.getAuthenticatorAssuranceLevel();
  return !!data && data.nextLevel === "aal2" && data.currentLevel !== "aal2";
}
