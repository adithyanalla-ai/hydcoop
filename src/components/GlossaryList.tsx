"use client";
import { useState } from "react";
import { GLOSSARY, TIP_TEXT } from "@/lib/glossary";
import { LANGS, LANG_NAMES, type Lang } from "@/lib/lang";

/** The same entries as the information icons, searchable, in any of the three languages. */
export function GlossaryList({ lang, title, search, none }: { lang: Lang; title: string; search: string; none: string }) {
  const [shown, setShown] = useState<Lang>(lang);
  const [q, setQ] = useState("");
  const items = Object.entries(GLOSSARY).filter(([, g]) => `${g.en.name} ${g[shown].name} ${g[shown].means}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <section id="glossary" aria-labelledby="glossary-h" className="mt-8 scroll-mt-28">
      <h2 id="glossary-h" className="mb-3 text-xl font-bold">{title}</h2>
      <div className="mb-3 flex flex-wrap gap-2">
        <input type="search" aria-label={search} placeholder={search} value={q} onChange={(e) => setQ(e.target.value)} className="input !w-auto min-w-0 flex-1 basis-56" />
        <div role="group" aria-label={TIP_TEXT[shown].language} className="flex gap-1.5">{LANGS.map((l) => <button key={l} type="button" lang={l} aria-pressed={l === shown} onClick={() => setShown(l)} className="btn-2 !px-3 aria-pressed:!border-navy aria-pressed:!bg-navy aria-pressed:!text-white">{LANG_NAMES[l]}</button>)}</div>
      </div>
      <dl className="grid gap-3 md:grid-cols-2" lang={shown} data-testid="glossary">{items.map(([id, g]) => <div key={id} className="card !p-4"><dt className="font-bold text-navy">{g[shown].name}</dt><dd className="mt-1 text-sm">{g[shown].means} <span className="text-muted">{g[shown].know}</span></dd></div>)}</dl>
      {!items.length && <p className="card text-muted">{none}</p>}
    </section>
  );
}
