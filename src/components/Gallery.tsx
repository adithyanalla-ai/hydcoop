"use client";
import { useRef, useState } from "react";
/* eslint-disable @next/next/no-img-element */
export type Labels = { viewer: string; previous: string; next: string; close: string };
const EN: Labels = { viewer: "Photograph viewer", previous: "Previous", next: "Next", close: "Close" };
/** Static photographs go through the image optimiser; files served by the authorised route cannot. */
const thumb = (src: string) => (src.startsWith("/images/") ? `/_next/image?url=${encodeURIComponent(src)}&w=640&q=75` : src);

/** Native <dialog> gives focus trapping and Escape-to-close. Arrow keys and a horizontal swipe move between photographs. */
export function Gallery({ photos, labels = EN }: { photos: { src: string; alt: string }[]; labels?: Labels }) {
  const ref = useRef<HTMLDialogElement>(null);
  const startX = useRef<number | null>(null);
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const go = (d: number) => setI((x) => (x + d + photos.length) % photos.length);
  const at = photos[i] ?? photos[0];
  return (<>
    <ul className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">{photos.map((p, n) => <li key={p.src}><button type="button" className="block w-full overflow-hidden rounded-xl" onClick={() => { setI(n); setOpen(true); ref.current?.showModal(); }}><img src={thumb(p.src)} alt={p.alt} loading="lazy" className="aspect-[3/2] w-full object-cover transition hover:scale-105" /></button></li>)}</ul>
    <dialog ref={ref} aria-label={labels.viewer} onClose={() => setOpen(false)} className="m-auto h-[100dvh] max-h-none w-screen max-w-none bg-black/95 p-3 text-white backdrop:bg-black"
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}
      onTouchStart={(e) => { startX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const d = startX.current === null ? 0 : e.changedTouches[0].clientX - startX.current; startX.current = null; if (Math.abs(d) > 40) go(d < 0 ? 1 : -1); }}>
      {open && <div className="flex h-full flex-col gap-2">
        <img src={at.src} alt={at.alt} data-testid="lightbox-image" className="min-h-0 w-full flex-1 object-contain" />
        <p className="text-center text-sm">{at.alt} <span className="text-white/70">({i + 1}/{photos.length})</span></p>
        <div className="flex justify-center gap-2"><button type="button" className="btn-2" onClick={() => go(-1)}>{labels.previous}</button><button type="button" className="btn" onClick={() => ref.current?.close()}>{labels.close}</button><button type="button" className="btn-2" onClick={() => go(1)}>{labels.next}</button></div>
      </div>}
    </dialog>
  </>);
}
