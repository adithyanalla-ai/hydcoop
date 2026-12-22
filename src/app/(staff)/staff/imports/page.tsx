import { requireStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { db } from "@/data/store";
import { Badge, Empty, Facts, Field, PageHead, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { decideImport, stageFile } from "@/app/actions/staff";
import { fmtDate } from "@/lib/rules";
import { isDemo } from "@/lib/config";
export default async function Page() {
  const { user } = await requireStaff("members.financial");
  return <div className="space-y-5"><PageHead title="Smart CBS imports" intro="Upload an approved export, preview it, then have a second officer authorise it. Imports never overwrite balances." />
    <div className="card"><Facts cols="sm:grid-cols-3" items={[["Integration status", "Manual file import. No Smart CBS API is connected."], ["Data as of", fmtDate(db().settings.dataAsOf)], ["Mode", isDemo ? "Demonstration" : "Production"]]} /><a className="link" href="/sample-import.csv" download>Download a sample file</a></div>
    {can(user.role, "import.stage") && <ActionForm action={stageFile} className="card space-y-3"><Field label="CSV or Excel export" name="file" type="file" accept=".csv,.xlsx" required /><Submit>Validate and preview</Submit></ActionForm>}
    {!db().imports.length && <Empty text="No imports yet." />}
    {db().imports.map((b) => <article key={b.id} className="card space-y-3"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-bold">{b.file}</h2><Badge value={b.status} /></div>
      <Facts items={[["Rows", b.total], ["Valid", b.valid], ["Failed", b.failed], ["Duplicates", b.duplicates], ["Mismatches", b.mismatches], ["Uploaded by", db().staff.find((s) => s.id === b.by)?.name], ["Authorised by", db().staff.find((s) => s.id === b.approvedBy)?.name ?? "—"], ["Date", fmtDate(b.at)]]} />
      <Table head={["Line", "Society no", "Name", "Result"]} rows={b.rows.slice(0, 50).map((r) => [r.line, r.societyNo || "—", r.name, r.errors.length ? r.errors.join("; ") : r.mismatches.length ? `Review: ${r.mismatches.join(", ")} differ` : "Matches"])} />
      {b.status === "Staged" && can(user.role, "import.approve") && <ActionForm action={decideImport} className="flex flex-wrap gap-2"><input type="hidden" name="id" value={b.id} /><Submit name="intent" value="accept">Authorise</Submit><Submit name="intent" value="discard" className="btn-2">Discard</Submit></ActionForm>}
    </article>)}
    {can(user.role, "reports") && db().imports.length > 0 && <a className="btn-2" href="/api/export/failed-imports">Failed and mismatched records (CSV)</a>}</div>;
}
