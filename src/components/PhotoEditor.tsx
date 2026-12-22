"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import type { FormState } from "./client";

const RATIOS = { "Portrait 4:5": [480, 600], "Passport 7:9": [490, 630], "Square 1:1": [600, 600], "Landscape 3:2": [900, 600] } as const;

/** Crops on the officer's device; only the cropped JPEG is uploaded. */
export function PhotoEditor({ action, fields, landscape, needReason }: { action: (s: FormState, f: FormData) => Promise<FormState>; fields: Record<string, string>; landscape?: boolean; needReason?: boolean }) {
  const [state, run, pending] = useActionState(action, {});
  const [reason, setReason] = useState("");
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [ratio, setRatio] = useState<keyof typeof RATIOS>(landscape ? "Landscape 3:2" : "Portrait 4:5");
  const [zoom, setZoom] = useState(1), [x, setX] = useState(50), [y, setY] = useState(50), [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const [w, h] = RATIOS[ratio];

  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c || !img) return;
    const s = Math.max(w / img.width, h / img.height) * zoom;
    c.fillStyle = "#fff"; c.fillRect(0, 0, w, h);
    c.drawImage(img, (w - img.width * s) * (x / 100), (h - img.height * s) * (y / 100), img.width * s, img.height * s);
  }, [img, w, h, zoom, x, y]);

  function pick(file?: File) {
    setError("");
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 8 * 1024 * 1024) return setError("Choose a JPG, PNG or WebP image under 8 MB.");
    const url = URL.createObjectURL(file), i = new Image();
    i.onload = () => { setImg(i); URL.revokeObjectURL(url); };
    i.onerror = () => setError("That image could not be read.");
    i.src = url;
  }
  const submit = () => canvas.current?.toBlob((b) => {
    if (!b) return;
    const f = new FormData(); Object.entries(fields).forEach(([k, v]) => f.set(k, v)); if (needReason) f.set("reason", reason); f.set("photo", new File([b], "photo.jpg", { type: "image/jpeg" }));
    startTransition(() => run(f));
  }, "image/jpeg", 0.9);
  const range = (label: string, v: number, set: (n: number) => void, min: number, max: number, step: number) => (
    <label className="block text-sm font-semibold">{label}<input type="range" className="h-11 w-full accent-society" min={min} max={max} step={step} value={v} onChange={(e) => set(Number(e.target.value))} /></label>
  );
  return (
    <div className="space-y-3">
      {(state.error || error) && <p role="alert" className="font-semibold text-[#9b1c14]">{state.error || error}</p>}
      {state.ok && <p role="status" className="font-semibold text-society">{state.ok}</p>}
      <div className="flex flex-wrap gap-2">
        <label className="btn-2 cursor-pointer">Choose photograph<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" data-testid="photo-file" onChange={(e) => pick(e.target.files?.[0])} /></label>
        <label className="btn-2 cursor-pointer">Use camera<input type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} /></label>
      </div>
      {img && <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
        <canvas ref={canvas} width={w} height={h} className="w-full max-w-[220px] rounded-xl border border-line" aria-label="Cropped preview" />
        <div>
          <label className="label" htmlFor="ratio">Shape</label><select id="ratio" className="input" value={ratio} onChange={(e) => setRatio(e.target.value as keyof typeof RATIOS)}>{Object.keys(RATIOS).map((r) => <option key={r}>{r}</option>)}</select>
          {range("Zoom", zoom, setZoom, 1, 3, 0.05)}{range("Move left or right", x, setX, 0, 100, 1)}{range("Move up or down", y, setY, 0, 100, 1)}
          {needReason && <label className="mb-2 block text-sm font-semibold">Reason for the change<input className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
          <button type="button" className="btn" disabled={pending} onClick={submit}>{pending ? "Saving…" : "Save photograph"}</button>
        </div>
      </div>}
    </div>
  );
}
