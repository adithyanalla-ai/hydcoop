import { cache } from "react";
import { rpc } from "./rpc";
import { createClient } from "@supabase/supabase-js";
import { hasBackend, LAUNCH_MODE } from "@/lib/config";
import { readFileBytes } from "@/lib/files";
import { SOCIETY_PHOTOS } from "@/lib/society-photos";

export type HomeMode = "photos" | "video" | "poster";
export interface HomePhoto { src?: string; id: string; fileId: string; alt: string; width: number; height: number; x: number; y: number; order?: number; shown?: boolean; sensitive?: boolean; approved?: boolean; sha?: string | null }
export interface HomeMedia { seconds?: number; mode: HomeMode; mp4: string; webm: string; poster: string; photos: HomePhoto[] }
const NONE: HomeMedia = { mode: "poster", mp4: "", webm: "", poster: "", photos: [] };
/** In Public Launch Mode the site has no database. Published homepage photographs can still be read from a named project:
    only the public `home_media` function and the files it lists are ever requested, with the publishable key. */
const source = () => {
  const url = process.env.PUBLIC_MEDIA_SUPABASE_URL, key = process.env.PUBLIC_MEDIA_SUPABASE_KEY;
  return LAUNCH_MODE && url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
};
/** Published media wins. If none is published, or it cannot be read, the cleared photographs that ship with the site are shown. */
export const homeMedia = cache(async (): Promise<HomeMedia> => {
  const m = await published();
  const video = m.mode === "video" && (m.mp4 || m.webm), still = m.mode === "poster" && m.poster;
  return video || still || (m.mode === "photos" && m.photos.length) ? m : { seconds: 5, mode: "photos", mp4: "", webm: "", poster: "", photos: SOCIETY_PHOTOS };
});
const published = async (): Promise<HomeMedia> => {
  if (hasBackend) return rpc<HomeMedia>("home_media").catch(() => NONE);
  const media = source();
  if (!media) return NONE;
  const { data, error } = await media.rpc("home_media");
  if (error) console.error("public media source", error.code);
  return (data as HomeMedia | null) ?? NONE;
};
export async function homePhotoBytes(fileId: string): Promise<{ bytes: Uint8Array; mime: string } | null> {
  if (hasBackend) return readFileBytes(fileId);
  const media = source();
  if (!media) return null;
  const { data: f } = await media.from("files").select("bucket, path, mime").eq("id", fileId).maybeSingle();
  if (!f || f.bucket !== "public-content") return null;
  const { data } = await media.storage.from(f.bucket).download(f.path);
  return data ? { bytes: new Uint8Array(await data.arrayBuffer()), mime: f.mime } : null;
}
export const homeMediaAdmin = () => rpc<HomeMedia>("home_media_admin");
