import { fileMeta } from "@/lib/files";
import { supabase } from "@/lib/supabase";
import { blobs } from "@/data/demo-db";
import { isDemo, hasBackend } from "@/lib/config";

const NOT_FOUND = () => new Response("Not found", { status: 404 });
/** Access is decided by row level security on the file record; missing and forbidden look the same. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!hasBackend) return NOT_FOUND();
  const f = await fileMeta((await params).id);
  if (!f) return NOT_FOUND();
  if (!isDemo) {
    const { data } = await (await supabase()).storage.from(f.bucket).createSignedUrl(f.path, 60, f.mime.startsWith("image/") ? undefined : { download: f.name });
    return data ? new Response(null, { status: 307, headers: { Location: data.signedUrl, "Cache-Control": "private, no-store" } }) : NOT_FOUND();
  }
  const bytes = blobs.get(`${f.bucket}/${f.path}`);
  if (!bytes) return NOT_FOUND();
  return new Response(Buffer.from(bytes), { headers: {
    "Content-Type": f.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${f.mime.startsWith("image/") ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
  } });
}
