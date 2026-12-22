/** One list drives the Reports page and the export route. The database function enforces the same permissions. */
export const REPORTS: { kind: string; label: string; needs?: string }[] = [
  { kind: "members", label: "Member list and status", needs: "members.read" },
  { kind: "unit-rank", label: "Rank and unit breakdown" },
  { kind: "retirement", label: "Retirement dates", needs: "members.read" },
  { kind: "nominee-completeness", label: "Nominee completeness", needs: "members.read" },
  { kind: "photo-completeness", label: "Photograph completeness", needs: "members.read" },
  { kind: "loans", label: "Loan accounts", needs: "financial.read" },
  { kind: "savings", label: "Savings balances", needs: "financial.read" },
  { kind: "recovery", label: "Demand and recovery", needs: "financial.read" },
  { kind: "requests", label: "Requests" },
  { kind: "grievance-performance", label: "Grievance performance" },
  { kind: "import-history", label: "Import history" },
  { kind: "failed-imports", label: "Failed import records" },
  { kind: "activation", label: "Account activation", needs: "accounts.manage" },
];
