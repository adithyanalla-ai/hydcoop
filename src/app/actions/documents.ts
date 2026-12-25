"use server";
import { revalidatePath } from "next/cache";
import { rpc, UserError, NotConfigured } from "@/data/rpc";
import { saveDigiFile, readFileBytes } from "@/lib/files";
import { ocrProvider } from "@/lib/ocr";
import { extractFields, normalise, type Line } from "@/lib/ocr/fields";
import type { DigiDocument } from "@/data/types";
import { run, s } from "./run";
import type { FormState } from "@/components/client";

// Document digitisation. Each operation is authorised inside the database function it calls.

/** Reads every current page. A failure never loses the upload: the officer types the fields instead. */
async function extract(ref: string) {
  const doc = await rpc<DigiDocument>("digi_get", { p_ref: ref });
  const provider = ocrProvider();
  const save = (status: string, values: object) => rpc("digi_extraction", { p_ref: ref, p_status: status, p_provider: provider?.name ?? "none", p_values: values });
  if (!provider) { await save("Unavailable", {}); return "No OCR service is set up. Type the fields from the scan."; }
  try {
    const lines: Line[] = [];
    let page = 1;
    for (const f of doc.files.filter((x) => x.current && x.kind === "page")) {
      const file = await readFileBytes(f.id);
      if (!file) continue;
      const got = await provider.read(file, page);
      lines.push(...got);
      page = Math.max(page, ...got.map((l) => l.page)) + 1;
    }
    const values = extractFields(doc.template.fields, lines);
    await save("Done", values);
    const n = Object.keys(values).length;
    return n ? `Read ${n} field${n === 1 ? "" : "s"}. Check each one against the scan.` : "No labelled fields could be read. Type them from the scan.";
  } catch {
    console.error("extraction failed");
    await save("Failed", {});
    return "The scan could not be read. Type the fields from the scan, or retry.";
  }
}
/** One file becomes one document; the screen calls this once per file of a batch. */
export async function uploadDocument(f: FormData): Promise<{ ref?: string; error?: string }> {
  try {
    const doc = await rpc<{ id: string; ref: string }>("digi_create", { p_category: s(f, "category", 30), p_source: f.get("source") === "camera" ? "camera" : "upload" });
    await saveDigiFile(f.get("file"), doc, "page");
    await extract(doc.ref);
    revalidatePath("/admin/documents");
    return { ref: doc.ref };
  } catch (e) {
    if (e instanceof UserError || e instanceof NotConfigured) return { error: e.message };
    console.error("upload failed");
    return { error: "The file could not be uploaded." };
  }
}
export async function addDocumentFile(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    await saveDigiFile(f.get("file"), { id: s(f, "id", 40), ref: s(f, "ref", 30) }, s(f, "kind", 20), s(f, "replaces", 40) || null);
    return "File added. The earlier original is kept.";
  });
}
export async function retryExtraction(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => extract(s(f, "ref", 30)));
}
export async function reviewDocument(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const ref = s(f, "ref", 30), action = s(f, "action", 10);
    if (action === "reject") { await rpc("digi_discard", { p_ref: ref, p_note: s(f, "note", 500) }); return "Document rejected. The original is kept."; }
    const fields = Object.fromEntries([...f.keys()].filter((k) => k.startsWith("field.")).map((k) => [k.slice(6), normalise(s(f, k, 300), (s(f, `type.${k.slice(6)}`, 10) || undefined) as never)]));
    await rpc("digi_save", { p_ref: ref, p_fields: fields, p_notes: s(f, "notes", 1000), p_society_no: s(f, "societyNo", 20) });
    if (action !== "submit") return "Draft saved.";
    const result = await rpc<string>("digi_submit", { p_ref: ref });
    return result.startsWith("APP-") ? `Sent for verification as application ${result}.` : "Sent to a second officer for approval.";
  });
}
export async function decideDocument(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("digi_decide", { p_ref: s(f, "ref", 30), p_action: s(f, "action", 10), p_note: s(f, "note", 500) }); return "Recorded."; });
}
export async function saveTemplate(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const fields = s(f, "fields", 8000).split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
      const [key, label, aliases = "", type = "", required = ""] = l.split("|").map((x) => x.trim());
      return { key, label, aliases: aliases.split(",").map((a) => a.trim()).filter(Boolean), ...(["date", "mobile", "percent", "code"].includes(type) ? { type } : {}), ...(required === "required" ? { required: true } : {}) };
    });
    await rpc("digi_template_save", { p_category: s(f, "category", 30), p_fields: fields });
    return "Template saved.";
  });
}
export async function takeApplication(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("application_take", { p_ref: s(f, "ref", 30) }); return "Assigned to you."; });
}
