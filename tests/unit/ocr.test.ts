import { describe, expect, it } from "vitest";
import { extractFields, isoDate, problem, type TemplateField } from "@/lib/ocr/fields";
import { parseTsv } from "@/lib/ocr/tsv";
import { validateUpload } from "@/lib/upload";

const fields: TemplateField[] = [
  { key: "name", label: "Full name", aliases: ["name"], required: true }, { key: "dob", label: "Date of birth", type: "date" },
  { key: "mobile", label: "Mobile", type: "mobile" }, { key: "nominee1Name", label: "Nominee 1 name" },
];
const line = (text: string, confidence = 90) => ({ text, confidence, page: 1 });

describe("field extraction", () => {
  it("reads labelled lines and keeps confidence", () => {
    const out = extractFields(fields, [line("Nominee 1 name: Demo Kin"), line("Name : Demo Person", 61), line("Date of birth - 05/06/1992"), line("Mobile: 90000 00931")]);
    expect(out.name).toMatchObject({ value: "Demo Person", confidence: 61 });
    expect([out.dob.value, out.mobile.value, out.nominee1Name.value]).toEqual(["1992-06-05", "9000000931", "Demo Kin"]);
  });
  it("does not guess: blank, unlabelled or unreadable values stay as they are", () => {
    expect(extractFields(fields, [line("Full name: ______"), line("Demo Person"), line("name of the office Demo")])).toEqual({});
    expect(extractFields(fields, [line("Date of birth: 3l/O2/199?")]).dob.value).toBe("3l/O2/199?");
    expect(isoDate("31/02/1990")).toBeNull();
    expect(problem("", fields[0])).toMatch(/Missing/);
    expect(problem("12345", fields[2])).toMatch(/10 digits/);
  });
  it("groups tesseract words into lines with the weakest confidence and a relative box", () => {
    const row = (level: number, line_: number, x: number, w: number, conf: number, text: string) => [level, 1, 1, 1, line_, 1, x, 10, w, 20, conf, text].join("\t");
    const [l] = parseTsv(["header", row(1, 0, 0, 200, -1, ""), row(5, 1, 10, 40, 96, "Name:"), row(5, 1, 60, 40, 42, "Demo")].join("\n"), 2);
    expect(l).toMatchObject({ text: "Name: Demo", confidence: 42, page: 2 });
    expect(l.box![0]).toBeCloseTo(0.05);
  });
  it("refuses a PDF that carries scripts", () => {
    const pdf = (body: string) => new TextEncoder().encode(`%PDF-1.7\n${body}\n%%EOF`);
    expect(validateUpload(pdf("<< /Type /Page >>"), "document")).toEqual({ mime: "application/pdf" });
    expect(validateUpload(pdf("<< /OpenAction << /S /JavaScript >> >>"), "document")).toHaveProperty("error");
  });
});
