import { db, audit } from "@/data/store";
import { getSession } from "@/lib/session";
import { can } from "@/lib/permissions";
import { toCsv } from "@/lib/import";
import { demandTotal, demandPending } from "@/data/queries";

export async function GET(_: Request, { params }: { params: Promise<{ kind: string }> }) {
  const s = await getSession();
  if (!s || s.role === "member") return new Response("Unauthorised", { status: 401 });
  if (!can(s.role, "reports")) return new Response("Forbidden", { status: 403 });
  const kind = (await params).kind;
  const name = (id: string) => db().members.find((m) => m.id === id)!;
  let rows: (string | number)[][];
  if (kind === "recovery") rows = [["Month", "Society no", "Demand (Rs)", "Recovered (Rs)", "Pending (Rs)"], ...db().demands.map((d) => [d.month, name(d.memberId).societyNo, demandTotal(d) / 100, d.recovered / 100, demandPending(d) / 100])];
  else if (kind === "requests") rows = [["Reference", "Category", "Submitted", "Status"], ...db().requests.map((r) => [r.ref, r.category, r.submitted, r.status])];
  else if (kind === "failed-imports") rows = [["File", "Line", "Society no", "Problems"], ...db().imports.flatMap((b) => b.rows.filter((r) => r.errors.length || r.mismatches.length).map((r) => [b.file, r.line, r.societyNo, [...r.errors, ...r.mismatches.map((x) => "Mismatch: " + x)].join("; ")]))];
  else return new Response("Not found", { status: 404 });
  audit(s.uid, "Exported report", kind);
  return new Response("\uFEFF" + toCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}.csv"` } });
}
