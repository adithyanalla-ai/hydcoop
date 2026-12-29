"use client";
import { useActionState, useId, useState } from "react";
import { Eye, EyeOff, IdCard, Loader2, LockKeyhole, UserRound } from "lucide-react";
import type { FormState } from "./client";

type Action = (s: FormState, f: FormData) => Promise<FormState>;
interface FieldDef { name: string; label: string; placeholder?: string; type: "code" | "user" | "password"; autoComplete: string; missing: string; hint?: string }

function Input({ f, error, show, hide }: { f: FieldDef; error?: string; show: string; hide: string }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const Icon = f.type === "password" ? LockKeyhole : f.type === "code" ? IdCard : UserRound;
  const note = [error && `${id}-error`, f.hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="label">{f.label}</label>
      <div className="relative">
        <Icon size={20} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input id={id} name={f.name} className={`input !pl-11 ${f.type === "password" ? "!pr-14" : ""} ${error ? "!border-[#9b1c14]" : ""}`}
          type={f.type === "password" && !visible ? "password" : "text"} placeholder={f.placeholder} autoComplete={f.autoComplete} required maxLength={100}
          autoCapitalize={f.type === "code" ? "characters" : "none"} enterKeyHint={f.type === "password" ? "go" : "next"} autoCorrect="off" spellCheck={false} aria-invalid={!!error} aria-describedby={note} />
        {f.type === "password" && (
          <button type="button" onClick={() => setVisible(!visible)} aria-pressed={visible} aria-label={visible ? hide : show}
            className="absolute right-0.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-ink">
            {visible ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
          </button>
        )}
      </div>
      {f.hint && <p id={`${id}-hint`} className="mt-1 text-sm text-muted">{f.hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-[#9b1c14]">{error}</p>}
    </div>
  );
}

/** Sign-in and password forms. Values are read by the server action; nothing is kept in component state. */
export function CredentialForm({ action, fields, submit, busy, show, hide, aside }: { action: Action; fields: FieldDef[]; submit: string; busy: string; show: string; hide: string; aside?: React.ReactNode }) {
  const [state, run, pending] = useActionState(action, {});
  const [missing, setMissing] = useState<Record<string, string>>({});
  function check(e: React.FormEvent<HTMLFormElement>) {
    const data = new FormData(e.currentTarget);
    const empty = Object.fromEntries(fields.filter((f) => !String(data.get(f.name) ?? "").trim()).map((f) => [f.name, f.missing]));
    setMissing(empty);
    const first = Object.keys(empty)[0];
    if (first) { e.preventDefault(); e.currentTarget.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus(); }
  }
  return (
    <form action={run} onSubmit={check} noValidate className="space-y-4">
      {state.error && <p role="alert" className="fade-in rounded-xl bg-[#fdeceb] p-3 font-semibold text-[#9b1c14]">{state.error}</p>}
      {state.ok && <p role="status" className="fade-in rounded-xl bg-[#e3f3e9] p-3 font-semibold text-green">{state.ok}</p>}
      {fields.map((f) => <Input key={f.name} f={f} error={missing[f.name]} show={show} hide={hide} />)}
      {aside}
      <button type="submit" className="btn w-full !min-h-12 text-lg" disabled={pending} aria-busy={pending}>
        {pending && <Loader2 size={20} aria-hidden className="animate-spin" />}{pending ? busy : submit}
      </button>
    </form>
  );
}
