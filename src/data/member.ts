import "server-only";
import { cache } from "react";
import { rpc } from "./rpc";
import { requireMember } from "@/lib/session";
import { loanView } from "./queries";
import type { Bundle, GrievanceSetup, Surety } from "./types";

export const bundle = cache(async (memberId?: string) => {
  const b = await rpc<Bundle>("member_bundle", memberId ? { p_member: memberId } : {});
  return { ...b, loans: b.loans.map(loanView) };
});
/** The signed-in member's own records. Row level security limits the result to them. */
export async function myRecords() {
  await requireMember();
  return bundle();
}
export const mySureties = () => rpc<Surety[]>("my_sureties");
export const grievanceSetup = cache(() => rpc<GrievanceSetup>("grievance_setup"));
