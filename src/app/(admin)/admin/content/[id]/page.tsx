import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, PageHead } from "@/components/ui";
import { ContentEditor } from "@/components/ContentEditor";
import { PhotoEditor } from "@/components/PhotoEditor";
import { PhotoSlot } from "@/components/public";
import { contentImage } from "@/app/actions/admin";
import type { Content } from "@/data/types";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("content.edit");
  const id = (await params).id;
  const c = (await rpc<{ content: Content[] }>("admin_content")).content.find((x) => x.id === id);
  if (!c) notFound();
  return <div className="space-y-4"><PageHead title={c.title} intro="Saving returns the item to Draft."><Badge value={c.state} /></PageHead><ContentEditor c={c} />
    {c.type === "activity" && <section className="card"><h2 className="mb-3 font-bold">Event photograph</h2><div className="mb-3 max-w-60 overflow-hidden rounded-xl"><PhotoSlot id={c.imageId ?? undefined} alt={c.title} className="aspect-[3/2]" /></div><PhotoEditor action={contentImage} fields={{ id: c.id }} landscape /></section>}</div>;
}
