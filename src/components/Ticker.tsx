"use client";
import Link from "next/link";
import { useState } from "react";

export interface Notice { id: string; title: string; detail?: string; href: string; date: string }
/** Priority notices. They scroll only when they do not fit comfortably on one line, so a short notice is never repeated.
    Pauses on hover, focus or the button, and stands still when reduced motion is asked for. */
export function Ticker({ items, label, pause, play }: { items: Notice[]; label: string; pause: string; play: string }) {
  const [paused, setPaused] = useState(false);
  const scrolls = items.reduce((n, i) => n + i.title.length, 0) > 90 || items.length > 2;
  const list = (copy: boolean) => <ul aria-hidden={copy || undefined} className={`flex shrink-0 gap-10 ${scrolls ? "pr-10" : items.length > 1 ? "w-max gap-x-6" : ""} ${copy ? "motion-reduce:hidden" : ""}`}>
    {items.map((i) => <li key={i.id} className={`${scrolls || items.length > 1 ? "whitespace-nowrap" : ""}`}><Link tabIndex={copy ? -1 : undefined} className="inline-block py-2 font-medium text-navy underline-offset-4 hover:underline" href={i.href} title={i.detail || undefined}>{i.title} <time dateTime={i.date} className="ml-1 text-xs text-muted">{i.date.split("-").reverse().join("-")}</time></Link></li>)}</ul>;
  return <section aria-label={label} className="ticker border-b border-line bg-white text-sm"><div className="wrap flex items-center gap-3">
    <span aria-hidden className="h-4 w-1 shrink-0 rounded bg-crimson" />
    <div className={`min-w-0 flex-1 ${scrolls ? "overflow-hidden motion-reduce:overflow-x-auto" : "overflow-x-auto"}`}><div className={scrolls ? "ticker-track flex w-max motion-reduce:w-auto" : ""} style={scrolls ? { animationDuration: `${Math.max(20, items.reduce((n, i) => n + i.title.length, 0) / 4)}s`, animationPlayState: paused ? "paused" : undefined } : undefined}>{list(false)}{scrolls && list(true)}</div></div>
    {scrolls && <button type="button" className="min-h-11 shrink-0 text-sm font-semibold text-blue motion-reduce:hidden" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? play : pause}</button>}</div></section>;
}
