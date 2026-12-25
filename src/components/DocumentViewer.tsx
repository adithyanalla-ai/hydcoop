"use client";
import { useEffect, useState } from "react";
import type { DigiDocument } from "@/data/types";

/** The original scan with zoom, rotation and, for images that were read, the place each value came from. */
export function DocumentViewer({ files, extracted, labels }: { files: DigiDocument["files"]; extracted: DigiDocument["extracted"]; labels: Record<string, string> }) {
  const [at, setAt] = useState(0), [zoom, setZoom] = useState(1), [turn, setTurn] = useState(0), [focus, setFocus] = useState<string | null>(null);
  useEffect(() => {
    // The field being edited on the right is outlined on the scan.
    const on = (e: FocusEvent) => { const k = (e.target as HTMLElement).getAttribute("name")?.match(/^field\.(.+)$/)?.[1]; if (k) setFocus(k); };
    document.addEventListener("focusin", on);
    return () => document.removeEventListener("focusin", on);
  }, []);
  const shown = files.filter((f) => f.current), f = shown[Math.min(at, shown.length - 1)];
  if (!f) return <p className="card text-muted">No file.</p>;
  const image = f.mime.startsWith("image/");
  const pageNo = shown.filter((x) => x.kind === "page").findIndex((x) => x.id === f.id) + 1;
  const box = focus && image && f.kind === "page" && extracted[focus]?.page === pageNo ? extracted[focus].box : undefined;
  return (
    <div className="card space-y-2 !p-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Files">
        {shown.map((x, i) => <button type="button" key={x.id} className={i === at ? "btn" : "btn-2"} aria-pressed={i === at} onClick={() => { setAt(i); setTurn(0); }}>{x.kind === "page" ? `File ${i + 1}` : x.kind.replace("-", " ")}</button>)}
      </div>
      {image && <div className="flex flex-wrap gap-2" role="group" aria-label="View">
        <button type="button" className="btn-2" onClick={() => setZoom(Math.max(1, zoom - 0.5))} disabled={zoom <= 1}>Zoom out</button>
        <button type="button" className="btn-2" onClick={() => setZoom(Math.min(4, zoom + 0.5))}>Zoom in</button>
        <button type="button" className="btn-2" onClick={() => setTurn((turn + 90) % 360)}>Rotate</button></div>}
      {f.width !== null && f.height !== null && Math.min(f.width, f.height) < 1000 && <p role="note" className="rounded-xl bg-ivory p-2 text-sm font-semibold text-bronze-ink">Low resolution ({f.width} × {f.height}). Small print may be unreadable; rescan if in doubt.</p>}
      {f.duplicates.length > 0 && <p role="alert" className="rounded-xl bg-[#fdeceb] p-2 text-sm font-semibold text-[#9b1c14]">The same file is also on {f.duplicates.join(", ")}.</p>}
      <div className="max-h-[70vh] overflow-auto rounded-xl border border-line bg-sage">
        {image ? <div className="relative origin-top-left" style={{ width: `${zoom * 100}%`, rotate: `${turn}deg`, transformOrigin: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- private file, never through the public image optimiser */}
          <img src={`/api/documents/${f.id}`} alt={`Scan: ${f.name}`} className="block w-full" />
          {box && <span aria-hidden className="absolute border-2 border-[#c2410c] bg-[#c2410c]/10" style={{ left: `${box[0] * 100}%`, top: `${box[1] * 100}%`, width: `${box[2] * 100}%`, height: `${box[3] * 100}%` }} />}
        </div> : <iframe title={`Scan: ${f.name}`} src={`/api/documents/${f.id}`} className="h-[70vh] w-full" />}
      </div>
      <p className="text-sm"><a className="link" href={`/api/documents/${f.id}`} target="_blank" rel="noreferrer">Open {f.name} in a new tab</a>{box && focus ? ` · showing ${labels[focus]}` : ""}</p>
    </div>
  );
}
