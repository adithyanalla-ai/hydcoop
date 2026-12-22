import { requireStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { db } from "@/data/store";
import { Badge, Empty, Field, PageHead, Timeline } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { actOnRequest } from "@/app/actions/staff";
import { fmtDate } from "@/lib/rules";
export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string; c?: string }> }) {
  const { user } = await requireStaff("members.financial");
  const { s = "open", c = "" } = await searchParams;
  const list = db().requests.filter((r) => (s === "all" || ["Submitted", "Verified"].includes(r.status)) && (!c || r.category === c));
  return <div className="space-y-4"><PageHead title="Verification and approvals" intro="One officer verifies, a different officer approves. Records change only on approval." />
    <form method="get" className="flex flex-col gap-2 sm:flex-row"><select name="s" defaultValue={s} className="input sm:max-w-48" aria-label="Status"><option value="open">Open</option><option value="all">All</option></select>
      <select name="c" defaultValue={c} className="input sm:max-w-xs" aria-label="Category"><option value="">All categories</option>{[...new Set(db().requests.map((r) => r.category))].map((x) => <option key={x}>{x}</option>)}</select><button className="btn-2">Filter</button></form>
    {!list.length && <Empty text="The queue is clear." />}
    {list.map((r) => {
      const m = db().members.find((x) => x.id === r.memberId)!;
      const open = ["Submitted", "Verified"].includes(r.status);
      const data = r.change ? Object.entries(r.change.data).filter(([k, v]) => v && !["others", "photoId", "target"].includes(k)) : [];
      return <article key={r.id} className="card" data-testid={`req-${r.ref}`}><div className="flex flex-wrap justify-between gap-2"><div><h2 className="font-bold">{r.category}</h2><p className="text-sm text-muted">{r.ref} · {m.name} ({m.societyNo}) · {fmtDate(r.submitted)}</p></div><Badge value={r.status} /></div>
        <p className="my-2">{r.details}</p>
        {data.length > 0 && <dl className="mb-2 rounded-xl bg-ivory p-3">{data.map(([k, v]) => <div key={k} className="flex gap-2"><dt className="font-semibold capitalize">{k}:</dt><dd>{v}</dd></div>)}</dl>}
        {r.files.map((f, i) => <a key={f} className="link mr-4" href={`/api/files/${f}`}>Attachment {i + 1}</a>)}
        <details className="my-2"><summary className="min-h-8 cursor-pointer text-sm font-semibold">History</summary><div className="mt-2"><Timeline items={r.history.map((h) => ({ title: h.status, meta: `${fmtDate(h.at)} · ${h.by}`, note: h.remark }))} /></div></details>
        {open && <ActionForm action={actOnRequest} className="space-y-2"><input type="hidden" name="id" value={r.id} /><Field label="Remark (visible to member)" name="remark" />
          <div className="flex flex-wrap gap-2">
            {r.status === "Submitted" && can(user.role, "requests.verify") && <Submit name="intent" value="verify">Verify</Submit>}
            {r.status === "Verified" && can(user.role, "requests.approve") && <Submit name="intent" value="approve">Approve</Submit>}
            {!r.change && can(user.role, "requests.verify") && <Submit name="intent" value="resolve" className="btn-2">Resolve with response</Submit>}
            {can(user.role, "requests.approve") ? <Submit name="intent" value="reject-final" className="btn-2">Reject</Submit> : <Submit name="intent" value="reject" className="btn-2">Reject</Submit>}
          </div></ActionForm>}
      </article>;
    })}</div>;
}
