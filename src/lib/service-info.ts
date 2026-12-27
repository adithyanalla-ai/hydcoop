import type { TermId } from "./glossary";

/** Public descriptions of each service. They say what the service is for and how this site handles it. Eligibility,
    documents, rates and limits are Society rules, so they appear only when the Society publishes them. */
export interface ServiceInfo { title: string; intro: string; points: string[]; terms: TermId[]; member: string }
export const SERVICE_INFO: Record<string, ServiceInfo> = {
  "share-capital": { title: "Share Capital", intro: "A member's holding in the Society.", member: "/member/accounts/share", terms: ["shareCapital", "openingBalance", "closingBalance"],
    points: ["See your share capital balance.", "Review each entry with its date and reference.", "Download a statement."] },
  "surety": { title: "Surety Details", intro: "Loans for which a member stands as surety.", member: "/member/sureties", terms: ["surety", "outstandingLoan"],
    points: ["See the loans you stand surety for.", "See who stands surety for your loans.", "Raise a query with the Society office."] },
  "monthly-deductions": { title: "Monthly Deductions", intro: "Amounts asked from a member each month and what was recovered.", member: "/member/deductions", terms: ["deductions", "principalRecovery", "interestRecovery"],
    points: ["Compare the monthly demand with the amount recovered.", "See each component of a deduction.", "Report a difference to the Society office."] },
  "financial-statements": { title: "Financial Statements", intro: "Your account records for a chosen period.", member: "/member/statements", terms: ["openingBalance", "closingBalance", "totalSavings"],
    points: ["Choose an account and a period.", "See opening and closing balances.", "Download the statement."] },
  "nominee-services": { title: "Nominee Services", intro: "The people a member has named on record.", member: "/member/nominees", terms: ["nominee"],
    points: ["See your recorded nominees.", "Ask for a nominee to be added or changed.", "An officer verifies every change before the record is updated."] },
  "retirement": { title: "Retirement Services", intro: "Help for members at and after retirement from service.", member: "/member/retirement", terms: ["retirementSettlement", "outstandingLoan"],
    points: ["See your retirement date on record.", "Ask about your accounts and loans before you retire.", "Follow your request with the Society office."] },
  "grievances": { title: "Grievances and Requests", intro: "A recorded way to ask a question or raise a concern.", member: "/member/grievances", terms: [],
    points: ["Choose a category and describe the matter.", "Attach documents privately.", "Follow the response using your reference number."] },
  "digital-card": { title: "Digital membership card", intro: "A membership card shown on your own device.", member: "/member/id-card", terms: [],
    points: ["Show your card from your phone.", "The card can be checked with its code.", "Only your name, society number and status are disclosed."] },
};
/** Where a member service points while online accounts are not open. */
export const PUBLIC_PAGE: Record<string, string> = Object.fromEntries(Object.entries(SERVICE_INFO).map(([slug, s]) => [s.member, `/services/${slug}`]));
