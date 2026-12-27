import { T } from "@/components/T";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, Field, PageHead, Select, Table, SectionHead } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { resolveDifference, uploadImport } from "@/app/actions/admin";
import { formatINR } from "@/lib/money";
import { IMPORT_KINDS } from "@/lib/import";
import { fmtDate } from "@/lib/rules";
import type { Batch } from "@/data/types";

export default async function Page() {
  const me = await requireAdmin("imports.stage", "imports.approve");
  const batches = await rpc<Batch[]>("admin_imports");
  const kinds = Object.entries(IMPORT_KINDS);
  const differences = await rpc<{ id: number; field: string; ledger: number | null; source: number | null; resolution: string | null; resolved: boolean; member: string | null; societyNo: string | null; file: string }[]>("admin_reconciliation");
  const money = (v: number | null) => (v === null ? "—" : formatINR(v));
  return <div className="space-y-5"><PageHead title="Data Imports" intro="Smart CBS stays authoritative. Upload an export you are authorised to use; a second officer executes it." />
    {me.perms.includes("imports.stage") && <><ActionForm action={uploadImport} className="card space-y-3"><div className="grid gap-3 md:grid-cols-2"><Select label="What does the file contain?" name="kind" options={kinds.map(([k, v]): [string, string] => [k, v.label])} />
      <Field label="CSV or XLSX file (up to 2 MB)" name="file" type="file" accept=".csv,.xlsx" required /></div><Submit><T s="Upload and map columns" /></Submit></ActionForm>
      <section><SectionHead title="Excel templates" /><ul className="flex flex-wrap gap-2">{kinds.map(([k, v]) => <li key={k}><a className="btn-2" href={`/api/templates/${k}`}>{v.label}</a></li>)}</ul></section></>}
    <section><SectionHead title="Reconciliation" /><Table head={["Member", "Item", "Was", "Source", "File", "Outcome"]} empty="No differences have been found." rows={differences.map((d) => [d.member ? `${d.member} · ${d.societyNo}` : "—", d.field, money(d.ledger), money(d.source), d.file,
      d.resolved ? d.resolution : me.perms.includes("imports.approve") ? <ActionForm key="r" action={resolveDifference} className="flex min-w-56 flex-wrap gap-2"><span className="basis-full">{d.resolution}</span><input type="hidden" name="id" value={d.id} /><input className="input min-w-0 flex-1" name="note" aria-label={`How ${d.field} was settled`} placeholder="How it was settled" required minLength={5} /><Submit className="btn-2"><T s="Settle" /></Submit></ActionForm> : <Badge key="p" value="Pending" />])} /></section>
    <section><SectionHead title="Import history" /><Table head={["File", "Type", "Uploaded", "Rows", "Valid", "Failed", "Status"]} empty="No file has been imported." rows={batches.map((b) => [<Link key="l" className="link" href={`/admin/imports/${b.id}`}>{b.file}</Link>, IMPORT_KINDS[b.kind]?.label ?? b.kind, fmtDate(b.at), b.total, b.valid, b.failed, <Badge key="s" value={b.status} />])} />
      {me.perms.includes("reports") && <p className="mt-3"><a className="btn-2" href="/api/export/failed-imports"><T s="Download failed records report" /></a></p>}</section></div>;
}
