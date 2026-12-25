import { readFileBytes } from "@/lib/files";
import { hasBackend } from "@/lib/config";

/** Same-origin preview of a private file for the review screen. Row level security decides who may read it. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const f = hasBackend ? await readFileBytes((await params).id) : null;
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(f.bytes), { headers: { "Content-Type": f.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(f.name)}` } });
}
