// Writes the financial explanations and screen phrases to a sheet for native Telugu and Hindi reviewers.
import { writeFileSync } from "node:fs";
import { GLOSSARY } from "../src/lib/glossary";
import { UI_STRINGS } from "../src/lib/ui-strings";
const cell = (s: string) => `"${s.replace(/"/g, '""')}"`;
const rows = [["Section", "Key", "English", "Telugu", "Hindi", "Reviewer comment"]];
for (const [key, g] of Object.entries(GLOSSARY)) for (const part of ["name", "means", "know"] as const) rows.push(["Financial explanation", `${key}.${part}`, g.en[part], g.te[part], g.hi[part], ""]);
UI_STRINGS.forEach(([en, te, hi], i) => rows.push(["Screen phrase", String(i + 1), en, te, hi, ""]));
writeFileSync("docs/TRANSLATION_REVIEW.csv", "\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n");
console.log(rows.length - 1);
