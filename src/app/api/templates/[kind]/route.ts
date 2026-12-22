import { getSession } from "@/lib/session";
import { IMPORT_KINDS, toCsv, type ImportKind } from "@/lib/import";

export async function GET(_: Request, { params }: { params: Promise<{ kind: string }> }) {
  if (!(await getSession())?.perms.includes("imports.stage")) return new Response("Unauthorised", { status: 401 });
  const kind = (await params).kind;
  if (!Object.hasOwn(IMPORT_KINDS, kind)) return new Response("Not found", { status: 404 });
  const cols = IMPORT_KINDS[kind as ImportKind].columns;
  return new Response("\uFEFF" + toCsv([cols.map((c) => c.label), cols.map((c) => c.sample)]), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}-template.csv"` } });
}
