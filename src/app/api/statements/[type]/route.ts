import ExcelJS from "exceljs";
import { getSession } from "@/lib/session";
import { memberById } from "@/data/queries";
import { buildStatement } from "@/lib/statement";
import { tablePdf, pdfResponse } from "@/lib/pdf";
import { toCsv } from "@/lib/import";

export async function GET(req: Request, { params }: { params: Promise<{ type: string }> }) {
  const s = await getSession();
  if (!s || s.role !== "member") return new Response("Unauthorised", { status: 401 });
  const member = memberById(s.uid)!;
  const q = Object.fromEntries(new URL(req.url).searchParams);
  const type = (await params).type;
  const st = buildStatement(member, type, q);
  if (!st) return new Response("Not found", { status: 404 });
  const name = `${type}-statement`;
  if (q.format === "csv") return new Response("\uFEFF" + toCsv([st.head, ...st.rows]), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"` } });
  if (q.format === "xlsx") {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet("Statement");
    ws.addRows([["DEMONSTRATION DATA - " + st.title], [member.name, member.societyNo], [], st.head, ...st.rows]);
    ws.getRow(4).font = { bold: true }; ws.columns.forEach((c) => (c.width = 22));
    return new Response(await wb.xlsx.writeBuffer(), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${name}.xlsx"` } });
  }
  return pdfResponse(await tablePdf(st.title, [`Member: ${member.name}   Society no: ${member.societyNo}`, "DEMONSTRATION DATA - not an official record."], st.head, st.rows, `Generated ${new Date().toISOString().slice(0, 10)}`), `${name}.pdf`);
}
