import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { backup, restore } from "../../scripts/storage-backup.mjs";

// An in-memory stand-in for Supabase Storage. It proves the script's own logic, not the hosted service.
function fake(seed: Record<string, { public: boolean; files: Record<string, string> }>) {
  const data = structuredClone(seed);
  const ok = <T,>(v: T) => ({ data: v, error: null });
  return { data, storage: {
    listBuckets: async () => ok(Object.entries(data).map(([id, b]) => ({ id, public: b.public }))),
    createBucket: async (id: string) => { data[id] = { public: false, files: {} }; return ok({}); },
    from: (id: string) => ({
      list: async (prefix: string) => {
        const seen = new Map<string, { name: string; id: string | null }>();
        for (const path of Object.keys(data[id].files)) {
          if (prefix && !path.startsWith(prefix + "/")) continue;
          const [name, ...rest] = path.slice(prefix ? prefix.length + 1 : 0).split("/");
          seen.set(name, { name, id: rest.length ? null : path });
        }
        return ok([...seen.values()]);
      },
      download: async (path: string) => ok(new Blob([data[id].files[path]])),
      upload: async (path: string, bytes: Buffer) => {
        if (path in data[id].files) return { data: null, error: { message: "The resource already exists" } };
        data[id].files[path] = bytes.toString();
        return ok({});
      },
    }),
  } };
}

const dirs: string[] = [];
const temp = async () => { const d = await mkdtemp(join(tmpdir(), "sb-")); dirs.push(d); return d; };
afterAll(() => Promise.all(dirs.map((d) => rm(d, { recursive: true, force: true }))));
const source = () => fake({ "member-documents": { public: false, files: { "a/one.pdf": "first", "two.pdf": "second" } }, "public-media": { public: true, files: { "p.jpg": "x" } } });

describe("private storage backup and restore", () => {
  it("copies private files only and restores them with matching checksums", async () => {
    const folder = await temp(), target = fake({});
    expect(await backup(source(), "https://a.example", folder)).toEqual({ buckets: 1, files: 2 });
    expect(await restore(target, "https://b.example", folder)).toEqual({ files: 2, mismatches: [] });
    expect(target.data["member-documents"].files).toEqual({ "a/one.pdf": "first", "two.pdf": "second" });
  });
  it("refuses the source project and public buckets, and reports damage and differing files", async () => {
    const folder = await temp();
    await backup(source(), "https://a.example", folder);
    await expect(restore(fake({}), "https://a.example", folder)).rejects.toThrow(/Refusing/);
    await expect(restore(fake({ "member-documents": { public: true, files: {} } }), "https://b.example", folder)).rejects.toThrow(/public/);
    await writeFile(join(folder, "member-documents", "two.pdf"), "tampered");
    const target = fake({ "member-documents": { public: false, files: { "a/one.pdf": "someone else's" } } });
    expect((await restore(target, "https://b.example", folder)).mismatches).toHaveLength(2);
    expect(target.data["member-documents"].files["a/one.pdf"]).toBe("someone else's");
    expect(JSON.parse(await readFile(join(folder, "manifest.json"), "utf8")).files).toHaveLength(2);
  });
});
