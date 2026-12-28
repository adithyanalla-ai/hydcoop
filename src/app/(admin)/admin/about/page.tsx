import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, PageHead, Table } from "@/components/ui";
import { T } from "@/components/T";
import { ABOUT_SECTIONS, OFFICIAL_FIELDS } from "@/lib/about";
import type { Content } from "@/data/types";

export default async function Page() {
  const me = await requireAdmin("content.edit", "content.publish");
  const pages = (await rpc<{ content: Content[] }>("admin_content")).content.filter((c) => c.type === "page");
  const edit = me.perms.includes("content.edit");
  const row = (slot: string, title: string, missing: string) => {
    const found = pages.filter((p) => p.category === slot);
    const now = found.find((p) => p.state === "Published") ?? found[0];
    return [<T key="t" s={title} />, now ? <Badge key="s" value={now.state} /> : <span key="s" className="font-semibold text-crimson"><T s={missing} /></span>,
      edit ? <Link key="a" className="link" href={now ? `/admin/content/${now.id}` : `/admin/content/new?type=page&category=${encodeURIComponent(slot)}`}><T s={now ? "Edit and preview" : "Write"} /></Link> : null];
  };
  const official = pages.find((p) => p.category === "official");
  return <div className="space-y-5"><PageHead title="About the Society" intro="Publish approved wording for each section. A section with nothing published shows general wording; official facts stay hidden until published." />
    <Table head={["Section", "Status", "Actions"]} rows={[...ABOUT_SECTIONS.map((s) => row(s.slot, s.title, "General wording shown · approval needed")), row("achievements", "Institutional achievements", "Not published"), row("official", "Official information", "Not published · approval needed")]} />
    <section className="card"><h2 className="mb-2 font-bold"><T s="Official information" /></h2>
      <ul className="grid gap-1 sm:grid-cols-2">{OFFICIAL_FIELDS.map(([k, label]) => <li key={k} className="flex flex-wrap justify-between gap-2 border-b border-line py-1"><T s={label} /><span className={official?.meta?.[k] ? "font-semibold" : "text-crimson"}>{official?.meta?.[k] || <T s="Requires approval" />}</span></li>)}</ul></section>
    <section className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold"><T s="History and milestones" /></h2>{edit && <Link className="btn" href="/admin/content/new?type=page&category=Milestone"><T s="Add milestone" /></Link>}</div>
      <Table head={["Milestone", "Year", "Status"]} empty="No milestones yet." rows={pages.filter((p) => p.category === "Milestone").map((p) => [edit ? <Link key="l" className="link" href={`/admin/content/${p.id}`}>{p.title}</Link> : p.title, p.meta?.year || "—", <Badge key="s" value={p.state} />])} /></section>
  </div>;
}
