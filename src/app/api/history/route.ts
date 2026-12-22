import { getSession } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { toCsv } from "@/lib/import";
import { filterHistory, type HistoryQuery } from "@/lib/history";
import { tablePdf, pdfResponse } from "@/lib/pdf";
import { showsFictional } from "@/data/public";
import { formatINR } from "@/lib/money";
import type { HistoryRow } from "@/data/types";

export async function GET(req: Request) {
  if (!(await getSession())) return new Response("Unauthorised", { status: 401 });
  const q = Object.fromEntries(new URL(req.url).searchParams) as HistoryQuery & { member?: string; format?: string };
  let rows: HistoryRow[];
  // The database decides whose rows these are: a member always receives only their own.
  try { rows = await rpc<HistoryRow[]>("member_history", { p_member: q.member && /^[0-9a-f-]{36}$/.test(q.member) ? q.member : null }); }
  catch { return new Response("Forbidden", { status: 403 }); }
  const found = filterHistory(rows, q);
  const notice = (await showsFictional()) ? "DEMONSTRATION DATA - not an official record." : "Smart CBS remains the authoritative record.";
  if (q.format === "pdf") return pdfResponse(await tablePdf("Transaction history", [notice, `${found.length} entries`], ["Date", "Transaction", "Account", "Credit/Debit", "Amount", "Closing"],
    found.map((r) => [r.date, r.id, r.account, r.type, formatINR(r.amount), r.closing === null ? "-" : formatINR(r.closing)]), `Generated ${new Date().toISOString().slice(0, 10)}`), "transactions.pdf");
  const out = [[notice], ["Date", "Transaction", "Category", "Account", "Details", "Source reference", "Credit/Debit", "Amount (Rs)", "Opening (Rs)", "Closing (Rs)", "Status"],
    ...found.map((r) => [r.date, r.id, r.source, r.account, r.detail, r.ref ?? "", r.type, r.amount / 100, r.opening === null ? "" : r.opening / 100, r.closing === null ? "" : r.closing / 100, r.status])];
  return new Response("\uFEFF" + toCsv(out), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="transactions.csv"', "Cache-Control": "private, no-store" } });
}
