import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Avatar, Badge, Empty, Field, PageHead } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { fileUrl } from "@/components/records";
import { CorrectionValue } from "@/components/CorrectionValue";
import { T } from "@/components/T";
import { verifyCorrection, decideCorrection } from "@/app/actions/admin";
import { FIELD_LABEL } from "@/lib/corrections";
import { fmtDate } from "@/lib/rules";
import type { Correction } from "@/data/member";

type Row = Correction & { member: { id: string; name: string; societyNo: string; rank: string | null; photoId: string | null }; current: Record<string, string | null>; verifiedByMe: boolean };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const me = await requireAdmin("grievances.manage", "grievances.approve");
  const all = (await searchParams).view === "all";
  const rows = await rpc<Row[]>("admin_corrections").catch(() => null);
  if (!rows) return <><PageHead title="Member correction requests" /><Empty text="Correction requests need personal-record access." /></>;
  const shown = rows.filter((r) => all || r.status !== "Decided");
  const members = [...new Map(shown.map((r) => [r.member.id, r.member])).values()];
  return <div className="space-y-4"><PageHead title="Member correction requests" intro="Grouped by member. One officer verifies; a different officer approves each detail. Financial figures cannot be changed here.">
    <div className="flex gap-2"><Link className={all ? "btn-2" : "btn"} href="/admin/corrections"><T s="Open" /></Link><Link className={all ? "btn" : "btn-2"} href="/admin/corrections?view=all"><T s="All" /></Link></div></PageHead>
    {!members.length && <Empty text="No correction requests are waiting." />}
    {members.map((m) => <section key={m.id} className="space-y-3" data-testid="correction-member">
      <header className="flex items-center gap-3"><Avatar name={m.name} src={fileUrl(m.photoId)} className="h-20 w-16 text-lg" /><div><h2 className="text-lg font-bold"><Link className="hover:text-blue" href={`/admin/members/${m.id}`}>{m.name}</Link></h2><p className="text-sm text-muted">{[m.rank, m.societyNo].filter(Boolean).join(" · ")}</p></div></header>
      {shown.filter((r) => r.member.id === m.id).map((r) => <article key={r.ref} className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold">{r.ref}</h3><p className="text-sm text-muted"><T s="Submitted" /> {fmtDate(r.submitted.slice(0, 10))} · {r.verified ? <><T s="Verified" /> {fmtDate(r.verified.slice(0, 10))}</> : <T s="Not verified" />}</p></div><Badge value={r.status} /></div>
        <p className="whitespace-pre-line">{r.reason}</p>{r.remark && <p className="text-sm text-muted"><T s="Officer remarks" />: {r.remark}</p>}
        {r.files.length > 0 && <p className="text-sm"><T s="Documents" />: {r.files.map((f) => <a key={f.id} className="link mr-3" href={`/api/files/${f.id}`}>{f.name}</a>)}</p>}
        <ul className="divide-y divide-line">{r.items.map((i) => { const open = i.status === "Pending" || i.status === "Information Required"; return <li key={i.id} className="space-y-2 py-3" data-testid="correction-item">
          <div className="grid gap-2 sm:grid-cols-[12rem_1fr_1fr_auto] sm:items-center sm:gap-4"><p className="font-semibold"><T s={FIELD_LABEL[i.field] ?? i.field} /></p>
            <div className="text-muted"><span className="text-xs"><T s="Current value" /></span><br /><CorrectionValue field={i.field} value={open ? r.current[i.field] : i.old} name={m.name} /></div>
            <div><span className="text-xs text-muted"><T s="Proposed value" /></span><br /><CorrectionValue field={i.field} value={i.new} name={m.name} /></div><Badge value={i.status} /></div>
          {i.remark && <p className="text-sm">{i.remark}</p>}
          {open && <ActionForm action={decideCorrection} className="flex flex-wrap items-end gap-2"><input type="hidden" name="item" value={i.id} /><div className="min-w-0 flex-1 basis-56"><Field label="Remark for the member" name="remark" maxLength={500} /></div>
            {i.status === "Pending" && me.perms.includes("grievances.approve") && r.verified && !r.verifiedByMe && <Submit name="decision" value="approve"><T s="Approve" /></Submit>}
            <Submit className="btn-2" name="decision" value="info"><T s="Ask for information" /></Submit><Submit className="btn-2" name="decision" value="reject"><T s="Reject" /></Submit></ActionForm>}</li>; })}</ul>
        {me.perms.includes("grievances.manage") && !r.verified && r.items.some((i) => i.status === "Pending") && <ActionForm action={verifyCorrection} className="flex flex-wrap items-end gap-2 rounded-xl bg-cloud p-3"><input type="hidden" name="ref" value={r.ref} /><div className="min-w-0 flex-1 basis-56"><Field label="Verification remarks" name="remark" maxLength={500} /></div><Submit><T s="Mark as verified" /></Submit></ActionForm>}
      </article>)}
    </section>)}
  </div>;
}
