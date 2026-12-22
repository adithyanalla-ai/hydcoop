import type { Paise } from "@/lib/money";
import type { LoanStage, ContentState, RequestState } from "@/lib/rules";
import type { Role } from "@/lib/permissions";

export type AccountKey = "share" | "thrift" | "voluntary" | "mbf";
export interface Txn { id: string; date: string; label: string; kind: "contribution" | "withdrawal" | "adjustment"; amount: Paise }
export interface Account { key: AccountKey; opening: Paise; txns: Txn[]; updated: string }
export interface Nominee {
  id: string; name: string; relation: string; dob: string; phone: string; address: string; share: number;
  guardian?: string; nominatedOn: string; verified: boolean; active: boolean; photoId?: string; documents: string[];
}
export interface Member {
  id: string; glId: string; societyNo: string; employeeId: string; generalNo: string; name: string; relativeName: string;
  gender: string; dob: string; mobile: string; email: string; address: string; community?: string; rank: string; unit: string; posting: string;
  joinedSociety: string; joinedService: string; retirement: string; service: "Serving" | "Retired"; status: "Active" | "Inactive";
  bank: { name: string; last4: string; ifsc: string; verified: boolean }; photoId?: string; photoHistory: { id: string; at: string }[];
  accounts: Account[]; mbfDue: Paise; nominees: Nominee[]; history: { date: string; text: string }[];
  documents: { name: string; category: string; verified: boolean }[]; demandStopped: boolean;
}
export interface LoanScheme { slug: string; name: string; rateBps: number; maxMonths: number; maxAmount: Paise; eligibility: string; documents: string[]; suretyCount: number }
export interface Loan {
  id: string; ref: string; memberId: string; scheme: string; applied: string; sanctioned: string; disbursed: string;
  amount: Paise; rateBps: number; months: number; paid: number; interestDue: Paise; closed: boolean; sureties: string[];
}
export interface LoanApplication { id: string; ref: string; memberId: string; scheme: string; amount: Paise; months: number; purpose: string; sureties: string[]; files: string[]; stage: LoanStage; history: { stage: LoanStage; at: string; by: string }[] }
export interface Demand {
  memberId: string; month: string; generated: string;
  lines: { share: Paise; entrance: Paise; thrift: Paise; voluntary: Paise; mbf: Paise; principal: Paise; interest: Paise; surety: Paise; other: Paise };
  instalmentNo: number; suretyInward: Paise; recovered: Paise; adjustments: Paise;
}
export interface ServiceRequest {
  id: string; ref: string; memberId: string; category: string; details: string; files: string[]; submitted: string; status: RequestState;
  assignee?: string; history: { status: RequestState; at: string; by: string; remark: string }[];
  change?: { kind: "address" | "mobile" | "bank" | "profile" | "photo" | "nominee"; data: Record<string, string> };
  verifiedBy?: string; resolution?: string;
}
export interface Content {
  id: string; type: "notice" | "activity" | "document" | "faq" | "welfare" | "leader" | "statistic" | "page";
  title: string; titleTe?: string; body: string; bodyTe?: string; category: string; date: string; expires?: string;
  state: ContentState; audience: "public" | "members"; pinned?: boolean; priority?: boolean; attachmentId?: string; imageId?: string;
  author: string; order?: number; meta?: Record<string, string>;
}
export interface StoredFile { id: string; name: string; mime: string; bytes: Uint8Array; ownerMemberId?: string; uploadedBy: string; at: string; public: boolean }
export interface Staff { id: string; name: string; role: Role; login: string }
export interface Audit { id: string; at: string; actor: string; action: string; target: string }
export interface Notification { id: string; memberId: string; at: string; title: string; href: string; read: boolean }
export interface Correspondence { id: string; dir: "Inward" | "Outward"; ref: string; party: string; subject: string; date: string }
export interface Task { id: string; title: string; assignee: string; due: string; done: boolean }
export interface ImportBatch { id: string; file: string; at: string; by: string; total: number; valid: number; failed: number; duplicates: number; mismatches: number; status: "Staged" | "Accepted" | "Discarded"; approvedBy?: string; rows: import("@/lib/import").ImportRow[] }
export interface Store {
  members: Member[]; schemes: LoanScheme[]; loans: Loan[]; applications: LoanApplication[]; demands: Demand[]; requests: ServiceRequest[];
  content: Content[]; files: StoredFile[]; staff: Staff[]; audit: Audit[]; notifications: Notification[]; correspondence: Correspondence[];
  tasks: Task[]; imports: ImportBatch[]; activated: string[];
  settings: { maxNominees: number; directoryRoles: Role[]; directoryMembers: boolean; directoryFields: ("photo" | "rank" | "societyNo" | "unit" | "status")[]; dataAsOf: string };
}
