import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { parseTsv } from "./tsv";
import type { Line } from "./fields";
import { azureRead, googleRead } from "./cloud";

/**
 * Which reader turns a scan into text is a server setting (OCR_PROVIDER). Nothing is set by default:
 * fields are then typed by hand. A provider outside this server is used only with OCR_EXTERNAL_APPROVED=true.
 */
export interface OcrFile { bytes: Uint8Array; mime: string }
export interface Provider { name: string; read(file: OcrFile, page: number): Promise<Line[]> }
const run = promisify(execFile);

/** Tesseract on the same machine: documents never leave the server. Needs the tesseract and pdftoppm programs. */
const tesseract: Provider = {
  name: "tesseract",
  async read({ bytes, mime }, page) {
    const dir = await mkdtemp(path.join(tmpdir(), "ocr-"));
    try {
      const input = path.join(dir, mime === "application/pdf" ? "in.pdf" : "page-1");
      await writeFile(input, bytes, { mode: 0o600 });
      if (mime === "application/pdf") await run("pdftoppm", ["-r", "200", "-png", "-l", "10", input, path.join(dir, "page")], { timeout: 60_000 });
      const pages = (await readdir(dir)).filter((f) => f.startsWith("page-")).sort();
      const lines: Line[] = [];
      for (const [i, f] of pages.entries()) {
        const { stdout } = await run("tesseract", [path.join(dir, f), "stdout", "-l", process.env.OCR_LANGUAGES || "eng", "tsv"], { timeout: 60_000, maxBuffer: 8e6 });
        lines.push(...parseTsv(stdout, page + i));
      }
      return lines;
    } finally { await rm(dir, { recursive: true, force: true }); }
  },
};
/** A service you host or have approved: POST {mime, content} and receive {lines:[{text, confidence, box}]}. */
const http: Provider = {
  name: "http",
  async read({ bytes, mime }, page) {
    const res = await fetch(process.env.OCR_ENDPOINT!, { method: "POST", signal: AbortSignal.timeout(50_000),
      headers: { "Content-Type": "application/json", ...(process.env.OCR_API_KEY ? { Authorization: `Bearer ${process.env.OCR_API_KEY}` } : {}) },
      body: JSON.stringify({ mime, content: Buffer.from(bytes).toString("base64") }) });
    if (!res.ok) throw new Error("OCR service refused the document");
    const data = (await res.json()) as { lines?: Partial<Line>[] };
    return (data.lines ?? []).slice(0, 2000).map((l) => ({ text: String(l.text ?? ""), confidence: typeof l.confidence === "number" ? l.confidence : null, page: page + ((l.page ?? 1) - 1), box: l.box }));
  },
};
/** Settings each hosted provider needs. All of them also need OCR_EXTERNAL_APPROVED=true. */
const HOSTED: Record<string, { needs: string[]; read: Provider["read"] }> = {
  azure: { needs: ["AZURE_DI_ENDPOINT", "AZURE_DI_KEY"], read: (f, p) => azureRead(f, p) },
  google: { needs: ["GOOGLE_DOCAI_PROCESSOR", "GOOGLE_SERVICE_ACCOUNT_JSON"], read: (f, p) => googleRead(f, p) },
  http: { needs: ["OCR_ENDPOINT"], read: (f, p) => http.read(f, p) },
};
/** What the administrator is told about the setting, without showing any value. */
export function ocrStatus(env = process.env): { provider: string | null; ready: boolean; missing: string[] } {
  const name = env.OCR_PROVIDER || null;
  if (!name) return { provider: null, ready: false, missing: ["OCR_PROVIDER"] };
  if (name === "tesseract") return { provider: name, ready: true, missing: [] };
  const h = HOSTED[name];
  if (!h) return { provider: name, ready: false, missing: ["OCR_PROVIDER (tesseract, azure, google or http)"] };
  const missing = [...h.needs.filter((k) => !env[k]), ...(env.OCR_EXTERNAL_APPROVED === "true" ? [] : ["OCR_EXTERNAL_APPROVED=true"])];
  return { provider: name, ready: !missing.length, missing };
}
export function ocrProvider(): Provider | null {
  const name = process.env.OCR_PROVIDER;
  if (name === "tesseract") return tesseract;
  if (name && HOSTED[name] && ocrStatus().ready) return { name, read: HOSTED[name].read };
  return null;
}
