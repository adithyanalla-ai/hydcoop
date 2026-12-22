"use client";
import { startTransition, useActionState, useRef, useState } from "react";
import { submitLoan } from "@/app/actions/member";
import type { LoanScheme } from "@/data/types";
import { formatINR } from "@/lib/money";

const STEPS = ["Scheme", "Eligibility", "Amount", "Documents", "Sureties", "Review"];
/** All steps stay in one form so nothing is lost moving back and forth. The server re-validates everything. */
export function LoanWizard({ schemes }: { schemes: LoanScheme[] }) {
  const [state, run, pending] = useActionState(submitLoan, {});
  const [step, setStep] = useState(0);
  const [slug, setSlug] = useState(schemes[0]?.slug ?? "");
  const [review, setReview] = useState<[string, string][]>([]);
  const form = useRef<HTMLFormElement>(null);
  const s = schemes.find((x) => x.slug === slug)!;

  function next() {
    const fields = form.current!.querySelectorAll<HTMLInputElement>(`[data-step="${step}"] input, [data-step="${step}"] textarea`);
    for (const el of fields) if (!el.reportValidity()) return;
    if (step === 4) {
      const f = new FormData(form.current!);
      setReview([["Scheme", s.name], ["Amount", formatINR(Math.round(Number(f.get("amount")) * 100))], ["Tenure", `${f.get("months")} months`], ["Purpose", String(f.get("purpose"))],
        ["Documents", f.getAll("files").map((x) => (x as File).name).join(", ")], ["Sureties", [f.get("surety1"), f.get("surety2")].filter(Boolean).join(", ")]]);
    }
    setStep(step + 1);
  }
  const pane = (i: number, children: React.ReactNode) => <fieldset data-step={i} hidden={step !== i} className="space-y-4"><legend className="mb-3 text-lg font-bold">{i + 1}. {STEPS[i]}</legend>{children}</fieldset>;
  const input = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} className="input" {...props} /></div>;
  return (
    <form ref={form} className="card space-y-5" noValidate onSubmit={(e) => { e.preventDefault(); if (step === 5) { const f = new FormData(e.currentTarget); startTransition(() => run(f)); } else next(); }}>
      <ol className="flex gap-1" aria-label={`Step ${step + 1} of ${STEPS.length}`}>{STEPS.map((n, i) => <li key={n} className={`h-2 flex-1 rounded-full ${i <= step ? "bg-society" : "bg-sage"}`}><span className="sr-only">{n}</span></li>)}</ol>
      {state.error && <p role="alert" className="rounded-xl bg-[#fdeceb] p-3 font-semibold text-[#9b1c14]">{state.error}</p>}
      {pane(0, schemes.map((x) => <label key={x.slug} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-line p-3 has-[:checked]:border-society has-[:checked]:bg-sage"><input type="radio" name="scheme" value={x.slug} checked={slug === x.slug} onChange={() => setSlug(x.slug)} className="size-5 accent-society" /><span><strong>{x.name}</strong><br /><span className="text-sm text-muted">{x.rateBps / 100}% p.a. · up to {x.maxMonths} months · up to {formatINR(x.maxAmount)}</span></span></label>))}
      {pane(1, <><p>{s.eligibility}</p><p className="font-semibold">Documents required:</p><ul className="list-disc pl-5">{s.documents.map((d) => <li key={d}>{d}</li>)}</ul></>)}
      {pane(2, <>{input("amount", "Amount requested (₹)", { type: "number", min: 1000, max: s.maxAmount / 100, required: true })}{input("months", "Tenure (months)", { type: "number", min: 1, max: s.maxMonths, required: true })}<div><label className="label" htmlFor="purpose">Purpose</label><textarea id="purpose" name="purpose" className="input" minLength={3} required /></div></>)}
      {pane(3, input("files", "Supporting documents (PDF or image, 4 MB each, up to 3)", { type: "file", multiple: true, required: true, accept: "application/pdf,image/jpeg,image/png,image/webp" }))}
      {pane(4, <>{input("surety1", "Surety 1: society number", { required: s.suretyCount >= 1 })}{input("surety2", "Surety 2: society number", { required: s.suretyCount >= 2 })}<p className="text-sm text-muted">{s.suretyCount} required for this scheme. Demo example: DEMO-0002 and DEMO-0005.</p></>)}
      {pane(5, <><dl className="divide-y divide-line">{review.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-muted">{k}</dt><dd className="min-w-0 text-right font-semibold">{v}</dd></div>)}</dl><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="confirm" className="size-5 accent-society" />I confirm these details are correct.</label></>)}
      <div className="flex justify-between gap-2">
        <button type="button" className="btn-2" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
        {step < 5 ? <button type="button" className="btn" onClick={next}>Continue</button> : <button className="btn" disabled={pending}>{pending ? "Submitting…" : "Submit application"}</button>}
      </div>
    </form>
  );
}
