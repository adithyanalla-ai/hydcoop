"use client";
import { useId, useRef, useState } from "react";
import { Info, X } from "lucide-react";
import { GLOSSARY, TIP_TEXT, type TermId } from "@/lib/glossary";
import { LANGS, LANG_NAMES, type Lang } from "@/lib/lang";

/** A circled "i" beside a term. Its language can be changed on its own: nothing else on the page changes or reloads. */
export function Term({ id, lang }: { id: TermId; lang: Lang }) {
  const [shown, setShown] = useState<Lang>(lang);
  const uid = useId(), button = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null);
  const entry = GLOSSARY[id][shown], text = TIP_TEXT[shown];
  // Beside the icon, kept inside the window. On phones the stylesheet turns it into a bottom sheet.
  function place() {
    const b = button.current?.getBoundingClientRect(), p = pop.current;
    if (!b || !p) return;
    const w = p.offsetWidth, h = p.offsetHeight;
    p.style.left = `${Math.max(12, Math.min(b.left - 12, window.innerWidth - w - 12))}px`;
    p.style.top = `${b.bottom + h + 12 > window.innerHeight ? Math.max(12, b.top - h - 6) : b.bottom + 6}px`;
  }
  return (
    <>
      <button ref={button} type="button" popoverTarget={uid} aria-label={`${TIP_TEXT[lang].about}: ${GLOSSARY[id][lang].name}`} data-testid={`term-${id}`}
        className="relative z-10 -my-3 -mx-1 inline-grid size-11 shrink-0 place-items-center rounded-full align-middle text-blue hover:bg-pale"><Info size={16} aria-hidden /></button>
      <div ref={pop} id={uid} popover="auto" role="dialog" aria-labelledby={`${uid}-h`} className="tip" lang={shown} onToggle={(e) => { if (e.newState === "open") place(); else setShown(lang); }}>
        <div className="flex items-start justify-between gap-2">
          <p id={`${uid}-h`} className="text-base font-bold text-navy">{entry.name}</p>
          <button type="button" popoverTarget={uid} popoverTargetAction="hide" aria-label={text.close} className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-cloud"><X size={18} aria-hidden /></button>
        </div>
        <p className="mt-1">{entry.means}</p>
        <p className="mt-2">{entry.know}</p>
        <p className="mt-2 text-sm text-muted">{text.rule}</p>
        <div role="group" aria-label={text.language} className="mt-3 flex gap-1.5 border-t border-line pt-3">
          {LANGS.map((l) => <button key={l} type="button" lang={l} aria-pressed={l === shown} onClick={() => { setShown(l); requestAnimationFrame(place); }}
            className="min-h-11 flex-1 rounded-lg border border-line text-sm font-semibold text-ink aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white">{LANG_NAMES[l]}</button>)}
        </div>
      </div>
    </>
  );
}
