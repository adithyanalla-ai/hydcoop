"use client";
import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";

/** "Your <word>" with the word rolling. Screen readers get one steady sentence; reduced motion keeps the first word. */
export function HeroWord({ lead, words, tail, pause, play }: { lead: string; words: string[]; tail: string; pause: string; play: string }) {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(true);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setStill(q.matches);
    set(); q.addEventListener("change", set);
    return () => q.removeEventListener("change", set);
  }, []);
  useEffect(() => {
    if (paused || still) return;
    const id = setInterval(() => setStep((s) => s + 1), 2900);
    return () => clearInterval(id);
  }, [paused, still]);
  const now = still ? 0 : step % words.length, before = (now + words.length - 1) % words.length;
  return (
    <>
      <h1 className="font-bold" style={{ fontSize: "clamp(1.875rem, 1.15rem + 3.2vw, 3.75rem)", lineHeight: 1.14 }}>
        <span className="sr-only">{lead} {words[0]} {tail}</span>
        <span aria-hidden className="block">{lead}{" "}
          {/* Every word sits in the same grid cell, so the window is as wide as the longest one and nothing shifts. */}
          <span className="inline-grid overflow-hidden pb-[.12em] align-bottom text-[#A9C6FF]" data-testid="hero-word">
            {words.map((w, i) => <span key={w} className={`col-start-1 row-start-1 whitespace-nowrap ${i === now ? (step ? "roll-in" : "") : i === before && step && !still ? "roll-out" : "invisible"}`}>{w}</span>)}
          </span>
        </span>
        <span aria-hidden className="block">{tail}</span>
      </h1>
      {!still && <button type="button" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-white/75 hover:text-white" aria-pressed={paused} onClick={() => setPaused(!paused)}>
        {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}{paused ? play : pause}</button>}
    </>
  );
}
