import { db, audit } from "@/data/store";
import { getSession } from "@/lib/session";
import { canReadFile } from "@/lib/access";
import { isDemo } from "@/lib/config";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isDemo) return new Response("Not found", { status: 404 });
  const id = (await params).id;
  const f = db().files.find((x) => x.id === id);
  const s = await getSession();
  // Same response for missing and forbidden, so identifiers cannot be probed.
  if (!f || !canReadFile(f, s)) return new Response("Not found", { status: 404 });
  if (s && s.role !== "member" && f.ownerMemberId) audit(s.uid, "Viewed member document", f.id);
  return new Response(Buffer.from(f.bytes), { headers: {
    "Content-Type": f.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${f.mime.startsWith("image/") ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
  } });
}
