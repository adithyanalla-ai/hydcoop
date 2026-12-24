"use client";
import Link from "next/link";
import { useState } from "react";

/** Scrolling announcements. Pauses on hover, focus or the button, and stands still when reduced motion is asked for. */
export function Ticker({ items, label, pause, play }: { items: { id: string; title: string; href: string }[]; label: string; pause: string; play: string }) {
  const [paused, setPaused] = useState(false);
  const list = (copy: boolean) => <ul aria-hidden={copy || undefined} className={`flex shrink-0 gap-10 pr-10 ${copy ? "motion-reduce:hidden" : "motion-reduce:flex-wrap motion-reduce:gap-x-6"}`}>
    {items.map((i) => <li key={i.id} className="whitespace-nowrap motion-reduce:whitespace-normal"><Link tabIndex={copy ? -1 : undefined} className="inline-block py-2 font-semibold underline-offset-4 hover:underline" href={i.href}>{i.title}</Link></li>)}</ul>;
  return <section aria-label={label} className="ticker flex items-center gap-3 border-b border-line bg-sage px-3">
    <div className="min-w-0 flex-1 overflow-hidden"><div className="ticker-track flex w-max motion-reduce:w-auto" style={{ animationDuration: `${Math.max(20, items.reduce((n, i) => n + i.title.length, 0) / 4)}s`, animationPlayState: paused ? "paused" : undefined }}>{list(false)}{list(true)}</div></div>
    <button type="button" className="min-h-11 shrink-0 text-sm font-semibold text-society motion-reduce:hidden" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? play : pause}</button></section>;
}
