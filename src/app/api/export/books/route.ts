import ExcelJS from "exceljs";
import { getSession } from "@/lib/session";
import { rpc, UserError } from "@/data/rpc";
import { toCsv, csvSafeCell } from "@/lib/import";
import { tablePdf, pdfResponse } from "@/lib/pdf";
import { reportArgs, reportCell, today, type Report } from "@/lib/finance";

export async function GET(req: Request) {
  const me = await getSession();
  if (!me?.roles.length) return new Response("Unauthorised", { status: 401 });
  const q = Object.fromEntries(new URL(req.url).searchParams);
  let r: Report;
  try { r = await rpc<Report>("books_report", reportArgs(q)); }
  catch (e) { return new Response(e instanceof UserError ? e.message : "Forbidden", { status: e instanceof UserError ? 400 : 403 }); }
  const name = reportArgs(q).p_report;
  await rpc("export_note", { p_what: `books: ${name}`, p_rows: r.rows.length });
  if (q.format === "pdf") return pdfResponse(await tablePdf(r.title, [`Generated ${today()}`], r.head, r.rows.map((x) => x.map((v, i) => reportCell(r, v, i))), "Computer generated from posted records.", { landscape: r.head.length > 5 }), `${name}.pdf`);
  // Spreadsheets carry rupees as numbers so that they can be totalled.
  const rows = [r.head, ...r.rows.map((x) => x.map((v, i) => (v === null ? "" : r.money.includes(i) && v !== "" ? Number(v) / 100 : v)))];
  const headers = (type: string, ext: string) => ({ "Content-Type": type, "Content-Disposition": `attachment; filename="${name}.${ext}"`, "Cache-Control": "private, no-store" });
  if (q.format === "xlsx") {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet("Report");
    ws.addRows(rows.map((x) => x.map((v) => (typeof v === "number" ? v : csvSafeCell(v)))));
    ws.getRow(1).font = { bold: true }; ws.columns.forEach((c) => (c.width = 22));
    return new Response(await wb.xlsx.writeBuffer(), { headers: headers("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx") });
  }
  return new Response("\uFEFF" + toCsv(rows), { headers: headers("text/csv; charset=utf-8", "csv") });
}
