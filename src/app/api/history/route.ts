import { getSession } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { toCsv } from "@/lib/import";
import { range } from "@/components/History";
import type { HistoryRow } from "@/data/types";

export async function GET(req: Request) {
  if (!(await getSession())) return new Response("Unauthorised", { status: 401 });
  const q = new URL(req.url).searchParams, member = q.get("member");
  let rows: HistoryRow[];
  // The database decides whose rows these are: a member always receives only their own.
  try { rows = await rpc<HistoryRow[]>("member_history", { p_member: member && /^[0-9a-f-]{36}$/.test(member) ? member : null, ...range(q.get("from") ?? "", q.get("to") ?? "") }); }
  catch { return new Response("Forbidden", { status: 403 }); }
  const out = [["Date", "Type", "Account", "Details", "Reference", "Amount (Rs)"], ...rows.map((r) => [r.date, r.source, r.account, r.detail, r.ref ?? "", r.amount / 100])];
  return new Response("\uFEFF" + toCsv(out), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="transactions.csv"', "Cache-Control": "private, no-store" } });
}
