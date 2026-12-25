"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { addHomePhoto } from "@/app/actions/home";

/** Sends photographs one at a time to stay within the request limit. */
export function HomePhotoUploader() {
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function send(form: HTMLFormElement) {
    const data = new FormData(form), files = (data.getAll("files") as File[]).filter((f) => f.size);
    if (!files.length) return setLog(["Choose at least one photograph."]);
    setBusy(true); setLog([]);
    for (const file of files) {
      const one = new FormData();
      one.set("file", file); one.set("alt", String(data.get("alt"))); if (data.get("sensitive")) one.set("sensitive", "on");
      const r = file.size > 4 * 1024 * 1024 ? { error: "larger than 4 MB" } : await addHomePhoto(one).catch(() => ({ error: "the upload did not finish" }));
      setLog((l) => [...l, `${file.name}: ${r.error ?? r.ok}`]);
    }
    form.reset(); setBusy(false); router.refresh();
  }
  return (
    <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); send(e.currentTarget); }}>
      <h2 className="text-lg font-bold">Add photographs</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="block"><span className="label">Photographs (JPG or PNG, under 4 MB each)</span><input className="input" type="file" name="files" multiple accept="image/jpeg,image/png,image/webp" /></label>
        <label className="block"><span className="label">Description read aloud to visitors</span><input className="input" name="alt" required maxLength={150} defaultValue="Society event" /></label>
      </div>
      <label className="flex min-h-11 items-start gap-2"><input type="checkbox" name="sensitive" className="mt-1 size-5 accent-society" />These are sensitive (hospital, funeral or children): require approval before showing.</label>
      <button className="btn" disabled={busy} aria-busy={busy}>{busy ? "Uploading…" : "Upload"}</button>
      <ul aria-live="polite">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>
    </form>
  );
}
