"use client";
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { motion, useReducedMotion, useInView, animate } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  // Content stays visible without JavaScript: only position animates.
  return <motion.div className={className} initial={false} whileInView={reduce ? undefined : { y: [14, 0], opacity: [0.4, 1] }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.45, delay }}>{children}</motion.div>;
}
export function Counter({ paise }: { paise: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const seen = useInView(ref, { once: true });
  const fmt = (p: number) => "₹" + Math.floor(p / 100).toLocaleString("en-IN") + (paise % 100 ? "." + String(paise % 100).padStart(2, "0") : "");
  useEffect(() => {
    if (!seen || reduce || !ref.current) return;
    const c = animate(0, paise, { duration: 0.8, ease: "easeOut", onUpdate: (v) => { if (ref.current) ref.current.textContent = fmt(Math.round(v / 100) * 100); }, onComplete: () => { if (ref.current) ref.current.textContent = fmt(paise); } });
    return () => c.stop();
  });
  return <span ref={ref} className="money">{fmt(paise)}</span>;
}
const Pending = createContext(false);
export function Submit({ children, className = "btn", name, value }: { children: React.ReactNode; className?: string; name?: string; value?: string }) {
  const status = useFormStatus();
  const busy = useContext(Pending) || status.pending;
  return <button type="submit" className={className} name={name} value={value} disabled={busy} aria-busy={busy}>{busy ? "…" : children}</button>;
}
export type FormState = { error?: string; ok?: string };
export function ActionForm({ action, children, className = "space-y-4" }: { action: (s: FormState, f: FormData) => Promise<FormState>; children: React.ReactNode; className?: string }) {
  const [state, run, pending] = useActionState(action, {});
  // The pressed button is read explicitly: approve, reject and similar share one form, so its value must never be lost.
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const button = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (button?.name) data.set(button.name, button.value);
    startTransition(() => run(data));
  }
  return (
    <Pending.Provider value={pending}>
      <form action={run} onSubmit={submit} className={className}>
        {state.error && <p role="alert" className="w-full rounded-xl bg-[#fdeceb] p-3 font-semibold text-[#9b1c14]">{state.error}</p>}
        {state.ok && <p role="status" className="w-full rounded-xl bg-[#e3f3e9] p-3 font-semibold text-green">{state.ok}</p>}
        {children}
      </form>
    </Pending.Provider>
  );
}
export function NavLink({ href, children, className, activeClass, exact }: { href: string; children: React.ReactNode; className: string; activeClass: string; exact?: boolean }) {
  const p = usePathname();
  const on = exact ? p === href : p === href || p.startsWith(href + "/");
  return <Link href={href} className={`${className} ${on ? activeClass : ""}`} aria-current={on ? "page" : undefined}>{children}</Link>;
}
/** Closes <details> menus on navigation and on Escape. */
export function MenuCloser() {
  const p = usePathname();
  const [, set] = useState(0);
  useEffect(() => {
    const close = () => document.querySelectorAll("details[data-menu][open]").forEach((d) => d.removeAttribute("open"));
    close(); set((n) => n + 1);
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    const click = (e: MouseEvent) => document.querySelectorAll("details[data-menu][open]").forEach((d) => { const t = e.target as Element; if (!d.contains(t)) d.removeAttribute("open"); else if (t.closest("form button")) setTimeout(() => d.removeAttribute("open")); });
    document.addEventListener("keydown", key); document.addEventListener("click", click);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("click", click); };
  }, [p]);
  return null;
}
