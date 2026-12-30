"use client";
import { useEffect, useRef, useState } from "react";

/** Shows one part of the form at a time. Every field stays in the same form; without JavaScript all parts show. */
export function ApplySteps({ steps, children }: { steps: string[]; children: React.ReactNode[] }) {
  const [at, setAt] = useState(0);
  const [ready, setReady] = useState(false);
  const [review, setReview] = useState<[string, string][]>([]);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => setReady(true), []);
  const last = steps.length - 1;
  function next() {
    const part = root.current!.querySelector<HTMLElement>(`[data-step="${at}"]`)!;
    const bad = [...part.querySelectorAll<HTMLInputElement>("input,select,textarea")].find((f) => !f.checkValidity());
    if (bad) return void bad.reportValidity();
    if (at + 1 === last) setReview([...root.current!.querySelectorAll<HTMLInputElement>("[data-step] input:not([type=checkbox]),[data-step] select,[data-step] textarea")]
      .flatMap((f) => (f.value ? [[f.labels?.[0]?.textContent ?? f.name, f.value] as [string, string]] : [])));
    setAt(at + 1);
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-step="${at + 1}"] legend`)?.focus());
  }
  return (
    <div ref={root} onKeyDown={(e) => { if (ready && at < last && e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); next(); } }}>
      {ready && <ol className="mb-4 grid grid-flow-col auto-cols-fr gap-2" aria-label="Progress">{steps.map((s, i) => <li key={s} aria-current={i === at ? "step" : undefined} className={`min-w-0 break-words border-t-4 pt-1 text-[11px] font-semibold sm:text-sm ${i <= at ? "border-blue text-ink" : "border-line text-muted"}`}>{i + 1}.<span className="max-sm:sr-only"> {s}</span></li>)}</ol>}
      {children.map((c, i) => (
        <fieldset key={i} data-step={i} hidden={ready && i !== at} className="min-w-0">
          <legend tabIndex={-1} className="mb-3 text-lg font-bold">{steps[i]}</legend>
          {i === last && ready && <dl className="mb-4 grid gap-3 rounded-xl bg-cloud p-4 sm:grid-cols-2" data-testid="review">{review.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-sm text-muted">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl>}
          {c}
        </fieldset>))}
      {ready && <div className="mt-4 flex gap-2">{at > 0 && <button type="button" className="btn-2" onClick={() => setAt(at - 1)}>Back</button>}{at < last && <button type="button" className="btn" onClick={next}>Continue</button>}</div>}
    </div>
  );
}
