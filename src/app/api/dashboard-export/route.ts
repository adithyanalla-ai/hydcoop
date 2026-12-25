import ExcelJS from "exceljs";
import { getSession } from "@/lib/session";
import { rpc, UserError } from "@/data/rpc";
import { toCsv, csvSafeCell } from "@/lib/import";
import { period } from "@/lib/period";
import { METRICS, type Row } from "@/lib/metrics";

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
  if (u.get("format") === "xlsx") {
    const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Records");
    ws.addRows(table.map((r) => r.map(csvSafeCell)));
    ws.getRow(1).font = { bold: true }; ws.columns.forEach((c) => (c.width = 20));
    return new Response(await wb.xlsx.writeBuffer(), { headers: headers("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx") });
  }
  return new Response("\uFEFF" + toCsv(table), { headers: headers("text/csv; charset=utf-8", "csv") });
}
