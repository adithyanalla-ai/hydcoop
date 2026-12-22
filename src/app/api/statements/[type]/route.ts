import ExcelJS from "exceljs";
import { getSession } from "@/lib/session";
import { bundle, mySureties } from "@/data/member";
import { buildStatement } from "@/lib/statement";
import { tablePdf, pdfResponse } from "@/lib/pdf";
import { toCsv } from "@/lib/import";
import { showsFictional } from "@/data/public";

export async function GET(req: Request, { params }: { params: Promise<{ type: string }> }) {
  if (!(await getSession())?.memberId) return new Response("Unauthorised", { status: 401 });
  // The bundle is scoped to the signed-in member; no member id is taken from the request.
  const data = await bundle();
  const member = data.member!;
  const q = Object.fromEntries(new URL(req.url).searchParams);
  const type = (await params).type;
  const st = buildStatement(data, type, q, type === "sureties" ? await mySureties() : []);
  if (!st) return new Response("Not found", { status: 404 });
  const name = `${type.replace(/[^a-z]/g, "")}-statement`;
  const notice = (await showsFictional()) ? "DEMONSTRATION DATA - not an official record." : `Records as of ${data.asOf ?? "not yet imported"}. Smart CBS remains the authoritative record.`;
  if (q.format === "csv") return new Response("\uFEFF" + toCsv([st.head, ...st.rows]), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"` } });
  if (q.format === "xlsx") {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet("Statement");
    ws.addRows([[st.title], [notice], [member.name, member.societyNo], [], st.head, ...st.rows]);
    ws.getRow(5).font = { bold: true }; ws.columns.forEach((c) => (c.width = 22));
    return new Response(await wb.xlsx.writeBuffer(), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${name}.xlsx"` } });
  }
  return pdfResponse(await tablePdf(st.title, [`Member: ${member.name}   Society no: ${member.societyNo}`, notice], st.head, st.rows, `Generated ${new Date().toISOString().slice(0, 10)}`), `${name}.pdf`);
}
