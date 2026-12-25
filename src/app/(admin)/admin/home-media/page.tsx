import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { homeMediaAdmin } from "@/data/home";
import { Badge, Field, PageHead, Select } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { HomePhotoUploader } from "@/components/HomePhotoUploader";
import { saveHomeMode, updateHomePhoto } from "@/app/actions/home";

export const metadata: Metadata = { title: "Homepage Media" };
export default async function Page() {
  const me = await requireAdmin();
  const canAdd = me.perms.includes("content.edit"), canPublish = me.perms.includes("content.publish");
  if (!canAdd && !canPublish) notFound();
  const m = await homeMediaAdmin();
  const tick = (name: string, label: string, on?: boolean) => <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name={name} defaultChecked={on} className="size-5 accent-society" />{label}</label>;
  return (
    <>
      <PageHead title="Homepage Media" intro="Choose what the public homepage shows. Publish only photographs the Society has approved; people in them can be recognised." />
      {canPublish && <ActionForm action={saveHomeMode} className="card mb-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <Select label="Homepage shows" name="mode" defaultValue={m.mode} options={[["photos", "Animated photographs"], ["video", "Official video"], ["poster", "Still poster"]]} />
          <Field label="Poster image address (optional)" name="poster" defaultValue={m.poster} />
          <Field label="Official video, MP4 address" name="mp4" defaultValue={m.mp4} /><Field label="Official video, WebM address" name="webm" defaultValue={m.webm} />
        </div>
        <Submit>Save homepage mode</Submit>
      </ActionForm>}
      {canAdd && <div className="mb-4"><HomePhotoUploader /></div>}
      <h2 className="mb-2 text-lg font-bold">Library ({m.photos.length}) · {m.photos.filter((p) => p.shown).length} shown</h2>
      <ul className="grid gap-3 lg:grid-cols-2">
        {m.photos.map((p) => <li key={p.id} className="card space-y-2" data-testid="home-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/files/${p.fileId}`} alt={p.alt} width={p.width} height={p.height} loading="lazy" className="aspect-[3/2] w-full rounded-xl bg-sage object-contain" />
          <p className="flex flex-wrap gap-2"><Badge value={p.shown ? "Shown" : "Hidden"} />{p.sensitive && <Badge value={p.approved ? "Sensitive: approved" : "Sensitive"} />}</p>
          {canPublish && <ActionForm action={updateHomePhoto} className="space-y-2">
            <input type="hidden" name="id" value={p.id} />
            <Field label="Description" name="alt" defaultValue={p.alt} maxLength={150} />
            <div className="grid grid-cols-3 gap-2"><Field label="Order" name="order" type="number" defaultValue={p.order} />
              <Field label="Focus across %" name="x" type="number" min={0} max={100} defaultValue={p.x} /><Field label="Focus down %" name="y" type="number" min={0} max={100} defaultValue={p.y} /></div>
            <div className="flex flex-wrap gap-x-5">{tick("shown", "Show on homepage", p.shown)}{tick("sensitive", "Sensitive", p.sensitive)}{!p.approved && tick("approve", "I approve showing this sensitive photograph")}</div>
            <Submit>Save photograph</Submit>
          </ActionForm>}
        </li>)}
      </ul>
    </>
  );
}
