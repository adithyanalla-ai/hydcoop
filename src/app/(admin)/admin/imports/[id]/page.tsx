import { T } from "@/components/T";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, Facts, Field, PageHead, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { decideImport, validateImport } from "@/app/actions/admin";
import { formatINR } from "@/lib/money";
import { IMPORT_KINDS, IMPORT_RULES, suggestMapping } from "@/lib/import";
import type { Batch } from "@/data/types";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin("imports.stage", "imports.approve");
  const id = (await params).id;
  const b = (await rpc<Batch[]>("admin_imports")).find((x) => x.id === id);
  if (!b) notFound();
  const def = IMPORT_KINDS[b.kind];
  const open = b.status === "Mapping" || b.status === "Staged";
  const suggested = suggestMapping(b.kind, b.headers);
  const totals = Object.entries(await rpc<Record<string, number>>("import_totals", { p_batch: b.id }));
  return <div className="space-y-4"><PageHead title={b.file} intro={def.label}><Badge value={b.status} /></PageHead>
    <div className="card"><Facts items={[["Rows in file", b.total], ["Valid", b.status === "Mapping" ? "Not validated" : b.valid], ["Failed", b.status === "Mapping" ? "Not validated" : b.failed], ["Differences for reconciliation", b.differences]]} /><p className="mt-3 text-sm text-muted">{IMPORT_RULES[b.kind]}</p></div>
    {totals.length > 0 && <section className="card"><h2 className="mb-2 font-bold">Totals of valid rows</h2><p className="mb-2 text-sm text-muted">Check these against the source report before execution.</p><Facts cols="sm:grid-cols-3" items={totals.map(([k, v]): [string, string] => [def.columns.find((c) => c.key === k)?.label ?? k, formatINR(v)])} /></section>}
    {open && b.mine && <ActionForm action={validateImport} className="card space-y-3"><input type="hidden" name="id" value={b.id} /><h2 className="font-bold">Column mapping</h2>
      <div className="grid gap-3 md:grid-cols-3">{def.columns.map((c) => <div key={c.key}><label className="label" htmlFor={`map.${c.key}`}>{c.label}{c.required ? " *" : ""}</label>
        <select id={`map.${c.key}`} name={`map.${c.key}`} className="input" defaultValue={b.mapping?.[c.key] ?? suggested[c.key] ?? ""}><option value="">Not in file</option>{b.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}</select></div>)}</div>
      <Submit className="btn-2"><T s="Validate and preview" /></Submit></ActionForm>}
    {b.preview.length > 0 && <section><h2 className="mb-2 font-bold">Preview (first 25 rows, problems first)</h2><Table head={["Line", "Values", "Result"]} rows={b.preview.map((r) => [r.line, Object.entries(r.raw).map(([k, v]) => `${def.columns.find((c) => c.key === k)?.label ?? k}: ${(def.columns.find((c) => c.key === k) as { kind?: string } | undefined)?.kind === "money" ? Number(v) / 100 : v}`).join("; "),
      r.errors.length ? <span key="e" className="font-semibold text-[#9b1c14]">{r.errors.join("; ")}</span> : <Badge key="ok" value="Verified" label="Ready" />])} /></section>}
    {open && me.perms.includes("imports.approve") && (b.mine ? <p className="card">You uploaded this file, so a different officer must execute it.</p>
      : <ActionForm action={decideImport} className="card space-y-3"><input type="hidden" name="id" value={b.id} /><Field label="Data is correct as of" name="asOf" type="date" />
        <p className="text-muted">Only valid rows are imported. Balances are never overwritten: differences are posted as adjustment entries.</p>
        <div className="flex flex-wrap gap-2">{b.status === "Staged" && <Submit name="intent" value="accept"><T s="Execute import" /></Submit>}<Submit className="btn-2" name="intent" value="discard"><T s="Discard" /></Submit></div></ActionForm>)}
    <Link className="link" href="/admin/imports">← All imports</Link></div>;
}
