import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Area, Badge, Field, PageHead, Select } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { Workflow, allowedNext } from "@/components/admin";
import { T } from "@/components/T";
import { moveContent, saveAnnouncement, toggleAnnouncement } from "@/app/actions/admin";
import { nextContentStates, fmtDate } from "@/lib/rules";
import { hindiContent } from "@/data/public";
import { ContentPreview } from "@/components/ContentPreview";
import type { Content } from "@/data/types";

const AUDIENCE: [string, string][] = [["both", "Public website and members"], ["public", "Public website only"], ["members", "Members only"]];

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const me = await requireAdmin("content.edit", "content.publish");
  const hindi = await hindiContent();
  const items = (await rpc<{ content: Content[] }>("admin_content")).content.filter((c) => c.type === "notice" && c.priority)
    .map((c) => ({ ...c, ...hindi[c.id] })).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || b.date.localeCompare(a.date));
  const id = (await searchParams).id;
  const current = items.find((c) => c.id === id);
  const form = current ?? (id === "new" ? undefined : null);
  const today = new Date().toISOString().slice(0, 10);
  const show = (c: Content) => c.meta?.show || (c.audience === "members" ? "members" : "both");
  return <div className="space-y-4"><PageHead title="Official announcements" intro="The scrolling bar shows announcements that are published, switched on and within their dates. A second officer approves each one.">
    {me.perms.includes("content.edit") && <Link className="btn" href="?id=new#edit"><T s="New announcement" /></Link>}</PageHead>
    <ul className="space-y-3">{items.map((c) => {
      const off = c.meta?.disabled === "true", expired = !!c.expires && c.expires < today, waiting = (c.meta?.start || c.date) > today;
      return <li key={c.id} className="card space-y-2" data-testid="announcement">
        <div className="flex flex-wrap items-center gap-2"><Badge value={c.state} />{off ? <Badge value="Inactive" label="Switched off" /> : expired ? <Badge value="Closed" label="Expired" /> : waiting ? <Badge value="Pending" label="Not yet started" /> : c.state === "Published" ? <Badge value="Active" label="Showing now" /> : null}<span className="text-sm text-muted"><T s={AUDIENCE.find(([v]) => v === show(c))![1]} /> · <T s="order" /> {c.order ?? 0}</span></div>
        <h2 className="font-bold">{c.title}</h2><p className="text-sm text-muted">{fmtDate(c.meta?.start || c.date)}{c.expires ? ` – ${fmtDate(c.expires)}` : ""}</p>
        <div className="flex flex-wrap items-center gap-2">{me.perms.includes("content.edit") && <Link className="btn-2" href={`?id=${c.id}#edit`}><T s="Edit and preview" /></Link>}
          <Workflow id={c.id} next={allowedNext(nextContentStates(c.state), me.perms).filter((n) => !(n === "Approved" && c.author === me.uid))} action={moveContent} />
          {me.perms.includes("content.publish") && <ActionForm action={toggleAnnouncement} className="contents"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="on" value={off ? "1" : "0"} /><Submit className="btn-2"><T s={off ? "Switch on" : "Switch off"} /></Submit></ActionForm>}</div></li>;
    })}</ul>
    {!items.length && <p className="card text-muted"><T s="No announcements yet." /></p>}
    {current && <ContentPreview c={current} />}
    {form !== null && me.perms.includes("content.edit") && <section id="edit" className="card scroll-mt-20"><h2 className="mb-3 text-lg font-bold"><T s={current ? "Edit announcement" : "New announcement"} /></h2>
      <ActionForm action={saveAnnouncement} key={current?.id ?? "new"}><input type="hidden" name="id" value={current?.id ?? ""} />{current?.meta?.disabled === "true" && <input type="hidden" name="disabled" value="true" />}
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Title (English)" name="title" defaultValue={current?.title} required /><Area label="Description (English)" name="body" defaultValue={current?.body} />
          <Field label="Title (Telugu)" name="titleTe" defaultValue={current?.titleTe ?? ""} lang="te" /><Area label="Description (Telugu)" name="bodyTe" defaultValue={current?.bodyTe ?? ""} lang="te" />
          <Field label="Title (Hindi)" name="titleHi" defaultValue={current?.titleHi ?? ""} lang="hi" /><Area label="Description (Hindi)" name="bodyHi" defaultValue={current?.bodyHi ?? ""} lang="hi" />
          <Field label="Publication date" name="date" type="date" defaultValue={current?.date ?? today} required /><Field label="Start date" name="start" type="date" defaultValue={current?.meta?.start ?? ""} />
          <Field label="Expiry date" name="expires" type="date" defaultValue={current?.expires ?? ""} /><Field label="Display order (lower shows first)" name="order" type="number" defaultValue={current?.order ?? 0} />
          <Select label="Audience" name="show" defaultValue={current ? show(current) : "both"} options={AUDIENCE} />
          <Field label="Link to a notice or document (optional)" name="link" defaultValue={current?.meta?.link ?? ""} hint="A path on this site, such as /downloads, or an https address." />
          <Field label="Attach a document (optional, PDF or image)" name="attachment" type="file" accept="application/pdf,image/*" />
        </div>
        <Submit><T s="Save draft" /></Submit></ActionForm></section>}
  </div>;
}
