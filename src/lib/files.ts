import "server-only";
import { createHash } from "node:crypto";
import { validateUpload, imageSize, sniff } from "./upload";
import { screen } from "./scan";
import { rpc, UserError } from "@/data/rpc";
import { blobs } from "@/data/demo-db";
import { supabase } from "./supabase";
import { privileged, privilegedUpload } from "./identity";
import { isDemo } from "./config";

/** Refuses unsafe files before any record refers to them. A refused file is logged and, where the server holds the
    service key, kept in the private quarantine bucket, which no application role can read. */
export async function screenUpload(bytes: Uint8Array, online = false) {
  const mime = sniff(bytes);
  if (!mime) return;
  const result = await screen(bytes, mime);
  if (result.clean) return;
  if (result.quarantine) {
    const sha = createHash("sha256").update(bytes).digest("hex");
    let path: string | null = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.quarantine`;
    try {
      if (isDemo) blobs.set(`quarantine/${path}`, bytes);
      else await privilegedUpload("quarantine", path, bytes, "application/octet-stream");
    } catch { path = null; }
    const record = { p_sha: sha, p_size: bytes.length, p_reason: result.reason, p_path: path };
    try { if (online) await privileged("quarantine_record_online", record); else await rpc("quarantine_record", record); }
    catch { console.error("quarantine record failed"); }
  }
  throw new UserError(`The file was refused. ${result.reason}`);
}

export type Bucket = "member-photos" | "nominee-photos" | "member-documents" | "nominee-documents" | "grievance-attachments" | "financial-documents" | "public-content";
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" } as const;

/** Validates by file signature, registers the file (the database checks permission), then stores the bytes. */
export async function saveUpload(file: unknown, bucket: Bucket, allow: "image" | "document", owner: string | null): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > 4 * 1024 * 1024) throw new UserError("The file is larger than 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  await screenUpload(bytes);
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
/** Scans of a membership application. They belong to no member until the application is approved. */
export async function saveApplicationDoc(file: unknown, applicationId: string, ref: string, kind: string) {
  if (!(file instanceof File) || file.size === 0) throw new UserError("Choose a file.");
  if (file.size > 4 * 1024 * 1024) throw new UserError("The file is larger than 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  await screenUpload(bytes);
  const v = validateUpload(bytes, "document");
  if ("error" in v) throw new UserError(v.error);
  const path = `applications/${applicationId}/${crypto.randomUUID()}.${EXT[v.mime]}`;
  // Stored first: if registering fails the object has no file row, so nobody can read it.
  if (isDemo) blobs.set(`member-documents/${path}`, bytes);
  else {
    const { error } = await (await supabase()).storage.from("member-documents").upload(path, bytes, { contentType: v.mime, upsert: false });
    if (error) throw new UserError("The file could not be stored. Please try again.");
  }
  await rpc("application_attach", { p_ref: ref, p_kind: kind, p_path: path, p_name: file.name.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 80) || "upload", p_mime: v.mime, p_size: bytes.length });
}
export async function saveUploads(files: unknown[], bucket: Bucket, owner: string) {
  const ids: string[] = [];
  for (const f of files.slice(0, 3)) { const id = await saveUpload(f, bucket, "document", owner); if (id) ids.push(id); }
  return ids;
}
const cleanName = (n: string) => n.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 80) || "upload";
async function checked(file: unknown, allow: "image" | "document", online = false) {
  if (!(file instanceof File) || file.size === 0) throw new UserError("Choose a file.");
  if (file.size > 4 * 1024 * 1024) throw new UserError("The file is larger than 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  await screenUpload(bytes, online);
  const v = validateUpload(bytes, allow);
  if ("error" in v) throw new UserError(v.error);
  return { bytes, mime: v.mime, name: cleanName(file.name) };
}
/** A scanned form or its photographs. The original is stored once and never rewritten. */
export async function saveDigiFile(file: unknown, doc: { id: string; ref: string }, kind: string, replaces: string | null = null) {
  const f = await checked(file, kind === "page" || kind === "support" ? "document" : "image");
  const path = `digitisation/${doc.id}/${crypto.randomUUID()}.${EXT[f.mime]}`, size = imageSize(f.bytes);
  await store("member-documents", path, f.bytes, f.mime);
  await rpc("digi_attach", { p_ref: doc.ref, p_kind: kind, p_path: path, p_name: f.name, p_mime: f.mime, p_size: f.bytes.length,
    p_sha: createHash("sha256").update(f.bytes).digest("hex"), p_width: size?.width ?? null, p_height: size?.height ?? null, p_replaces: replaces });
}
/** An upload by an online applicant, who has no account: the web server stores it with its own key. */
export async function saveOnlineDoc(file: unknown, ref: string, kind: string) {
  if (!(file instanceof File) || file.size === 0) return;
  // The reference is checked first so that strangers cannot fill the quarantine.
  const id = await privileged<string | null>("application_upload_slot", { p_ref: ref });
  if (!id) return; // the same answer whether or not the reference exists
  const f = await checked(file, kind === "member-photo" || kind === "nominee-photo" ? "image" : "document", true);
  const path = `applications/${id}/${crypto.randomUUID()}.${EXT[f.mime]}`;
  if (isDemo) blobs.set(`member-documents/${path}`, f.bytes);
  else await privilegedUpload("member-documents", path, f.bytes, f.mime);
  await privileged("application_attach_online", { p_ref: ref, p_kind: kind, p_path: path, p_name: f.name, p_mime: f.mime, p_size: f.bytes.length });
}
async function store(bucket: Bucket, path: string, bytes: Uint8Array, mime: string) {
  if (isDemo) return void blobs.set(`${bucket}/${path}`, bytes);
  const { error } = await (await supabase()).storage.from(bucket).upload(path, bytes, { contentType: mime, upsert: false });
  if (error) throw new UserError("The file could not be stored. Please try again.");
}
/** The stored bytes, if row level security lets this caller read the file. */
export async function readFileBytes(id: string): Promise<(FileMeta & { bytes: Uint8Array }) | null> {
  const f = await fileMeta(id);
  if (!f) return null;
  if (isDemo) { const bytes = blobs.get(`${f.bucket}/${f.path}`); return bytes ? { ...f, bytes } : null; }
  const { data } = await (await supabase()).storage.from(f.bucket).download(f.path);
  return data ? { ...f, bytes: new Uint8Array(await data.arrayBuffer()) } : null;
}
export interface FileMeta { bucket: Bucket; path: string; name: string; mime: string }
/** Returns nothing unless row level security lets this caller see the file. */
export const fileMeta = (id: string) => (/^[0-9a-f-]{36}$/.test(id) ? rpc<FileMeta | null>("file_meta", { p_id: id }) : Promise.resolve(null));
