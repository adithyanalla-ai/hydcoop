import { T } from "@/components/T";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { Area, Badge, Field, Select, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { voucherFromDocument } from "@/app/actions/documents";
import { KINDS, COMPONENTS } from "@/lib/posting";
import { toCsvText, type TableRow } from "@/lib/ocr/table";

/** Rows read from the scan are a proposal to check. Only the existing voucher approval posts anything. */
export function DocumentVoucher({ docRef, rows, fields, vouchers, canPrepare }: { docRef: string; rows: TableRow[]; fields: Record<string, string>; vouchers: { id: string; reference: string; status: string }[]; canPrepare: boolean }) {
  const live = vouchers.some((v) => ["Pending approval", "Posted"].includes(v.status));
  return <section className="card space-y-3" data-testid="document-voucher">
    <h2 className="text-lg font-bold"><T s="Proposed transaction" /></h2>
    {vouchers.map((v) => <p key={v.id} className="flex flex-wrap items-center gap-2"><Link className="link" href={`/admin/posting/${v.id}`}>{v.reference}</Link><Badge value={v.status} /></p>)}
    {rows.length > 0 && <><h3 className="font-bold"><T s="Read from the scan (not posted)" /></h3>
      <Table head={["Member", ...COMPONENTS.map(([, l]) => l), "Row total", "Confidence", "Check"]} empty="No rows."
        rows={rows.map((r) => [r.id, ...COMPONENTS.map(([k]) => r.amounts[k] ?? ""), r.total, r.confidence === null ? "Not stated" : `${r.confidence}%`, r.warning ?? "Compare with the scan"])} /></>}
    {!canPrepare ? <p className="text-muted"><T s="An officer who may prepare transactions turns these rows into a voucher. A different officer then approves it." /></p>
      : live ? <p className="text-muted"><T s="A voucher from this document is awaiting approval or posted." /></p>
      : <ActionForm action={voucherFromDocument} className="space-y-3">
        <input type="hidden" name="ref" value={docRef} /><input type="hidden" name="key" value={randomUUID()} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Transaction type" name="kind" options={KINDS.map(([v, l]) => [v, l])} />
          <Field label="Transaction date" name="date" type="date" defaultValue={/^\d{4}-\d{2}-\d{2}$/.test(fields.date ?? "") ? fields.date : ""} required />
          <Field label="Recovery month (salary recovery only)" name="month" type="month" />
          <Field label="Source reference" name="sourceRef" defaultValue={fields.sourceRef ?? ""} required />
        </div>
        <Field label="Description" name="narration" defaultValue={`From scanned document ${docRef}`} required />
        <Area label="Rows (comma separated, first line is the heading). Correct them against the scan." name="rows" rows={8} defaultValue={toCsvText(rows)} />
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="checked" value="yes" className="size-5" />{" "}<T s="I compared every row with the scan" /></label>
        <div className="flex flex-wrap gap-2"><Submit className="btn-2" name="mode" value="check"><T s="Check only" /></Submit><Submit name="mode" value="submit"><T s="Send for approval" /></Submit></div>
      </ActionForm>}
  </section>;
}
