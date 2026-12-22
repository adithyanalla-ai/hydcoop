import { getSession } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { toCsv } from "@/lib/import";
import { range } from "@/components/History";
import type { RegisterRow } from "@/data/types";

export async function GET(req: Request) {
  const me = await getSession();
  if (!me?.roles.length) return new Response("Unauthorised", { status: 401 });
  if (!me.perms.includes("correspondence")) return new Response("Forbidden", { status: 403 });
  const q = new URL(req.url).searchParams;
  const rows = await rpc<RegisterRow[]>("register_list", { p_direction: q.get("direction")?.slice(0, 10) ?? "", ...range(q.get("from") ?? "", q.get("to") ?? ""), p_q: q.get("q")?.slice(0, 60) ?? "" });
  const out = [["Number", "Register", "Date", "From or to", "Subject", "Mode", "Their reference", "Handled by", "Remarks", "Cancelled because"],
    ...rows.map((r) => [r.reference, r.direction, r.date, r.party, r.subject, r.mode ?? "", r.their_reference ?? "", r.handled_by ?? "", r.remarks ?? "", r.cancel_reason ?? ""])];
  return new Response("\uFEFF" + toCsv(out), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="registers.csv"', "Cache-Control": "private, no-store" } });
}
