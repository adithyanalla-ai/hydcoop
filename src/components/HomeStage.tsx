"use client";
import { useEffect, useRef, useState } from "react";
import { useMotion } from "@/components/HeroMotion";

export interface Slide { src: string; alt: string; width: number; height: number; x: number; y: number }
/** Each photograph is held for the chosen time (five seconds unless changed). Crossfade and camera moves are in globals.css. */
export function PhotoSequence({ slides, seconds = 5 }: { slides: Slide[]; seconds?: number }) {
  const [at, setAt] = useState({ now: 0, before: -1 });
  const [loaded, setLoaded] = useState(false);
  const { paused, still } = useMotion(), box = useRef<HTMLDivElement>(null), n = slides.length;
  useEffect(() => {
    const done = () => setLoaded(true);
    if (document.readyState === "complete") done(); else window.addEventListener("load", done, { once: true });
    return () => window.removeEventListener("load", done);
  }, []);
  useEffect(() => {
    if (paused || still || n < 2) return;
    const id = setTimeout(function next() {
      const to = (at.now + 1) % n, img = box.current?.querySelector<HTMLImageElement>(`[data-slide="${to}"]`);
      // Change only when the next photograph has arrived, so there is never an empty frame.
      if (img?.complete && img.naturalWidth) setAt({ now: to, before: at.now }); else setTimeout(next, 500);
    }, seconds * 1000);
    return () => clearTimeout(id);
  }, [at, paused, still, n, seconds]);
  return (
    <div ref={box} className="relative size-full overflow-hidden bg-navy" data-testid="photo-sequence" data-paused={paused || still} style={{ "--move": `${seconds + 2}s` } as React.CSSProperties}>
      {/* Only the previous, current and next photographs exist in the page, and the next one
          is not asked for until the page has loaded, so it never slows the first photograph. */}
      {slides.map((s, i) => (i === at.now || i === at.before || (loaded && !still && i === (at.now + 1) % n)) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={s.src} data-slide={i} src={s.src} alt={i === at.now ? s.alt : ""} aria-hidden={i !== at.now} width={s.width} height={s.height}
          fetchPriority={i === 0 ? "high" : "low"} decoding="async"
          className={`slide move-${i % 4} ${i === at.now ? "slide-on" : i === at.before ? "slide-was" : ""}`}
          // A small original is never stretched past 1.25 times its own size.
          style={{ transformOrigin: `${s.x}% ${s.y}%`, objectPosition: `${s.x}% ${s.y}%`, maxWidth: s.width * 1.25, maxHeight: s.height * 1.25 }} />
      ))}
    </div>
  );
}

export function HomeVideo({ mp4, webm, poster }: { mp4: string; webm: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null), { paused, still } = useMotion();
  useEffect(() => { if (still || paused) ref.current?.pause(); else ref.current?.play().catch(() => {}); }, [still, paused]);
  return (
    <div className="relative size-full bg-navy">
      <video ref={ref} className="size-full object-cover" muted loop playsInline preload={still ? "none" : "metadata"} poster={poster || undefined}>
        {webm && <source src={webm} type="video/webm" />}{mp4 && <source src={mp4} type="video/mp4" />}
      </video>
    </div>
  );
}
