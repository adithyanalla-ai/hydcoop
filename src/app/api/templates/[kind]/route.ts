import ExcelJS from "exceljs";
import { getSession } from "@/lib/session";
import { IMPORT_KINDS, IMPORT_RULES, toCsv, type Column, type ImportKind } from "@/lib/import";

const HINT = { text: "Text", society: "Society number", money: "Rupees, e.g. 1500.00", date: "YYYY-MM-DD", month: "YYYY-MM", int: "Whole number", mobile: "10 digits" } as const;

export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  if (!(await getSession())?.perms.includes("imports.stage")) return new Response("Unauthorised", { status: 401 });
  const kind = (await params).kind;
  if (!Object.hasOwn(IMPORT_KINDS, kind)) return new Response("Not found", { status: 404 });
  const def = IMPORT_KINDS[kind as ImportKind];
  const cols = def.columns as Column[];
  if (new URL(req.url).searchParams.get("format") === "csv")
    return new Response("\uFEFF" + toCsv([cols.map((c) => c.label), cols.map((c) => c.sample)]), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}-template.csv"` } });
  const wb = new ExcelJS.Workbook();
  // The importer reads the first sheet only, so the instructions live on the second.
  const data = wb.addWorksheet("Data");
  data.addRows([cols.map((c) => c.label), cols.map((c) => c.sample)]);
  data.getRow(1).font = { bold: true };
  data.columns.forEach((col) => { col.width = 24; col.numFmt = "@"; });
  const help = wb.addWorksheet("Instructions");
  help.addRows([[def.label], [IMPORT_RULES[kind as ImportKind]], ["Replace the fictional example row on the Data sheet before uploading."], [], ["Column", "Required", "Format"], ...cols.map((c) => [c.label, c.required ? "Yes" : "No", HINT[c.kind]])]);
  help.getColumn(1).width = 28; help.getColumn(3).width = 28;
  return new Response(await wb.xlsx.writeBuffer(), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${kind}-template.xlsx"` } });
}
