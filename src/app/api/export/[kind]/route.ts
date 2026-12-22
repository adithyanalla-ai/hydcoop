import { getSession } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { toCsv } from "@/lib/import";

const KINDS = ["recovery", "requests", "failed-imports"];
export async function GET(_: Request, { params }: { params: Promise<{ kind: string }> }) {
  const me = await getSession();
  if (!me?.roles.length) return new Response("Unauthorised", { status: 401 });
  if (!me.perms.includes("reports")) return new Response("Forbidden", { status: 403 });
  const kind = (await params).kind;
  if (!KINDS.includes(kind)) return new Response("Not found", { status: 404 });
  const rows = await rpc<(string | number)[][]>("admin_export", { p_kind: kind });
  return new Response("\uFEFF" + toCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}.csv"` } });
}
