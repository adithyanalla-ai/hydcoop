"use client";
import { useRef, useState } from "react";
/* eslint-disable @next/next/no-img-element */
/** Native <dialog> gives focus trapping and Escape-to-close. */
export function Gallery({ photos }: { photos: { src: string; alt: string }[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(0);
  const go = (d: number) => setI((x) => (x + d + photos.length) % photos.length);
  return (<>
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">{photos.map((p, n) => <li key={p.src}><button className="block w-full overflow-hidden rounded-xl" onClick={() => { setI(n); ref.current?.showModal(); }}><img src={p.src} alt={p.alt} loading="lazy" className="aspect-square w-full object-cover" /></button></li>)}</ul>
    <dialog ref={ref} aria-label="Photograph viewer" className="m-auto w-[min(96vw,900px)] rounded-2xl p-3 backdrop:bg-black/70" onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}>
      <img src={photos[i].src} alt={photos[i].alt} className="max-h-[70vh] w-full object-contain" /><p className="py-2 text-center">{photos[i].alt}</p>
      <div className="flex justify-between gap-2"><button className="btn-2" onClick={() => go(-1)}>Previous</button><button className="btn" onClick={() => ref.current?.close()}>Close</button><button className="btn-2" onClick={() => go(1)}>Next</button></div>
    </dialog>
  </>);
}
