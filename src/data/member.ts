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
export interface LoanSurety { loanId: string; loanRef: string; scheme: string; name: string; societyNo: string; rank: string | null; start: string; status: string; photoId: string | null }
/** The people standing surety for the signed-in member's loans. Empty until migration 0036 is applied. */
export const loanSureties = (loanId?: string) => rpc<LoanSurety[]>("member_loan_sureties", loanId ? { p_loan: loanId } : {}).catch(() => [] as LoanSurety[]);
export interface CorrectionItem { id: string; field: string; old: string | null; new: string; status: "Pending" | "Information Required" | "Approved" | "Rejected"; remark: string | null; decided: string | null }
export interface Correction { ref: string; submitted: string; updated: string; reason: string; verified: string | null; remark: string | null; status: string; items: CorrectionItem[]; files: { id: string; name: string }[] }
export const myCorrections = () => rpc<Correction[]>("my_corrections").catch(() => [] as Correction[]);
export const grievanceSetup = cache(() => rpc<GrievanceSetup>("grievance_setup"));
