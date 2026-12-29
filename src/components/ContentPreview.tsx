import { T } from "@/components/T";
import { LANG_NAMES } from "@/lib/lang";
import type { Content } from "@/data/types";

/** How the saved draft reads in each language, before anyone publishes it. */
export function ContentPreview({ c }: { c: Content }) {
  const versions = [["en", c.title, c.body], ["te", c.titleTe, c.bodyTe], ["hi", c.titleHi, c.bodyHi]] as const;
  return <section className="card" aria-label="Preview"><h2 className="mb-2 font-bold"><T s="Preview" /></h2>
    <div className="grid gap-3 lg:grid-cols-3">{versions.map(([l, title, body]) => <article key={l} lang={l} className="rounded-xl bg-cloud p-3"><p className="eyebrow">{LANG_NAMES[l]}</p>
      {title ? <><h3 className="font-bold">{title}</h3><p className="whitespace-pre-line">{body}</p></> : <p className="text-muted"><T s="Not written. English is shown." /></p>}</article>)}</div></section>;
}
