import "server-only";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { seedDemo } from "./demo-seed";

/** Demo mode only: an in-memory PostgreSQL running the real migrations, so demo and production share every rule. */
const g = globalThis as { __pg?: Promise<PGlite>; __blobs?: Map<string, Uint8Array> };
export const blobs = (g.__blobs ??= new Map<string, Uint8Array>());

async function build() {
  const root = path.join(process.cwd(), "supabase");
  const db = await PGlite.create({ extensions: { pgcrypto } });
  const files = ["tests/shim.sql", ...(await readdir(path.join(root, "migrations"))).sort().map((f) => `migrations/${f}`), "seed/reference.sql"];
  for (const f of files) await db.exec(await readFile(path.join(root, f), "utf8"));
  await seedDemo(db);
  return db;
}
export const demoDb = () => (g.__pg ??= build().catch((e) => { g.__pg = undefined; throw e; }));

/** Runs as the database role a Supabase request would use. */
export async function asUser<T>(uid: string | null, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return (await demoDb()).transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [uid ?? ""]);
    await tx.exec(`set local role ${uid ? "authenticated" : "anon"}`);
    return fn(tx);
  });
}
