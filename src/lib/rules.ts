export interface NomineeShare { share: number; active: boolean }
/** Active nomination shares must be whole percentages, each above 0, totalling exactly 100. */
export function validateNominationShares(list: NomineeShare[], maxNominees: number): string | null {
  const active = list.filter((n) => n.active);
  if (active.length === 0) return "At least one nominee is required.";
  if (active.length > maxNominees) return `No more than ${maxNominees} nominees are permitted.`;
  if (active.some((n) => !Number.isInteger(n.share) || n.share < 1 || n.share > 100)) return "Each share must be a whole number from 1 to 100.";
  const total = active.reduce((a, n) => a + n.share, 0);
  return total === 100 ? null : `Nomination shares must total 100%. They currently total ${total}%.`;
}

export const LOAN_STAGES = ["Draft", "Submitted", "Under document verification", "Under eligibility verification", "Surety verification", "Pending approval", "Approved", "Rejected", "Disbursed", "Closed"] as const;
export type LoanStage = (typeof LOAN_STAGES)[number];
const LOAN_NEXT: Record<LoanStage, LoanStage[]> = {
  Draft: ["Submitted"], Submitted: ["Under document verification", "Rejected"],
  "Under document verification": ["Under eligibility verification", "Rejected"],
  "Under eligibility verification": ["Surety verification", "Rejected"],
  "Surety verification": ["Pending approval", "Rejected"], "Pending approval": ["Approved", "Rejected"],
  Approved: ["Disbursed"], Rejected: [], Disbursed: ["Closed"], Closed: [],
};
export const nextLoanStages = (s: LoanStage) => LOAN_NEXT[s];

export const CONTENT_STATES = ["Draft", "Under review", "Approved", "Published", "Archived"] as const;
export type ContentState = (typeof CONTENT_STATES)[number];
const CONTENT_NEXT: Record<ContentState, ContentState[]> = {
  Draft: ["Under review", "Archived"], "Under review": ["Approved", "Draft"], Approved: ["Published", "Draft"],
  Published: ["Archived"], Archived: ["Draft"],
};
export const nextContentStates = (s: ContentState) => CONTENT_NEXT[s];

export const REQUEST_STATES = ["Submitted", "Verified", "Approved", "Rejected", "Resolved"] as const;
export type RequestState = (typeof REQUEST_STATES)[number];

/** Maker-checker: the person approving may not be the maker or the verifier. */
export function checkerAllowed(checkerId: string, ...makers: (string | undefined)[]) {
  return !makers.includes(checkerId);
}

export const age = (dob: string, on: Date) => {
  const d = new Date(dob);
  let a = on.getUTCFullYear() - d.getUTCFullYear();
  if (on.getUTCMonth() < d.getUTCMonth() || (on.getUTCMonth() === d.getUTCMonth() && on.getUTCDate() < d.getUTCDate())) a--;
  return a;
};
export function duration(from: string, to: Date): string {
  const f = new Date(from);
  let m = (to.getUTCFullYear() - f.getUTCFullYear()) * 12 + to.getUTCMonth() - f.getUTCMonth();
  if (to.getUTCDate() < f.getUTCDate()) m--;
  m = Math.max(0, m);
  return `${Math.floor(m / 12)} y ${m % 12} m`;
}
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
export const fmtMonth = (ym: string) => new Date(ym + "-01").toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
export const mask = (s: string, keep = 4) => "•••• " + s.slice(-keep);
export const initials = (name: string) => name.replace(/\(.*?\)/g, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
