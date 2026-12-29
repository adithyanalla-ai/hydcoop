/** The details one correction request can cover, grouped as they appear on My Profile. Names match the database. */
export interface CorrectionField { field: string; label: string; type?: "date" | "email" | "tel"; options?: string[] }
export const CORRECTION_GROUPS: { title: string; fields: CorrectionField[] }[] = [
  { title: "Personal information", fields: [{ field: "name", label: "Full name" }, { field: "relative_name", label: "Father/Husband name" }, { field: "gender", label: "Gender", options: ["Male", "Female", "Other"] }, { field: "dob", label: "Date of birth", type: "date" }] },
  { title: "Contact information", fields: [{ field: "mobile", label: "Mobile number", type: "tel" }, { field: "email", label: "Email", type: "email" }] },
  { title: "Residential address", fields: [{ field: "address", label: "Residential address" }] },
  { title: "Membership information", fields: [{ field: "admission_date", label: "Admission date", type: "date" }] },
  { title: "Police service information", fields: [{ field: "general_no", label: "General number" }, { field: "rank", label: "Police rank" }, { field: "posting", label: "Place of work" }, { field: "unit", label: "Current unit" }, { field: "joined_service", label: "Police service joining date", type: "date" }, { field: "retirement_date", label: "Retirement date", type: "date" }] },
];
export const FIELD_LABEL: Record<string, string> = Object.fromEntries([...CORRECTION_GROUPS.flatMap((g) => g.fields.map((f) => [f.field, f.label])), ["photo", "Member photograph"]]);
