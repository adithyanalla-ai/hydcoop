import { T } from "@/components/T";
import { ActionForm, Submit } from "@/components/client";
import { Field } from "@/components/ui";
import { addEventPhoto, removeEventPhoto, updateEventPhoto } from "@/app/actions/registry";
import { ContentPreview } from "@/components/ContentPreview";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, PageHead } from "@/components/ui";
import { ContentEditor } from "@/components/ContentEditor";
import { PhotoEditor } from "@/components/PhotoEditor";
import { PhotoSlot } from "@/components/public";
import { contentImage } from "@/app/actions/admin";
import type { Content } from "@/data/types";
import { hindiContent } from "@/data/public";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("content.edit");
  const id = (await params).id;
  const found = (await rpc<{ content: Content[] }>("admin_content")).content.find((x) => x.id === id);
  if (!found) notFound();
  const c = { ...found, ...(await hindiContent())[found.id] };
  const photos = c.type === "activity" ? await rpc<{ fileId: string; alt: string }[]>("event_photos", { p_content: c.id }) : [];
  return <div className="space-y-4"><PageHead title={c.title} intro="Saving returns the item to Draft."><Badge value={c.state} /></PageHead><ContentEditor c={c} />
    <ContentPreview c={c} />
    {c.type === "activity" && <section className="card"><h2 className="mb-3 font-bold"><T s="Event photograph" /></h2><div className="mb-3 max-w-60 overflow-hidden rounded-xl"><PhotoSlot id={c.imageId ?? undefined} alt={c.title} className="aspect-[3/2]" /></div><PhotoEditor action={contentImage} fields={{ id: c.id }} landscape /></section>}
    {c.type === "activity" && <section className="card space-y-3"><h2 className="font-bold"><T s="Event gallery (" />{photos.length} of 30)</h2><p className="text-sm text-muted"><T s="Adding or removing a photograph returns the event to Draft." /></p>
      <ul className="grid gap-3 sm:grid-cols-3">{photos.map((p) => <li key={p.fileId} className="space-y-2"><PhotoSlot id={p.fileId} alt={p.alt} className="aspect-[3/2]" />
        <ActionForm action={updateEventPhoto} className="space-y-2"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="file" value={p.fileId} /><Field label="Caption" name="alt" defaultValue={p.alt} required />
          <div className="flex flex-wrap gap-2"><Submit className="btn-2" name="move" value="0"><T s="Save caption" /></Submit><Submit className="btn-2" name="move" value="-1"><T s="Move earlier" /></Submit><Submit className="btn-2" name="move" value="1"><T s="Move later" /></Submit></div></ActionForm>
        <ActionForm action={removeEventPhoto}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="file" value={p.fileId} /><Submit className="btn-2"><T s="Remove" /></Submit></ActionForm></li>)}</ul>
      <ActionForm action={addEventPhoto} className="grid items-end gap-3 md:grid-cols-3"><input type="hidden" name="id" value={c.id} /><Field label="Photograph (under 4 MB)" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required /><Field label="Description of the photograph" name="alt" required /><Submit><T s="Add photograph" /></Submit></ActionForm></section>}</div>;
}
