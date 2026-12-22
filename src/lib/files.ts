import "server-only";
import { validateUpload } from "./upload";
import { rpc, UserError } from "@/data/rpc";
import { blobs } from "@/data/demo-db";
import { supabase } from "./supabase";
import { isDemo } from "./config";

export type Bucket = "member-photos" | "nominee-photos" | "member-documents" | "nominee-documents" | "grievance-attachments" | "financial-documents" | "public-content";
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" } as const;

/** Validates by file signature, registers the file (the database checks permission), then stores the bytes. */
export async function saveUpload(file: unknown, bucket: Bucket, allow: "image" | "document", owner: string | null): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > 4 * 1024 * 1024) throw new UserError("The file is larger than 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const v = validateUpload(bytes, allow);
  if ("error" in v) throw new UserError(v.error);
  const path = `${owner ?? "public"}/${crypto.randomUUID()}.${EXT[v.mime]}`;
  const name = file.name.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 80) || "upload";
  const id = await rpc<string>("register_file", { p_bucket: bucket, p_path: path, p_name: name, p_mime: v.mime, p_size: bytes.length, p_owner: owner });
  if (isDemo) blobs.set(`${bucket}/${path}`, bytes);
  else {
    const { error } = await (await supabase()).storage.from(bucket).upload(path, bytes, { contentType: v.mime, upsert: false });
    if (error) throw new UserError("The file could not be stored. Please try again.");
  }
  return id;
}
export async function saveUploads(files: unknown[], bucket: Bucket, owner: string) {
  const ids: string[] = [];
  for (const f of files.slice(0, 3)) { const id = await saveUpload(f, bucket, "document", owner); if (id) ids.push(id); }
  return ids;
}
export interface FileMeta { bucket: Bucket; path: string; name: string; mime: string }
/** Returns nothing unless row level security lets this caller see the file. */
export const fileMeta = (id: string) => (/^[0-9a-f-]{36}$/.test(id) ? rpc<FileMeta | null>("file_meta", { p_id: id }) : Promise.resolve(null));
