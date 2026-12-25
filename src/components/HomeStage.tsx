"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

export interface Slide { src: string; alt: string; width: number; height: number; x: number; y: number }
/** Each photograph is held for the chosen time (five seconds unless changed). Crossfade and camera moves are in globals.css. */
const useStill = () => {
  const [still, setStill] = useState(true);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setStill(q.matches || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
    set(); q.addEventListener("change", set);
    return () => q.removeEventListener("change", set);
  }, []);
  return still;
};
const Toggle = ({ paused, onClick, pause, play }: { paused: boolean; onClick: () => void; pause: string; play: string }) =>
  <button type="button" onClick={onClick} aria-pressed={paused} aria-label={paused ? play : pause} title={paused ? play : pause}
    className="absolute right-3 top-3 z-10 lg:bottom-3 lg:top-auto grid size-11 place-items-center rounded-full bg-deep/75 text-ivory hover:bg-deep">{paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}</button>;

export function PhotoSequence({ slides, seconds = 5, pause, play }: { slides: Slide[]; seconds?: number; pause: string; play: string }) {
  const [at, setAt] = useState({ now: 0, before: -1 });
  const [paused, setPaused] = useState(false);
  const still = useStill(), box = useRef<HTMLDivElement>(null), n = slides.length;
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
    <div ref={box} className="relative size-full overflow-hidden bg-deep" data-testid="photo-sequence" data-paused={paused || still} style={{ "--move": `${seconds + 2}s` } as React.CSSProperties}>
      {/* Only the previous, current and next photographs exist in the page. */}
      {slides.map((s, i) => (i === at.now || i === at.before || i === (at.now + 1) % n) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={s.src} data-slide={i} src={s.src} alt={i === at.now ? s.alt : ""} aria-hidden={i !== at.now} width={s.width} height={s.height}
          fetchPriority={i === 0 ? "high" : "low"} decoding="async"
          className={`slide move-${i % 4} ${i === at.now ? "slide-on" : i === at.before ? "slide-was" : ""}`}
          // A small original is never stretched past 1.25 times its own size.
          style={{ transformOrigin: `${s.x}% ${s.y}%`, objectPosition: `${s.x}% ${s.y}%`, maxWidth: s.width * 1.25, maxHeight: s.height * 1.25 }} />
      ))}
      {!still && n > 1 && <Toggle paused={paused} onClick={() => setPaused(!paused)} pause={pause} play={play} />}
    </div>
  );
}

export function HomeVideo({ mp4, webm, poster, pause, play }: { mp4: string; webm: string; poster: string; pause: string; play: string }) {
  const ref = useRef<HTMLVideoElement>(null), still = useStill();
  const [paused, setPaused] = useState(true);
  useEffect(() => { if (still) ref.current?.pause(); else ref.current?.play().catch(() => {}); }, [still]);
  return (
    <div className="relative size-full bg-deep">
      <video ref={ref} className="size-full object-cover" muted loop playsInline preload={still ? "none" : "metadata"} poster={poster || undefined} onPlay={() => setPaused(false)} onPause={() => setPaused(true)}>
        {webm && <source src={webm} type="video/webm" />}{mp4 && <source src={mp4} type="video/mp4" />}
      </video>
      <Toggle paused={paused} onClick={() => (ref.current?.paused ? ref.current.play() : ref.current?.pause())} pause={pause} play={play} />
    </div>
  );
}
