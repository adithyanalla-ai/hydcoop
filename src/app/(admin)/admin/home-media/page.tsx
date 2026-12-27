import { T } from "@/components/T";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { homeMediaAdmin } from "@/data/home";
import { Badge, Field, PageHead, Select } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { HomePhotoUploader } from "@/components/HomePhotoUploader";
import { HomeVideo, PhotoSequence } from "@/components/HomeStage";
import { HeroMotion } from "@/components/HeroMotion";
import { SOCIETY_PHOTOS } from "@/lib/society-photos";
import { publishAllHomePhotos, saveHomeMode, updateHomePhoto } from "@/app/actions/home";
import Link from "next/link";

export const metadata: Metadata = { title: "Homepage Media" };
export default async function Page() {
  const me = await requireAdmin();
  const canAdd = me.perms.includes("content.edit"), canPublish = me.perms.includes("content.publish");
  if (!canAdd && !canPublish) notFound();
  const m = await homeMediaAdmin();
  const tick = (name: string, label: string, on?: boolean) => <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name={name} defaultChecked={on} className="size-5 accent-blue" />{label}</label>;
  const published = m.photos.filter((p) => p.shown);
  const live = m.mode === "video" && (m.mp4 || m.webm) ? "video" : m.mode === "photos" && published.length ? "photos" : m.mode === "poster" && m.poster ? "static" : "builtin";
  const names = { builtin: `The ${SOCIETY_PHOTOS.length} approved photographs built into the website`, static: "Static fallback", photos: "Animated photographs", video: "Official video" };
  const why = live !== "builtin" ? "" : m.mode === "poster" ? "Static fallback is selected, but no poster address is saved." : m.mode === "video" ? "Video is selected, but no video address is saved."
    : m.photos.length ? "Photographs are selected, but none is published. A Manager must tick “Show on homepage”." : "Photographs are selected, but none has been uploaded. A Content user must upload them.";
  const preview = (key: Exclude<keyof typeof names, "builtin">, body: React.ReactNode, empty: string) => <figure className="space-y-1" data-testid={`preview-${key}`}>
    <div className="relative aspect-video overflow-hidden rounded-xl bg-navy">{body ?? <p className="grid size-full place-items-center p-3 text-center text-sm text-white/80">{empty}</p>}</div>
    <figcaption className="text-sm font-semibold">{names[key]}{key === live ? " · on the homepage now" : ""}</figcaption></figure>;
  return (
    <>
      <PageHead title="Homepage Media" intro="Choose what the public homepage shows. Publish only photographs the Society has approved; people in them can be recognised." />
      <section className="card mb-4 space-y-3">
        <p data-testid="home-status" role="status"><strong><T s="The homepage currently shows:" />{" "}{names[live]}.</strong>{why && <span className="block text-navy">{why}</span>}</p>
        <HeroMotion pause="Pause animation" play="Play animation"><div className="relative grid gap-3 md:grid-cols-3">
          {preview("static", <div className="flex size-full flex-col justify-center p-4 text-white">{m.poster
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={m.poster} alt="" className="absolute inset-0 size-full object-cover" /> : <><span className="text-lg font-bold"><T s="Your Society." /></span><span className="text-lg font-bold"><T s="Always Within Reach." /></span></>}</div>, "")}
          {preview("photos", published.length ? <PhotoSequence seconds={m.seconds} slides={published.map((p) => ({ ...p, src: `/api/home-media/${p.id}` }))} /> : null, "No published photographs.")}
          {preview("video", m.mp4 || m.webm ? <HomeVideo mp4={m.mp4} webm={m.webm} poster={m.poster} /> : null, "No video address saved.")}
        </div></HeroMotion>
      </section>
      <p className="mb-4"><Link className="btn-2" href="/admin/home-media/preview?show=all"><T s="Preview the full homepage hero" /></Link></p>
      {canPublish && <ActionForm action={saveHomeMode} className="card mb-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <Select label="Homepage shows" name="mode" defaultValue={m.mode} options={[["photos", "Animated photographs"], ["video", "Official video"], ["poster", "Static fallback"]]} />
          <Field label="Seconds per photograph" name="seconds" type="number" min={3} max={15} defaultValue={m.seconds ?? 5} />
          <Field label="Poster image address (optional)" name="poster" defaultValue={m.poster} />
          <Field label="Official video, MP4 address" name="mp4" defaultValue={m.mp4} /><Field label="Official video, WebM address" name="webm" defaultValue={m.webm} />
        </div>
        <Submit><T s="Save homepage mode" /></Submit>
      </ActionForm>}
      {canAdd && <div className="mb-4"><HomePhotoUploader /></div>}
      <h2 className="mb-2 text-lg font-bold"><T s="Library (" />{m.photos.length}) · {m.photos.filter((p) => p.shown).length}{" "}<T s="shown" /></h2>
      {canPublish && m.photos.some((p) => !p.shown && !p.sensitive) && <ActionForm action={publishAllHomePhotos} className="card mb-3 flex flex-wrap items-center gap-3">
        {tick("cleared", "These photographs are cleared for public display")}<Submit><T s="Publish all that are not sensitive" /></Submit>
      </ActionForm>}
      <ul className="grid gap-3 lg:grid-cols-2">
        {m.photos.map((p) => <li key={p.id} className="card space-y-2" data-testid="home-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/files/${p.fileId}`} alt={p.alt} width={p.width} height={p.height} loading="lazy" className="aspect-[3/2] w-full rounded-xl bg-cloud object-contain" />
          <p className="flex flex-wrap gap-2"><Badge value={p.shown ? "Shown" : "Hidden"} />{p.sensitive && <Badge value={p.approved ? "Sensitive: approved" : "Sensitive"} />}</p>
          {canPublish && <ActionForm action={updateHomePhoto} className="space-y-2">
            <input type="hidden" name="id" value={p.id} />
            <Field label="Description" name="alt" defaultValue={p.alt} maxLength={150} />
            <div className="grid grid-cols-3 gap-2"><Field label="Order" name="order" type="number" defaultValue={p.order} />
              <Field label="Focus across %" name="x" type="number" min={0} max={100} defaultValue={p.x} /><Field label="Focus down %" name="y" type="number" min={0} max={100} defaultValue={p.y} /></div>
            <div className="flex flex-wrap gap-x-5">{tick("shown", "Show on homepage", p.shown)}{tick("sensitive", "Sensitive", p.sensitive)}{!p.approved && tick("approve", "I approve showing this sensitive photograph")}</div>
            <Submit><T s="Save photograph" /></Submit>
          </ActionForm>}
        </li>)}
      </ul>
    </>
  );
}
