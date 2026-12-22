import ExcelJS from "exceljs";
import { getSession } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { toCsv, csvSafeCell } from "@/lib/import";
import { REPORTS } from "@/lib/reports";

export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const me = await getSession();
  if (!me?.roles.length) return new Response("Unauthorised", { status: 401 });
  const kind = (await params).kind;
  const def = REPORTS.find((r) => r.kind === kind);
  if (!def) return new Response("Not found", { status: 404 });
  if (!me.perms.includes("reports") || (def.needs && !me.perms.includes(def.needs))) return new Response("Forbidden", { status: 403 });
  const rows = await rpc<(string | number)[][]>("admin_export", { p_kind: kind });
  const headers = (type: string, ext: string) => ({ "Content-Type": type, "Content-Disposition": `attachment; filename="${kind}.${ext}"`, "Cache-Control": "private, no-store" });
  if (new URL(req.url).searchParams.get("format") === "xlsx") {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet("Report");
    ws.addRows(rows.map((r) => r.map(csvSafeCell)));
    ws.getRow(1).font = { bold: true }; ws.columns.forEach((c) => (c.width = 22));
    return new Response(await wb.xlsx.writeBuffer(), { headers: headers("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx") });
  }
  return new Response("\uFEFF" + toCsv(rows), { headers: headers("text/csv; charset=utf-8", "csv") });
}
