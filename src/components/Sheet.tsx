"use client";
import { useEffect, useId, useRef } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";

/** A phone menu or panel built on the native modal dialog: focus stays inside, Escape closes, the page behind is inert.
    It closes itself when a link inside is chosen or the address changes. */
export function Sheet({ trigger, triggerClass, triggerLabel, title, close, side = "bottom", testId, children }: {
  trigger: React.ReactNode; triggerClass: string; triggerLabel?: string; title: string; close: string; side?: "bottom" | "right"; testId?: string; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null), id = useId(), path = usePathname();
  useEffect(() => { ref.current?.close(); }, [path]);
  return (
    <>
      <button type="button" className={triggerClass} aria-label={triggerLabel} aria-haspopup="dialog" data-testid={testId} onClick={() => ref.current?.showModal()}>{trigger}</button>
      <dialog ref={ref} aria-labelledby={id} className={`sheet sheet-${side}`}
        onClick={(e) => { const t = e.target as Element; if (t === ref.current || t.closest("a[href]")) ref.current?.close(); }}>
        <div className="sheet-body">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-2">
            <h2 id={id} className="text-base font-bold">{title}</h2>
            <button type="button" className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-cloud" aria-label={close} onClick={() => ref.current?.close()}><X size={20} aria-hidden /></button>
          </div>
          <div className="px-4 py-3">{children}</div>
        </div>
      </dialog>
    </>
  );
}
