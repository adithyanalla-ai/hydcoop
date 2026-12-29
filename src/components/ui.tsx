import type { ArtName } from "@/lib/assets";
import { Art } from "./Art";
import { useId } from "react";
import Link from "next/link";
import { ArrowRight, Inbox } from "lucide-react";
import { Disclose } from "./Disclose";
import { T } from "./T";

export function PageHead({ title, intro, eyebrow, art, children }: { title: string; intro?: string; eyebrow?: string; art?: ArtName; children?: React.ReactNode }) {
  const text = (
    <div className="min-w-0">
      {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
      <h1 className="title-page font-bold"><T s={title} /></h1>
      {intro && <p className="mt-2 max-w-3xl text-muted"><T s={intro} /></p>}
    </div>
  );
  // With artwork: words and actions on the left, the illustration beside them at every width.
  if (art) return (
    <header className="mb-5 flex items-center justify-between gap-4">
      <div className="min-w-0 space-y-3">{text}{children}</div>
      <Art name={art} size={128} priority className="size-16 sm:size-24 lg:size-28" />
    </header>
  );
  return <header className="mb-6 flex flex-wrap items-end justify-between gap-4">{text}{children}</header>;
}
export function SectionHead({ title, href, link, eyebrow, art, term }: { term?: React.ReactNode; title: string; href?: string; link?: string; eyebrow?: string; art?: ArtName }) {
  // The side link drops under the heading as soon as both no longer fit on one line.
  return (
    <div data-testid="section-head" className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <div className="flex min-w-0 max-w-full items-center gap-3">{art && <Art name={art} size={56} className="size-12 sm:size-14" />}<div>{eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}<h2 className="title-section font-bold"><T s={title} /></h2></div>{term}</div>
      {href && <Link className="link max-w-full" href={href}>{link}<ArrowRight size={18} aria-hidden className="shrink-0" /></Link>}
    </div>
  );
}
const TONES: Record<string, string> = {
  Approved: "bg-[#e3f3e9] text-green", Resolved: "bg-[#e3f3e9] text-green", Active: "bg-[#e3f3e9] text-green", Verified: "bg-[#e3f3e9] text-green",
  Published: "bg-[#e3f3e9] text-green", Routed: "bg-[#e3f3e9] text-green", "Account Provisioned": "bg-[#e3f3e9] text-green", Disbursed: "bg-[#e3f3e9] text-green", Accepted: "bg-[#e3f3e9] text-green",
  Rejected: "bg-[#fdeceb] text-[#9b1c14]", Priority: "bg-[#fbeaed] text-crimson", Inactive: "bg-cloud text-muted", Closed: "bg-cloud text-muted", Released: "bg-cloud text-muted", Archived: "bg-cloud text-muted",
};
export function Badge({ value, label }: { value: string; label?: string }) {
  return <span className={`inline-flex max-w-full items-center rounded-full px-3 py-0.5 text-sm font-semibold ${TONES[value] ?? "bg-pale text-navy"}`}><T s={label ?? value} /></span>;
}
export { Avatar } from "./Avatar";
export function Empty({ text }: { text: string }) {
  return <div className="card flex items-center justify-center gap-2 py-4 text-center text-muted"><Inbox aria-hidden className="text-muted" /><T s={text} /></div>;
}
export function Facts({ items, cols = "sm:grid-cols-2 lg:grid-cols-4" }: { items: [React.ReactNode, React.ReactNode][]; cols?: string }) {
  return (
    <dl className={`grid grid-cols-1 gap-x-5 gap-y-4 min-[360px]:grid-cols-2 ${cols}`}>
      {items.map(([k, v], i) => <div key={i} className={`min-w-0 ${typeof v === "string" && (v.includes("@") || v.length > 22) ? "max-md:col-span-full" : ""}`}><dt className="text-sm text-muted">{typeof k === "string" ? <T s={k} /> : k}</dt><dd className={`money font-semibold [&>span]:[overflow-wrap:anywhere] ${isAmount(v) ? "whitespace-nowrap" : ""}`}>{v}</dd></div>)}
    </dl>
  );
}
/** Tables collapse into labelled cards on small screens, so no page scrolls sideways. */
/** Columns that stay visible on a phone: money, state and anything to press. */
const PRIMARY = /amount|status|balance|outstanding|total|action|^$/i;
/** A rupee figure is never broken across lines. */
const isAmount = (v: React.ReactNode) => typeof v === "string" && /^[-−+]?\s?₹[\d,.]+$/.test(v);
export function Table({ head, rows, empty = "Nothing to show yet.", primary }: { primary?: string[]; head: string[]; rows: React.ReactNode[][]; empty?: string }) {
  if (!rows.length) return <Empty text={empty} />;
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <table className="w-full text-left text-[15px]">
        <thead className="bg-cloud max-lg:sr-only"><tr>{head.map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold"><T s={h} /></th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => {
            // On a phone a long record shows its first fields and the ones that decide something; the rest open on request.
            const extra = head.map((h, j) => (primary ? !primary.includes(h) : j > 2 && !PRIMARY.test(h)));
            const collapse = extra.filter(Boolean).length > 1;
            return (
              <tr key={i} className="row border-t border-line max-lg:block max-lg:p-3">
                {r.map((c, j) => (
                  <td key={j} className={`money px-4 py-3 align-top max-lg:flex max-lg:justify-between max-lg:gap-4 max-lg:px-1 max-lg:py-1 ${collapse && extra[j] ? "extra" : ""}`}>
                    <span className="text-sm text-muted lg:hidden"><T s={head[j] ?? ""} /></span><span className={`min-w-0 max-lg:text-right ${isAmount(c) ? "whitespace-nowrap" : ""}`}>{c}</span>
                  </td>
                ))}
                {collapse && <td className="block lg:hidden"><Disclose className="row-toggle flex min-h-11 w-full items-center justify-center gap-1.5 text-sm font-semibold text-blue" label={<T s="All details" />} /></td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export function Timeline({ items }: { items: { title: string; meta: string; note?: string }[] }) {
  return (
    <ol className="space-y-0">
      {items.map((s, i) => (
        <li key={i} className="relative border-l-2 border-line pb-4 pl-5 last:border-transparent last:pb-0">
          <span className={`absolute -left-[7px] top-1.5 size-3 rounded-full ${i === items.length - 1 ? "bg-green ring-4 ring-[#e3f3e9]" : "bg-blue"}`} aria-hidden />
          <p className="font-semibold">{s.title}</p><p className="text-sm text-muted">{s.meta}</p>{s.note && <p className="text-sm">{s.note}</p>}
        </li>
      ))}
    </ol>
  );
}
export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-3 overflow-hidden rounded-full bg-cloud">
      <div className="grow-bar h-full rounded-full bg-blue" style={{ width: `${value}%` }} />
    </div>
  );
}
export function Field({ label, name, hint, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; hint?: string }) {
  const id = `${name}-${useId()}`;
  return (
    <div><label className="label" htmlFor={id}><T s={label} /></label><input name={name} className="input" {...rest} id={id} />{hint && <p className="mt-1 text-sm text-muted"><T s={hint} /></p>}</div>
  );
}
export function Select({ label, name, options, defaultValue }: { label: string; name: string; options: (string | [string, string])[]; defaultValue?: string }) {
  const id = `${name}-${useId()}`;
  return (
    <div><label className="label" htmlFor={id}><T s={label} /></label>
      <select name={name} className="input" defaultValue={defaultValue} id={id}>
        {options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{l}</option>; })}
      </select></div>
  );
}
export function Area({ label, name, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; name: string }) {
  const id = `${name}-${useId()}`;
  return <div><label className="label" htmlFor={id}><T s={label} /></label><textarea name={name} className="input min-h-28" {...rest} id={id} /></div>;
}
