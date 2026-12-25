/** Turns recognised lines into form fields. Only "Label: value" lines are read; nothing is inferred or filled in. */
export interface TemplateField { key: string; label: string; type?: "date" | "mobile" | "percent" | "code"; aliases?: string[]; required?: boolean }
export interface Line { text: string; confidence: number | null; page: number; box?: [number, number, number, number] }
export interface Extracted { value: string; confidence: number | null; page: number; box?: [number, number, number, number] }

/** Indian day-month-year order. Anything else is left exactly as read, for a person to correct. */
export function isoDate(v: string): string | null {
  const m = v.match(/^(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{4})$/), iso = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const [y, mo, d] = m ? [+m[3], +m[2], +m[1]] : iso ? [+iso[1], +iso[2], +iso[3]] : [0, 0, 0];
  const at = new Date(Date.UTC(y, mo - 1, d));
  return y > 1900 && at.getUTCMonth() === mo - 1 && at.getUTCDate() === d ? at.toISOString().slice(0, 10) : null;
}
export function normalise(value: string, type?: TemplateField["type"]): string {
  const v = value.replace(/\s+/g, " ").trim();
  if (type === "date") return isoDate(v) ?? v;
  if (type === "mobile") { const d = v.replace(/[\s-]/g, ""); return /^\d{10}$/.test(d) ? d : v; }
  if (type === "percent") return v.replace(/\s*%$/, "");
  if (type === "code") return v.toUpperCase();
  return v;
}
/** Messages for values a person should look at again. */
export function problem(value: string, field: TemplateField): string | null {
  if (!value) return field.required ? "Missing: required" : "Not found on the form";
  if (field.type === "date" && isoDate(value) === null) return "Not a valid date (use YYYY-MM-DD)";
  if (field.type === "mobile" && !/^\d{10}$/.test(value)) return "Should be 10 digits";
  if (field.type === "percent" && !(/^\d{1,3}$/.test(value) && +value >= 1 && +value <= 100)) return "Should be 1 to 100";
  return null;
}
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ +/g, "\\s*");
export function extractFields(fields: TemplateField[], lines: Line[]): Record<string, Extracted> {
  const labels = fields.flatMap((f) => [...(f.aliases ?? []), f.label].map((a) => ({ f, a: a.toLowerCase() }))).sort((x, y) => y.a.length - x.a.length);
  const out: Record<string, Extracted> = {};
  for (const l of lines) {
    for (const { f, a } of labels) {
      if (out[f.key]) continue;
      const m = l.text.match(new RegExp(`^\\W{0,3}${escape(a)}\\s*[:\\-–]\\s*(.+)$`, "iu"));
      const value = m && normalise(m[1].replace(/^[_.\s]+|[_\s]+$/g, ""), f.type);
      if (value) { out[f.key] = { value, confidence: l.confidence, page: l.page, box: l.box }; break; }
    }
  }
  return out;
}
