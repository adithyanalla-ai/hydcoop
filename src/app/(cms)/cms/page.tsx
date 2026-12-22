import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { db } from "@/data/store";
import { Badge, Empty, PageHead } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { moveContent } from "@/app/actions/staff";
import { CONTENT_STATES, nextContentStates } from "@/lib/rules";
export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string; state?: string }> }) {
  const { user } = await requireStaff();
  const editor = can(user.role, "content.edit"), publisher = can(user.role, "content.publish");
  if (!editor && !publisher) notFound();
  const { type = "", state = "" } = await searchParams;
  const items = db().content.filter((c) => (!type || c.type === type) && (!state || c.state === state)).sort((a, b) => a.type.localeCompare(b.type) || (a.order ?? 0) - (b.order ?? 0));
  return <div className="space-y-4"><PageHead title="Website content" intro="Draft → Under review → Approved → Published → Archived. Authors cannot approve their own work.">{editor && <Link className="btn" href="/cms/new">New item</Link>}</PageHead>
    <form method="get" className="flex flex-col gap-2 sm:flex-row"><select name="type" defaultValue={type} className="input sm:max-w-52" aria-label="Type"><option value="">All types</option>{[...new Set(db().content.map((c) => c.type))].map((x) => <option key={x}>{x}</option>)}</select>
      <select name="state" defaultValue={state} className="input sm:max-w-52" aria-label="State"><option value="">All states</option>{CONTENT_STATES.map((x) => <option key={x}>{x}</option>)}</select><button className="btn-2">Filter</button></form>
    {!items.length && <Empty text="No content matches." />}
    <ul className="space-y-2">{items.map((c) => <li key={c.id} className="card !py-3" data-testid={`content-${c.title}`}><div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><p className="font-bold">{c.title}</p><p className="text-sm text-muted">{c.type} · {c.meta?.designation ?? c.category} · {c.audience}{c.type === "leader" ? ` · order ${c.order ?? 0}` : ""}</p></div><Badge value={c.state} /></div>
      <div className="mt-2 flex flex-wrap items-start gap-2">{editor && <Link className="btn-2" href={`/cms/${c.id}`}>Edit</Link>}
        <ActionForm action={moveContent} className="flex flex-wrap gap-2"><input type="hidden" name="id" value={c.id} />
          {nextContentStates(c.state).filter((to) => (["Approved", "Published", "Archived"].includes(to) ? publisher : editor)).map((to) => <Submit key={to} name="to" value={to} className={to === "Draft" ? "btn-2" : "btn"}>{to === "Under review" ? "Send for review" : to === "Approved" ? "Approve" : to === "Published" ? "Publish" : to === "Archived" ? "Archive" : "Return to draft"}</Submit>)}</ActionForm></div></li>)}</ul></div>;
}
