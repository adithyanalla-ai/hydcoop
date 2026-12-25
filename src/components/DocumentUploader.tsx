"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { uploadDocument } from "@/app/actions/documents";

/** Sends files one at a time, so a batch cannot exceed the request limit and one bad file does not stop the rest. */
export function DocumentUploader({ categories }: { categories: [string, string][] }) {
  const [log, setLog] = useState<{ name: string; ref?: string; error?: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function send(form: HTMLFormElement) {
    const data = new FormData(form), camera = data.get("camera") as File | null;
    const files = [...(data.getAll("files") as File[]), ...(camera ? [camera] : [])].filter((f) => f.size > 0);
    if (!files.length) return setLog([{ name: "", error: "Choose a file or take a photograph." }]);
    setBusy(true); setLog([]);
    for (const file of files) {
      const one = new FormData();
      one.set("category", String(data.get("category"))); one.set("file", file); one.set("source", file === camera ? "camera" : "upload");
      const result = file.size > 4 * 1024 * 1024 ? { error: "The file is larger than 4 MB." } : await uploadDocument(one).catch(() => ({ error: "The upload did not finish." }));
      setLog((l) => [...l, { name: file.name, ...result }]);
    }
    form.reset(); setBusy(false); router.refresh();
  }
  return (
    <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); send(e.currentTarget); }}>
      <h2 className="text-lg font-bold">Upload completed forms</h2>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="block"><span className="label">Document category</span><select name="category" className="input">{categories.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="block"><span className="label">Scans (PDF, JPG, PNG; under 4 MB each)</span><input className="input" type="file" name="files" multiple accept="application/pdf,image/jpeg,image/png,image/webp" /></label>
        <label className="block"><span className="label">Or use the camera</span><input className="input" type="file" name="camera" accept="image/*" capture="environment" /></label>
      </div>
      <p className="text-sm text-muted">Each file becomes one document. To add further pages or photographs, open the document.</p>
      <button className="btn" disabled={busy} aria-busy={busy}>{busy ? "Uploading…" : "Upload"}</button>
      <ul aria-live="polite">{log.map((l, i) => <li key={i} className={l.error ? "font-semibold text-[#9b1c14]" : ""}>{l.name}{l.name && ": "}{l.error ?? <a className="link" href={`/admin/documents/${l.ref}`}>{l.ref}</a>}</li>)}</ul>
    </form>
  );
}
