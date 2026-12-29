"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Sheet } from "./Sheet";

export interface Notice { id: string; title: string; detail?: string; href: string; date: string }
/** Official announcements on one line. The line moves only when it does not fit, pauses on the button, hover or focus,
    and stands still (scrollable by hand) when reduced motion is asked for. Choosing one opens its full text. */
export function Ticker({ items, label, pause, play, close, open }: { items: Notice[]; label: string; pause: string; play: string; close: string; open: string }) {
  const [paused, setPaused] = useState(false), [scrolls, setScrolls] = useState(false);
  const box = useRef<HTMLDivElement>(null), first = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const measure = () => setScrolls((first.current?.scrollWidth ?? 0) > (box.current?.clientWidth ?? 0) + 1);
    const watch = new ResizeObserver(measure);
    watch.observe(box.current!); watch.observe(first.current!); measure();
    return () => watch.disconnect();
  }, [items]);
  const day = (d: string) => d.split("-").reverse().join("-");
  const list = (copy: boolean) => <ul ref={copy ? undefined : first} aria-hidden={copy || undefined} className={`flex shrink-0 gap-8 ${scrolls ? "pr-8" : ""} ${copy ? "motion-reduce:hidden" : ""}`}>
    {items.map((i) => <li key={i.id} className="whitespace-nowrap">
      {copy ? <span className="flex min-h-11 items-center font-medium text-navy">{i.title} <time className="ml-2 text-xs text-muted">{day(i.date)}</time></span>
        : <Sheet title={label} close={close} triggerClass="flex min-h-11 min-w-11 items-center justify-center font-medium text-navy underline-offset-4 hover:underline"
            trigger={<>{i.title} <time dateTime={i.date} className="ml-2 text-xs text-muted">{day(i.date)}</time></>}>
            <div className="whitespace-normal"><h3 className="text-lg font-bold">{i.title}</h3><p className="text-sm text-muted">{day(i.date)}</p>
              {i.detail && <p className="mt-2 whitespace-pre-line">{i.detail}</p>}<Link className="btn mt-4 w-full" href={i.href}>{open}</Link></div>
          </Sheet>}
    </li>)}</ul>;
  return <section aria-label={label} className="ticker border-b border-line bg-white text-sm"><div className="wrap flex items-center gap-3">
    <span aria-hidden className="h-4 w-1 shrink-0 rounded bg-crimson" />
    <div ref={box} className="min-w-0 flex-1 overflow-hidden motion-reduce:overflow-x-auto"><div className={`flex w-max ${scrolls ? "ticker-track" : ""}`} style={scrolls ? { animationDuration: `${Math.max(20, items.reduce((n, i) => n + i.title.length, 0) / 4)}s`, animationPlayState: paused ? "paused" : undefined } : undefined}>{list(false)}{scrolls && list(true)}</div></div>
    {scrolls && <button type="button" className="grid size-11 shrink-0 place-items-center rounded-lg text-blue motion-reduce:hidden" aria-pressed={paused} aria-label={paused ? play : pause} onClick={() => setPaused(!paused)}>{paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}</button>}</div></section>;
}
