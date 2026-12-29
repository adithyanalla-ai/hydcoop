// Writes docs/MIGRATION_GUIDE.md from the import definitions, so the guide cannot drift from the templates.
//   npx tsx scripts/import-guide.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { IMPORT_KINDS, IMPORT_RULES, toCsv } from "../src/lib/import.ts";

const head = `# Migration and import guide

No Smart CBS export format has been assumed or confirmed. Obtain one real export of each kind, with the meaning
of every column, before any real load. Test with fictional or redacted files on a separate project.

## Steps for every file
1. **Data Imports** → download the template, or use the export as it is.
2. Upload, then match each field to a column.
3. **Validate and preview**: nothing is loaded. Read the row errors, correct the source and upload again.
4. A second officer checks the totals against the source report and chooses **Execute import**.
5. Compare balances with the source and settle every item under Reconciliation.

Each upload has its own batch record. An executed batch cannot run again. Load in the order listed: members first,
then service details, nominees, balances, loans, sureties and demands.

Blank CSV templates for every type are in the import-templates folder beside this guide. The signed-in screen also offers Excel
templates with instructions. Column names are assumptions until checked against real exports.

## Import types
`;
const body = Object.entries(IMPORT_KINDS).map(([k, v]) =>
  `### ${v.label}\n${IMPORT_RULES[k]}\n\nColumns: ${v.columns.map((c) => `${c.label}${c.required ? "*" : ""}`).join(", ")}\n`).join("\n");
const foot = `
\\* required. Bank statements are imported under Reconciliation, not here.

## Exceptions report
Reports → failed import rows downloads every rejected row with its reason.
`;
writeFileSync(new URL("../docs/MIGRATION_GUIDE.md", import.meta.url), head + "\n" + body + foot);

// Blank templates: headings only, so no sample row can be loaded by mistake.
const dir = new URL("../docs/import-templates/", import.meta.url);
mkdirSync(dir, { recursive: true });
for (const [k, v] of Object.entries(IMPORT_KINDS)) writeFileSync(new URL(`${k}.csv`, dir), toCsv([v.columns.map((c) => c.label)]) + "\r\n");
