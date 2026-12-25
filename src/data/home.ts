import { cache } from "react";
import { rpc } from "./rpc";
import { hasBackend } from "@/lib/config";

export type HomeMode = "photos" | "video" | "poster";
export interface HomePhoto { id: string; fileId: string; alt: string; width: number; height: number; x: number; y: number; order?: number; shown?: boolean; sensitive?: boolean; approved?: boolean; sha?: string | null }
export interface HomeMedia { seconds?: number; mode: HomeMode; mp4: string; webm: string; poster: string; photos: HomePhoto[] }
const NONE: HomeMedia = { mode: "poster", mp4: "", webm: "", poster: "", photos: [] };
/** Until the database has this function (or if it cannot be reached) the homepage shows the still poster. */
export const homeMedia = cache(async (): Promise<HomeMedia> => (hasBackend ? rpc<HomeMedia>("home_media").catch(() => NONE) : NONE));
export const homeMediaAdmin = () => rpc<HomeMedia>("home_media_admin");
