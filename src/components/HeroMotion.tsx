"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";

/** One switch for everything that moves in the homepage opening: the headline word, photographs and video. */
const Motion = createContext({ paused: false, still: true });
export const useMotion = () => useContext(Motion);

export function HeroMotion({ pause, play, children }: { pause: string; play: string; children: React.ReactNode }) {
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(true);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setStill(q.matches || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
    set(); q.addEventListener("change", set);
    return () => q.removeEventListener("change", set);
  }, []);
  return (
    <Motion.Provider value={{ paused, still }}>
      {children}
      {!still && <button type="button" onClick={() => setPaused(!paused)} aria-pressed={paused} aria-label={paused ? play : pause} title={paused ? play : pause}
        className="absolute right-3 top-3 z-10 grid size-11 place-items-center rounded-full bg-navy/75 text-white hover:bg-navy lg:bottom-3 lg:top-auto">{paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}</button>}
    </Motion.Provider>
  );
}
