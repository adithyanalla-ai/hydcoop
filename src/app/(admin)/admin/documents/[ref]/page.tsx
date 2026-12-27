import { T } from "@/components/T";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Area, Badge, Field, PageHead, Select } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { DocumentViewer } from "@/components/DocumentViewer";
import { addDocumentFile, decideDocument, recordFromDocument, retryExtraction, reviewDocument } from "@/app/actions/documents";
import { problem } from "@/lib/ocr/fields";
import type { DigiDocument } from "@/data/types";
import { RecordMatch } from "@/components/RecordMatch";
import { DocumentVoucher } from "@/components/DocumentVoucher";
import type { TableRow } from "@/lib/ocr/table";

const KINDS: [string, string][] = [["page", "Form page"], ["member-photo", "Member photograph"], ["nominee-photo", "Nominee photograph"], ["support", "Supporting document"]];
export default async function Page({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ member?: string }> }) {
  const me = await requireAdmin("documents.read", "documents.financial");
  const d = await rpc<DigiDocument | null>("digi_get", { p_ref: (await params).ref.slice(0, 30) });
  if (!d) notFound();
  const financialOnly = !me.perms.includes("documents.process");
  const open = (!financialOnly || (me.perms.includes("documents.financial") && ["recovery-statement", "financial"].includes(d.category))) && ["Uploaded", "Review"].includes(d.status), membership = d.category === "membership";
  const labels = Object.fromEntries(d.template.fields.map((f) => [f.key, f.label]));
  const { _table, ...extracted } = d.extracted as DigiDocument["extracted"] & { _table?: { rows: TableRow[] } };
  const financial = ["recovery-statement", "financial"].includes(d.category);
  const makesRecord = ["welfare", "scholarship", "retirement", "nominee", "loan"].includes(d.category);
  return <div className="space-y-4">
    <PageHead title={`${d.ref} · ${d.template.title}`} />
    <p className="flex flex-wrap items-center gap-2"><Badge value={d.status} /><span className="text-sm text-muted"><T s="Reading:" />{" "}{d.ocrStatus}{d.ocrProvider && d.ocrProvider !== "none" ? ` (${d.ocrProvider})` : ""}</span>
      {d.application && <Link className="link" href={`/admin/applications/${d.application}`}><T s="Application" />{" "}{d.application}</Link>}
      {d.status === "Approved" && <Link className="link" href={d.template.route}><T s="Continue in the related screen" /></Link>}</p>
    {d.ocrError && <p role="alert" className="card !py-3"><T s="Reading failed after" />{" "}{d.ocrAttempts}{" "}<T s={d.ocrAttempts === 1 ? "attempt" : "attempts"} />: {d.ocrError}{" "}<T s="You can retry or type the fields." /></p>}
    {d.recordRef && <p className="card !py-3"><T s="Record created from this document:" />{" "}<strong>{d.recordRef}</strong></p>}
    {d.decisionNote && <p className="card !py-3"><T s="Decision note:" />{" "}{d.decisionNote}</p>}
    {d.matches.map((m) => <p key={m} role="alert" className="rounded-xl bg-[#fdeceb] p-3 font-semibold text-[#9b1c14]">{m}</p>)}
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <section aria-label="Original document" className="min-w-0 space-y-3 xl:sticky xl:top-20">
        <DocumentViewer files={d.files} extracted={extracted} labels={labels} />
        {open && <details className="card"><summary className="min-h-11 cursor-pointer font-bold"><T s="Add a page, photograph or replacement" /></summary>
          <ActionForm action={addDocumentFile}><input type="hidden" name="id" value={d.id} /><input type="hidden" name="ref" value={d.ref} />
            <Select label="Kind" name="kind" options={KINDS} />
            <Select label="Replaces" name="replaces" options={[["", "Nothing: add as a new file"], ...d.files.filter((f) => f.current).map((f) => [f.id, f.name] as [string, string])]} />
            <Field label="File (under 4 MB)" name="file" type="file" accept="application/pdf,image/*" required /><Submit className="btn-2"><T s="Add file" /></Submit></ActionForm></details>}
      </section>
      <section aria-label="Digital form" className="min-w-0 space-y-3">
        {open && <ActionForm action={retryExtraction} className="flex flex-wrap items-center gap-2"><input type="hidden" name="ref" value={d.ref} /><Submit className="btn-2"><T s="Retry extraction" /></Submit></ActionForm>}
        <ActionForm action={reviewDocument} className="card space-y-3">
          <input type="hidden" name="ref" value={d.ref} />
          <div className="grid gap-3 sm:grid-cols-2">{d.template.fields.map((f) => {
            const value = d.fields[f.key] ?? "", read = extracted[f.key], warn = problem(value, f), low = read?.confidence != null && read.confidence < 70 && read.value === value;
            return <label key={f.key} className="block min-w-0"><span className="label">{f.label}{f.required ? " *" : ""}</span>
              <input type="hidden" name={`type.${f.key}`} value={f.type ?? ""} />
              <input key={value} className={`input ${warn && (value || f.required) ? "!border-blue" : ""}`} name={`field.${f.key}`} defaultValue={value} readOnly={!open} />
              <span className="block text-xs text-muted">{read ? `Read${read.confidence != null ? ` with ${read.confidence}% confidence` : ""}${read.value !== value ? `: “${read.value}”, corrected` : ""}. ` : ""}
                {(warn || low) && <strong className="text-navy">{warn ?? "Low confidence: check the scan"}</strong>}</span></label>;
          })}</div>
          {!membership && !financial && <Field label="Member's society number" name="societyNo" defaultValue={d.societyNo ?? ""} readOnly={!open} />}
          <Area label="Review notes" name="notes" defaultValue={d.notes ?? ""} readOnly={!open} />
          {open && <><div className="flex flex-wrap gap-2"><Submit className="btn-2" name="action" value="save"><T s="Save draft" /></Submit>{!financial && <Submit name="action" value="submit"><T s={membership ? "Submit for verification" : "Submit for approval"} /></Submit>}</div>
            <details><summary className="link cursor-pointer"><T s="Reject this document" /></summary><div className="mt-2 space-y-2"><Field label="Reason for rejecting" name="note" /><Submit className="btn-2" name="action" value="reject"><T s="Reject document" /></Submit></div></details></>}
        </ActionForm>
        {makesRecord && d.status === "Review" && d.societyNo && <ActionForm action={recordFromDocument} className="card space-y-2"><input type="hidden" name="ref" value={d.ref} />
          <h2 className="text-lg font-bold"><T s="Create the record" /></h2><p className="text-sm text-muted"><T s="Creates a draft from the saved fields. It still needs the usual verification and approval. Save your corrections first." /></p><Submit className="btn-2"><T s="Create from saved fields" /></Submit></ActionForm>}
        {me.perms.includes("documents.approve") && d.status === "Pending Approval" && <section className="card"><h2 className="mb-2 text-lg font-bold"><T s="Decision" /></h2>
          {!d.canDecide ? <p className="text-muted"><T s="You worked on this document, so another officer must decide." /></p>
            : <ActionForm action={decideDocument}><input type="hidden" name="ref" value={d.ref} /><Field label="Note (required to return or reject)" name="note" />
              <div className="flex flex-wrap gap-2"><Submit name="action" value="approve"><T s="Approve document" /></Submit><Submit className="btn-2" name="action" value="return"><T s="Return for correction" /></Submit><Submit className="btn-2" name="action" value="reject"><T s="Reject" /></Submit></div></ActionForm>}
          <p className="mt-2 text-sm text-muted"><T s="Approval files the document against the member. It changes no balance, loan or settlement." /></p></section>}
      </section>
    </div>
    {financial && <DocumentVoucher docRef={d.ref} rows={_table?.rows ?? []} fields={d.fields} vouchers={d.vouchers} canPrepare={me.perms.includes("finance.prepare") && d.status !== "Rejected"} />}
    {!financial && me.perms.includes("members.read") && !["Uploaded", "Rejected"].includes(d.status) && <RecordMatch docRef={d.ref} memberNo={(await searchParams).member?.slice(0, 30) ?? ""} fields={d.fields} extracted={extracted} labels={labels}
      canPropose={me.perms.includes("documents.process")} canDecide={me.perms.includes("documents.approve")} />}
    <details className="card"><summary className="min-h-11 cursor-pointer font-bold"><T s="Audit history" /></summary>
      <ol className="space-y-2 text-sm">{d.history.map((h, i) => <li key={i}><strong>{h.action}</strong> · {h.by} · {new Date(h.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
        {h.detail?.changed && Object.entries(h.detail.changed).map(([k, [a, b]]) => <span key={k} className="block text-muted">{labels[k] ?? k}: {a ?? "blank"} → {b ?? "blank"}</span>)}
        {h.detail?.note && <span className="block text-muted">{h.detail.note}</span>}</li>)}</ol>
      <ul className="mt-3 text-sm">{d.files.filter((f) => !f.current).map((f) => <li key={f.id}><a className="link" href={`/api/documents/${f.id}`}><T s="Superseded original:" />{" "}{f.name}</a></li>)}</ul></details>
  </div>;
}
