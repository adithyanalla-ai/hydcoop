"use client";
import { useEffect, useState } from "react";
import { useMotion } from "@/components/HeroMotion";

/** "Your <word>" with the word rolling. Screen readers get one steady sentence; reduced motion keeps the first word. */
export function HeroWord({ lead, words, tail }: { lead: string; words: string[]; tail: string }) {
  const [step, setStep] = useState(0);
  const { paused, still } = useMotion();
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
          {/* Every word sits in the same grid cell, so the window is as wide as the longest one and nothing shifts.
              The window is clipped with clip-path, not overflow: overflow would move its baseline away from "Your". */}
          <span className="inline-grid align-baseline text-[#A9C6FF] [clip-path:inset(-.08em_-.2em_-.14em)]" data-testid="hero-word">
            {words.map((w, i) => <span key={w} className={`col-start-1 row-start-1 whitespace-nowrap ${i === now ? (step ? "roll-in" : "") : i === before && step && !still ? "roll-out" : "invisible"}`}>{w}</span>)}
          </span>
        </span>
        <span aria-hidden className="block">{tail}</span>
      </h1>
    </>
  );
}
