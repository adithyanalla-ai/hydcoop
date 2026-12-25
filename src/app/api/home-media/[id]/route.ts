import { homeMedia } from "@/data/home";
import { readFileBytes } from "@/lib/files";

/** Serves only photographs an officer has chosen to show. Cached briefly, so hiding one takes effect within minutes. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const photo = (await homeMedia()).photos.find((p) => p.id === id);
  const file = photo && (await readFileBytes(photo.fileId));
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(file.bytes), { headers: { "Content-Type": file.mime, "Cache-Control": "public, max-age=600", "X-Content-Type-Options": "nosniff" } });
}
