import { T } from "@/components/T";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Area, Badge, Field, PageHead, SectionHead, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { Workflow, allowedNext } from "@/components/admin";
import { moveContent, saveScheme } from "@/app/actions/admin";
import { nextContentStates, fmtDate } from "@/lib/rules";
import { formatINR } from "@/lib/money";
import type { Content, LoanScheme } from "@/data/types";

export default async function Page() {
  const me = await requireAdmin("content.edit", "content.publish");
  const { content, schemes } = await rpc<{ content: Content[]; schemes: LoanScheme[] }>("admin_content");
  const scheme = (s?: LoanScheme) => (
    <ActionForm action={saveScheme}><div className="grid gap-3 md:grid-cols-3">
      <Field label="Short code" name="slug" defaultValue={s?.slug} pattern="[a-z0-9-]{3,60}" readOnly={!!s} required /><Field label="Name" name="name" defaultValue={s?.name} required /><Field label="Interest rate (% a year)" name="rate" type="number" step="0.01" min={0} defaultValue={s ? s.rateBps / 100 : ""} required />
      <Field label="Maximum months" name="maxMonths" type="number" min={1} defaultValue={s?.maxMonths} required /><Field label="Maximum amount (₹)" name="maxAmount" defaultValue={s ? s.maxAmount / 100 : ""} required /><Field label="Sureties required" name="suretyCount" type="number" min={0} max={4} defaultValue={s?.suretyCount ?? 0} />
      <Area label="Eligibility" name="eligibility" defaultValue={s?.eligibility ?? ""} /><Area label="Required documents (one per line)" name="documents" defaultValue={s?.documents.join("\n")} /></div>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="active" defaultChecked={s?.active ?? false} className="size-5 accent-blue" /><T s="Show publicly and accept applications" /></label><Submit><T s="Save scheme" /></Submit></ActionForm>);
  return <div className="space-y-6"><PageHead title="Website Management" intro="Changes are public only after a second officer approves them and they are published.">{me.perms.includes("content.edit") && <Link className="btn" href="/admin/content/new"><T s="New item" /></Link>}</PageHead>
    <Table head={["Title", "Type", "Date", "Status", "Actions"]} empty="No content yet." rows={content.map((c) => [
      me.perms.includes("content.edit") ? <Link key="l" className="link" href={`/admin/content/${c.id}`}>{c.title}</Link> : c.title, c.type, c.date ? fmtDate(c.date) : "—", <Badge key="s" value={c.state} />,
      <Workflow key="w" id={c.id} next={allowedNext(nextContentStates(c.state), me.perms).filter((t) => !(t === "Approved" && c.author === me.uid))} action={moveContent} />])} />
    <section className="space-y-3"><SectionHead title="Loan schemes" />
      {schemes.map((s) => <details key={s.slug} className="card"><summary className="min-h-11 cursor-pointer py-2"><strong>{s.name}</strong> · {s.rateBps / 100}% · up to {formatINR(s.maxAmount)} · {s.active ? "Public" : "Hidden"}</summary>{me.perms.includes("content.publish") ? scheme(s) : <p className="text-muted"><T s="Publishing permission is needed to change schemes." /></p>}</details>)}
      {me.perms.includes("content.publish") && <details className="card"><summary className="min-h-11 cursor-pointer py-2 font-bold"><T s="Add a loan scheme" /></summary>{scheme()}</details>}</section>
  </div>;
}
