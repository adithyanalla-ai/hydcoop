import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { db } from "@/data/store";
import { Badge, PageHead } from "@/components/ui";
import { ContentEditor } from "@/components/ContentEditor";
import { PhotoEditor } from "@/components/PhotoEditor";
import { PhotoSlot } from "@/components/public";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("content.edit");
  const id = (await params).id;
  const c = db().content.find((x) => x.id === id);
  if (!c) notFound();
  return <div className="space-y-4"><PageHead title={c.title} intro="Saving returns the item to Draft."><Badge value={c.state} /></PageHead><ContentEditor c={c} />
    {(c.type === "leader" || c.type === "activity") && <section className="card"><h2 className="mb-3 font-bold">{c.type === "leader" ? "Profile photograph" : "Cover photograph"}</h2><div className="mb-3 max-w-40 overflow-hidden rounded-xl"><PhotoSlot id={c.imageId} alt={c.title} /></div><PhotoEditor contentId={c.id} landscape={c.type === "activity"} /></section>}</div>;
}
