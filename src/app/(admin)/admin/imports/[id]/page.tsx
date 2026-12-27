import { T } from "@/components/T";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, Facts, Field, PageHead, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { attachReference, decideImport, sendImportEntries, validateImport } from "@/app/actions/admin";
import { formatINR } from "@/lib/money";
import { IMPORT_KINDS, IMPORT_RULES, suggestMapping } from "@/lib/import";
import type { Batch } from "@/data/types";

interface Outcome {
  vouchers: { id: string; reference: string; status: string; total: number }[]; journals: { reference: string; status: string; total: number }[];
  fileTotal: number; loadedTotal: number; references: { id: string; member: string; societyNo: string; name: string; type: string; attached: boolean }[] | null;
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin("imports.stage", "imports.approve");
  const id = (await params).id;
  const b = (await rpc<Batch[]>("admin_imports")).find((x) => x.id === id);
  if (!b) notFound();
  const def = IMPORT_KINDS[b.kind];
  const open = b.status === "Mapping" || b.status === "Staged";
  const suggested = suggestMapping(b.kind, b.headers);
  const totals = Object.entries(await rpc<Record<string, number>>("import_totals", { p_batch: b.id }));
  const asEntries = ["recoveries", "payments", "openings"].includes(b.kind);
  const out = b.status === "Accepted" || b.status === "Submitted" ? await rpc<Outcome>("import_outcome", { p_batch: b.id }) : null;
  return <div className="space-y-4"><PageHead title={b.file} intro={def.label}><Badge value={b.status} /></PageHead>
    <div className="card"><Facts items={[["Rows in file", b.total], ["Valid", b.status === "Mapping" ? "Not validated" : b.valid], ["Failed", b.status === "Mapping" ? "Not validated" : b.failed], ["Differences for reconciliation", b.differences]]} /><p className="mt-3 text-sm text-muted">{IMPORT_RULES[b.kind]}</p></div>
    {totals.length > 0 && <section className="card"><h2 className="mb-2 font-bold"><T s="Totals of valid rows" /></h2><p className="mb-2 text-sm text-muted"><T s="Check these against the source report before execution." /></p><Facts cols="sm:grid-cols-3" items={totals.map(([k, v]): [string, string] => [def.columns.find((c) => c.key === k)?.label ?? k, formatINR(v)])} /></section>}
    {open && b.mine && <ActionForm action={validateImport} className="card space-y-3"><input type="hidden" name="id" value={b.id} /><h2 className="font-bold"><T s="Column mapping" /></h2>
      <div className="grid gap-3 md:grid-cols-3">{def.columns.map((c) => <div key={c.key}><label className="label" htmlFor={`map.${c.key}`}>{c.label}{c.required ? " *" : ""}</label>
        <select id={`map.${c.key}`} name={`map.${c.key}`} className="input" defaultValue={b.mapping?.[c.key] ?? suggested[c.key] ?? ""}><option value=""><T s="Not in file" /></option>{b.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}</select></div>)}</div>
      <Submit className="btn-2"><T s="Validate and preview" /></Submit></ActionForm>}
    {b.preview.length > 0 && <section><h2 className="mb-2 font-bold"><T s="Preview (first 25 rows, problems first)" /></h2><Table head={["Line", "Values", "Result"]} rows={b.preview.map((r) => [r.line, Object.entries(r.raw).map(([k, v]) => `${def.columns.find((c) => c.key === k)?.label ?? k}: ${(def.columns.find((c) => c.key === k) as { kind?: string } | undefined)?.kind === "money" ? Number(v) / 100 : v}`).join("; "),
      r.errors.length ? <span key="e" className="font-semibold text-[#9b1c14]">{r.errors.join("; ")}</span> : <Badge key="ok" value="Verified" label="Ready" />])} /></section>}
    {b.status === "Staged" && b.mine && asEntries && me.perms.includes("finance.prepare") && <ActionForm action={sendImportEntries} className="card space-y-3"><input type="hidden" name="id" value={b.id} />
      {b.kind === "openings" && <Field label="Opening balance date" name="asOf" type="date" />}
      <p className="text-muted"><T s="Valid rows become entries awaiting a second officer. Nothing is posted by this step." /></p><Submit><T s="Send for approval" /></Submit></ActionForm>}
    {out && <section className="card space-y-3"><h2 className="font-bold"><T s="Result and reconciliation" /></h2>
      {out.fileTotal > 0 && <Facts items={[["Total of valid rows", formatINR(out.fileTotal)], ["Total loaded", formatINR(out.loadedTotal)], ["Difference", formatINR(out.fileTotal - out.loadedTotal)]]} />}
      {out.vouchers.length + out.journals.length > 0 && <Table head={["Reference", "Total", "Status"]} rows={[...out.vouchers.map((v) => [<Link key="v" className="link" href={`/admin/posting/${v.id}`}>{v.reference}</Link>, formatINR(v.total), <Badge key="s" value={v.status} />]),
        ...out.journals.map((j) => [<Link key="j" className="link" href="/admin/accounting">{j.reference}</Link>, formatINR(j.total), <Badge key="s" value={j.status} />])]} />}
      {out.references && out.references.length > 0 && <Table head={["Member", "File Name", "Document Type", "File"]} rows={out.references.map((r) => [r.societyNo, r.name, r.type,
        r.attached ? <Badge key="a" value="Verified" label="Attached" /> : me.perms.includes("members.write") && me.perms.includes("members.private")
          ? <ActionForm key="f" action={attachReference} className="flex flex-wrap items-center gap-2"><input type="hidden" name="ref" value={r.id} /><input type="hidden" name="member" value={r.member} /><input type="hidden" name="type" value={r.type} />
            <input className="input max-w-56" type="file" name="file" aria-label={`${r.name} ${r.societyNo}`} accept={r.type === "Photograph" ? "image/*" : "application/pdf,image/*"} required /><Submit className="btn-2"><T s="Attach" /></Submit></ActionForm> : "Waiting for file"])} />}
    </section>}
    {open && me.perms.includes("imports.approve") && (b.mine ? <p className="card"><T s="You uploaded this file, so a different officer must execute it." /></p>
      : <ActionForm action={decideImport} className="card space-y-3"><input type="hidden" name="id" value={b.id} /><Field label="Data is correct as of" name="asOf" type="date" />
        <p className="text-muted"><T s="Only valid rows are imported. Balances are never overwritten: differences are posted as adjustment entries." /></p>
        <div className="flex flex-wrap gap-2">{b.status === "Staged" && !asEntries && <Submit name="intent" value="accept"><T s="Execute import" /></Submit>}<Submit className="btn-2" name="intent" value="discard"><T s="Discard" /></Submit></div></ActionForm>)}
    <Link className="link" href="/admin/imports"><T s="← All imports" /></Link></div>;
}
