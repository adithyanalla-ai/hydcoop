import "server-only";
import { db, uid, today } from "@/data/store";
import { validateUpload } from "./upload";

export async function saveUpload(file: unknown, allow: "image" | "document", opts: { ownerMemberId?: string; uploadedBy: string; public?: boolean }): Promise<{ id: string } | { error: string } | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > 4 * 1024 * 1024) return { error: "The file is larger than 4 MB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const v = validateUpload(bytes, allow);
  if ("error" in v) return v;
  const id = uid("f") + crypto.randomUUID().slice(0, 8);
  const name = file.name.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 80) || "upload";
  db().files.push({ id, name, mime: v.mime, bytes, at: today(), public: false, ...opts });
  return { id };
}
