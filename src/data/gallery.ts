import "server-only";
import { published, publicExtras, loc } from "./public";
import { GALLERY_APPROVED, SOCIETY_PHOTOS } from "@/lib/society-photos";

export interface Album { id: string; title: string; category: string; date: string | null; description: string; photos: { src: string; alt: string }[] }
/** Published event albums. A date or description appears only when an editor entered one. */
export async function albums(lang: string): Promise<Album[]> {
  const [events, extras] = await Promise.all([published("activity"), publicExtras()]);
  const list: Album[] = events.map((e) => ({ id: e.id, title: loc(e, lang).title, category: e.category, date: e.meta?.eventDate || null, description: loc(e, lang).body,
    photos: [...(e.imageId ? [{ src: `/api/files/${e.imageId}`, alt: e.title }] : []), ...extras.photos.filter((p) => p.contentId === e.id).map((p) => ({ src: `/api/files/${p.fileId}`, alt: p.alt }))] }));
  if (GALLERY_APPROVED) list.push({ id: "society", title: "Society photographs", category: "Other Events", date: null, description: "", photos: SOCIETY_PHOTOS.map((p) => ({ src: p.src, alt: p.alt })) });
  return list.filter((a) => a.photos.length);
}
