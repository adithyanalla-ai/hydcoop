import type { Paise } from "@/lib/money";
import type { LoanStage, ContentState } from "@/lib/rules";

export type AccountKey = "share" | "thrift" | "voluntary" | "mbf";
export interface Txn { id: string; date: string; label: string; kind: "contribution" | "withdrawal" | "adjustment" | "reversal"; amount: Paise }
export interface Account { key: AccountKey; opening: Paise; txns: Txn[]; updated: string | null }
export interface Nominee {
  id: string; name: string; relation: string; dob: string; phone: string; address: string; share: number; guardian?: string | null;
  nominatedOn: string; version: number; versionId: string; verified: boolean; active: boolean; pending: boolean; photoId?: string | null; documentId?: string | null;
}
export interface Correction { date: string; field: string; old: string | null; new: string | null; reason: string; by: string; approver: string | null; text: string }
export interface Member {
  id: string; glId: string; societyNo: string; employeeId: string; generalNo: string; name: string; relativeName: string;
  gender: string; dob: string; mobile: string; email: string; address: string; rank: string; unit: string; posting: string;
  joinedSociety: string | null; joinedService: string | null; retirement: string | null; service: "Serving" | "Retired"; status: "Active" | "Inactive" | "Closed";
  bank: { name: string; last4: string; ifsc: string; verified: boolean } | null; photoId?: string | null; photoHistory: { id: string; at: string }[];
  accounts: Account[]; mbfDue: Paise; nominees: Nominee[]; history: Correction[];
  documents: { name: string; category: string; verified: boolean; fileId?: string | null }[]; demandStopped: boolean;
}
export interface LoanScheme { slug: string; name: string; rateBps: number; maxMonths: number; maxAmount: Paise; eligibility: string; documents: string[]; suretyCount: number; active?: boolean }
export interface Loan {
  id: string; ref: string; memberId: string; scheme: string; applied: string; sanctioned: string; disbursed: string;
  amount: Paise; rateBps: number; months: number; paid: number; outstanding: Paise; emi: Paise | null; interestDue: Paise; closed: boolean;
  repayments: { month: string; principal: Paise; interest: Paise }[]; sureties: string[];
}
export interface LoanApplication { id: string; ref: string; memberId: string; scheme: string; amount: Paise; months: number; purpose: string; sureties: string[]; files: string[]; stage: LoanStage; history: { stage: LoanStage; at: string; by: string }[] }
export interface Demand {
  memberId: string; month: string; generated: string;
  lines: { share: Paise; entrance: Paise; thrift: Paise; voluntary: Paise; mbf: Paise; principal: Paise; interest: Paise; surety: Paise; other: Paise };
  instalmentNo: number; suretyInward: Paise; recovered: Paise; adjustments: Paise;
}
export interface GrievanceSummary { id: string; ref: string; category: string; subject: string; status: string; submitted: string; updated: string; resolved: string | null; remark: string | null }
export interface Notification { id: string; at: string; title: string; href: string; read: boolean }
export interface Bundle { member: Member | null; loans: Loan[]; demands: Demand[]; applications: LoanApplication[]; grievances: GrievanceSummary[]; notifications: Notification[]; asOf: string | null }
export interface Surety { ref: string; borrower: string; borrowerNo: string; scheme: string; start: string; status: string }
export interface GrievanceSetup {
  categories: { name: string; kind: "correction" | "financial" | "general"; field: string | null; slaDays: number; active: boolean; order: number }[];
  statuses: { code: string; label: string; closed: boolean }[]; maxNominees: number;
}
export interface Grievance {
  id: string; ref: string; memberId: string; category: string; kind: "correction" | "financial" | "general"; subject: string; details: string; related: string | null; remarks: string | null;
  change: { field: string; value: unknown } | null; status: string; submitted: string; due: string | null; resolved: string | null; resolution: string | null; cbsReference: string | null; assignee: string | null;
  history: { status: string; at: string; remark: string | null }[]; messages: { author: string; internal: boolean; body: string; at: string }[]; files: { id: string; name: string; mime: string; at: string }[];
}
export interface Content {
  id: string; type: "notice" | "activity" | "document" | "faq" | "welfare" | "statistic" | "page";
  title: string; titleTe?: string | null; titleHi?: string | null; body: string; bodyTe?: string | null; bodyHi?: string | null; category: string; date: string; expires?: string | null;
  state: ContentState; audience: "public" | "members"; pinned?: boolean; priority?: boolean; attachmentId?: string | null; imageId?: string | null;
  author: string; order?: number; meta?: Record<string, string>;
}
export interface BoardMember {
  id: string; name: string; nameTe?: string | null; designation: string; policeDesignation?: string | null; tenureStart?: string | null; tenureEnd?: string | null;
  biography?: string | null; responsibilities?: string | null; order: number; featured: boolean; tier?: number; unit?: string | null; former?: boolean; active?: boolean; photoId?: string | null; state?: ContentState; author?: string;
}
export interface Batch {
  id: string; kind: import("@/lib/import").ImportKind; file: string; status: string; at: string; mine: boolean; headers: string[]; mapping?: Record<string, number> | null;
  total: number; valid: number; failed: number; differences: number; preview: { line: number; raw: Record<string, string>; errors: string[] }[];
}
export interface Application { nominees?: { name: string; relation: string | null; dob: string | null; share: string | null }[]; assignedTo?: string | null; accountProvisioned?: boolean; id: string; ref: string; channel: "online" | "office" | "scanned"; status: string; name: string; relativeName: string | null; gender: string | null; dob: string; mobile: string; email: string | null; address: string; employeeId: string; generalNo: string | null; rank: string | null; unit: string | null; joined: string | null; submitted: string; verifiedBy: string | null; verifiedAt: string | null; verificationNote: string | null; decidedBy: string | null; decisionNote: string | null; memberId: string | null; canDecide: boolean; documents: { id: string; name: string; kind: string }[] }
export interface HistoryRow { date: string; source: string; account: string; detail: string; amount: number; ref: string | null; id: string; type: "Credit" | "Debit"; opening: number | null; closing: number | null; status: string; recorded?: string | null }
export interface RegisterRow { direction: string; reference: string; date: string; party: string; subject: string; mode: string | null; their_reference: string | null; handled_by: string | null; remarks: string | null; cancel_reason: string | null }

export interface DigiFile { id: string; name: string; mime: string; kind: "page" | "member-photo" | "nominee-photo" | "support"; width: number | null; height: number | null; current: boolean; added: string; duplicates: string[] }
export interface DigiDocument {
  recordRef: string | null; ocrError: string | null; ocrAttempts: number; vouchers: { id: string; reference: string; status: string }[];
  id: string; ref: string; status: string; category: string; ocrStatus: string; ocrProvider: string | null; notes: string | null; decisionNote: string | null; societyNo: string | null; application: string | null; canDecide: boolean;
  extracted: Record<string, { value: string; confidence: number | null; page: number; box?: [number, number, number, number] }>; fields: Record<string, string>;
  template: { title: string; route: string; fields: import("@/lib/ocr/fields").TemplateField[] };
  files: DigiFile[]; matches: string[]; history: { at: string; by: string; action: string; detail: { changed?: Record<string, [string | null, string | null]>; note?: string } | null }[];
}
export interface DigiRow { ref: string; category: string; status: string; source: string; ocrStatus: string; uploaded: string; uploadedBy: string; societyNo: string | null; application: string | null; name: string | null }
export interface Claim { id: string; reference: string; kind: string; status: string; details: string; requested: number | null; sanctioned: number | null; date: string; member: string | null; files: string[];
  history: { status: string; at: string; by: string | null; remark: string | null }[]; payment: { id: string | null; reference: string; status: string; paidOn: string } | null }
