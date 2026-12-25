import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, Field, PageHead, Select, Table } from "@/components/ui";
import { DocumentUploader } from "@/components/DocumentUploader";
import { ocrProvider } from "@/lib/ocr";
import { fmtDate } from "@/lib/rules";
import type { DigiRow } from "@/data/types";

const STATUSES = ["Uploaded", "Review", "Pending Approval", "Approved", "Routed", "Rejected"];
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; category?: string; q?: string }> }) {
  const me = await requireAdmin("documents.read");
  const p = await searchParams, status = p.status ?? "", category = p.category ?? "", q = (p.q ?? "").slice(0, 80);
  const [rows, templates] = await Promise.all([rpc<DigiRow[]>("digi_list", { p_status: status, p_category: category, p_q: q }), rpc<{ category: string; title: string }[]>("digi_templates")]);
  const categories = templates.map((t) => [t.category, t.title] as [string, string]);
  return <div className="space-y-4">
    <PageHead title="Document Digitisation" intro="Turn completed paper forms into checked digital records. Originals are kept unchanged, and nothing is approved or posted automatically." />
    <p className="card !py-3 text-sm" role="note">{ocrProvider() ? `Automatic reading is on (${ocrProvider()!.name}). Check every value: handwriting and Telugu text may be read wrongly or not at all.` : "Automatic reading is off: no OCR service is set up. Upload the scan and type the fields beside it."}</p>
    {me.perms.includes("documents.process") && <DocumentUploader categories={categories} />}
    <form className="card grid items-end gap-3 md:grid-cols-4">
      <Field label="Search reference, name or number" name="q" defaultValue={q} />
      <Select label="Category" name="category" defaultValue={category} options={[["", "All"], ...categories]} />
      <Select label="Status" name="status" defaultValue={status} options={[["", "All"], ...STATUSES.map((s) => [s, s] as [string, string])]} />
      <button className="btn-2">Filter</button>
    </form>
    <Table head={["Reference", "Category", "Name", "Uploaded", "Reading", "Status"]} empty="No documents." rows={rows.map((d) => [
      <Link key="l" className="link" href={`/admin/documents/${d.ref}`}>{d.ref}</Link>, d.category, d.name ?? d.societyNo ?? "—", `${fmtDate(d.uploaded)} · ${d.uploadedBy}`, d.ocrStatus, <Badge key="s" value={d.status} />])} />
    <p><Link className="link" href="/admin/documents/templates">Form templates</Link></p>
  </div>;
}
