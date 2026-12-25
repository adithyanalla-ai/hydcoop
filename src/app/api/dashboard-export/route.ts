import ExcelJS from "exceljs";
import { getSession } from "@/lib/session";
import { rpc, UserError } from "@/data/rpc";
import { toCsv, csvSafeCell } from "@/lib/import";
import { period } from "@/lib/period";
import { METRICS, type Row } from "@/lib/metrics";
import { tablePdf, pdfResponse } from "@/lib/pdf";
import { showsFictional } from "@/data/public";
import { formatINR } from "@/lib/money";

/** The same rows as the screen, with the same filters. The database checks the permission and logs the export. */
export async function GET(req: Request) {
  const me = await getSession();
  if (!me?.roles.length) return new Response("Unauthorised", { status: 401 });
  const u = new URL(req.url).searchParams, metric = u.get("metric") ?? "";
  if (!METRICS[metric]) return new Response("Not found", { status: 404 });
  const p = period({ range: u.get("range") ?? undefined, from: u.get("from") ?? undefined, to: u.get("to") ?? undefined });
  let rows: Row[];
  try {
    rows = (await rpc<{ rows: Row[] }>("admin_drill", { p_metric: metric, p_from: p.from, p_to: p.to, p_q: (u.get("q") ?? "").slice(0, 80), p_category: u.get("category") ?? "", p_account: u.get("account") ?? "", p_status: u.get("status") ?? "",
      p_sort: u.get("sort") ?? "date", p_dir: u.get("dir") ?? "desc", p_all: true })).rows;
  } catch (e) { if (e instanceof UserError) return new Response("Forbidden", { status: 403 }); throw e; }
  const table: (string | number)[][] = [["Name", "Society number", "Employee Code", "Reference", "Category", "Account", "Money", "Date", "Amount (INR)", "Status", "Detail"],
    ...rows.map((r) => [r.name, r.society_no ?? "", r.employee_code ?? "", r.ref, r.category ?? "", r.account ?? "", r.direction ?? "", r.on_date ?? "", r.amount === null ? "" : r.amount / 100, r.status ?? "", r.detail ?? ""])];
  const name = `${metric}_${p.from}_${p.to}`;
  const headers = (type: string, ext: string) => ({ "Content-Type": type, "Content-Disposition": `attachment; filename="${name}.${ext}"`, "Cache-Control": "private, no-store" });
  if (u.get("format") === "pdf") {
    // A long PDF is unreadable and slow to build; the spreadsheet formats carry the full list.
    if (rows.length > 2000) return new Response("Too many records for a PDF. Narrow the filters, or download CSV or Excel.", { status: 413 });
    const money = METRICS[metric].money && metric !== "transactions", total = rows.reduce((a, r) => a + (r.amount ?? 0), 0);
    const notice = (await showsFictional()) ? "DEMONSTRATION DATA - not an official record." : "Smart CBS remains the authoritative record.";
    return pdfResponse(await tablePdf(METRICS[metric].label, [notice, `Period: ${p.from} to ${p.to}`, `${rows.length} records${money ? ` - total ${formatINR(total, { paise: true })}` : ""}`],
      ["Name", "Society no.", "Reference", "Category / account", "Money", "Date", "Amount", "Status"],
      rows.map((r) => [r.name, r.society_no ?? "", r.ref, [r.category, r.account].filter(Boolean).join(" / "), r.direction ?? "", r.on_date ?? "", r.amount === null ? "" : formatINR(r.amount, { paise: true }), r.status ?? ""]),
      `Generated ${new Date().toISOString().slice(0, 10)}`, { landscape: true, widths: [2.2, 1.3, 1.6, 1.8, 1, 1, 1.3, 1.1] }), `${name}.pdf`);
  }
  if (u.get("format") === "xlsx") {
    const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Records");
    ws.addRows(table.map((r) => r.map(csvSafeCell)));
    ws.getRow(1).font = { bold: true }; ws.columns.forEach((c) => (c.width = 20));
    return new Response(await wb.xlsx.writeBuffer(), { headers: headers("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx") });
  }
  return new Response("\uFEFF" + toCsv(table), { headers: headers("text/csv; charset=utf-8", "csv") });
}
