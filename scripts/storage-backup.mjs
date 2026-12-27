// Backup and restore of the private storage buckets, with a checksum for every file.
//   node scripts/storage-backup.mjs backup  <folder>   reads SOURCE_SUPABASE_URL + SOURCE_SERVICE_ROLE_KEY
//   node scripts/storage-backup.mjs restore <folder>   reads TARGET_SUPABASE_URL + TARGET_SERVICE_ROLE_KEY
// The backup folder holds private documents: keep it encrypted, off the repository, and delete it after a drill.
// Restore never overwrites a file and refuses the project the backup came from.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

export const sha256 = (b) => createHash("sha256").update(b).digest("hex");
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

async function walk(bucket, prefix = "") {
  const out = [];
  for (let offset = 0; ; offset += 100) {
    const page = must(await bucket.list(prefix, { limit: 100, offset, sortBy: { column: "name", order: "asc" } }));
    for (const e of page) {
      const path = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.id === null) out.push(...(await walk(bucket, path)));
      else out.push({ path, mime: e.metadata?.mimetype ?? "application/octet-stream" });
    }
    if (page.length < 100) return out;
  }
}

function inside(folder, ...parts) {
  const p = resolve(folder, ...parts);
  if (!p.startsWith(resolve(folder) + sep)) throw new Error(`Unsafe path in storage: ${parts.join("/")}`);
  return p;
}

export async function backup(client, source, folder) {
  const files = [], buckets = must(await client.storage.listBuckets()).filter((b) => !b.public);
  for (const b of buckets) {
    const bucket = client.storage.from(b.id);
    for (const f of await walk(bucket)) {
      const bytes = Buffer.from(await must(await bucket.download(f.path)).arrayBuffer());
      const to = inside(folder, b.id, f.path);
      await mkdir(dirname(to), { recursive: true });
      await writeFile(to, bytes, { mode: 0o600 });
      files.push({ bucket: b.id, path: f.path, mime: f.mime, size: bytes.length, sha256: sha256(bytes) });
    }
  }
  await writeFile(join(folder, "manifest.json"), JSON.stringify({ source, at: new Date().toISOString(), files }, null, 1), { mode: 0o600 });
  return { buckets: buckets.length, files: files.length };
}

export async function restore(client, target, folder) {
  const manifest = JSON.parse(await readFile(join(folder, "manifest.json"), "utf8"));
  if (new URL(target).host === new URL(manifest.source).host) throw new Error("Refusing to restore into the project the backup came from.");
  const existing = new Map(must(await client.storage.listBuckets()).map((b) => [b.id, b]));
  const bad = [];
  for (const f of manifest.files) {
    if (!existing.has(f.bucket)) {
      must(await client.storage.createBucket(f.bucket, { public: false }));
      existing.set(f.bucket, { public: false });
    }
    if (existing.get(f.bucket).public) throw new Error(`Bucket ${f.bucket} is public in the target. Nothing private may be restored there.`);
    const bytes = await readFile(inside(folder, f.bucket, f.path));
    if (sha256(bytes) !== f.sha256) { bad.push(`${f.bucket}/${f.path}: backup copy is damaged`); continue; }
    const bucket = client.storage.from(f.bucket);
    const up = await bucket.upload(f.path, bytes, { contentType: f.mime, upsert: false });
    if (up.error && !/exist/i.test(up.error.message)) throw new Error(up.error.message);
    const back = Buffer.from(await must(await bucket.download(f.path)).arrayBuffer());
    if (sha256(back) !== f.sha256) bad.push(`${f.bucket}/${f.path}: restored file differs`);
  }
  return { files: manifest.files.length, mismatches: bad };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, folder] = process.argv.slice(2);
  const side = mode === "backup" ? "SOURCE" : "TARGET";
  const url = process.env[`${side}_SUPABASE_URL`], key = process.env[`${side}_SERVICE_ROLE_KEY`];
  if (!["backup", "restore"].includes(mode) || !folder || !url || !key) {
    console.error(`Usage: node scripts/storage-backup.mjs backup|restore <folder>, with ${side}_SUPABASE_URL and ${side}_SERVICE_ROLE_KEY set.`);
    process.exit(2);
  }
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient(url, key, { auth: { persistSession: false } });
  await mkdir(folder, { recursive: true });
  const result = await (mode === "backup" ? backup : restore)(client, url, folder);
  console.log(result);
  if (result.mismatches?.length) process.exit(1);
}
