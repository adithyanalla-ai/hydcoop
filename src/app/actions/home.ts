"use server";
import sharp from "sharp";
import { run, s } from "./run";
import { rpc, UserError } from "@/data/rpc";
import { saveUpload } from "@/lib/files";
import { validateUpload } from "@/lib/upload";
import type { FormState } from "@/components/client";

/** Keeps the original untouched and makes a smaller WebP copy for the website. Nothing is shown until an officer ticks it. */
export async function addHomePhoto(f: FormData): Promise<{ ok?: string; error?: string }> {
  return run(async () => {
    const file = f.get("file");
    if (!(file instanceof File) || !file.size || file.size > 4 * 1024 * 1024) throw new UserError("Choose a JPG or PNG under 4 MB.");
    const bytes = new Uint8Array(await file.arrayBuffer()), checked = validateUpload(bytes, "image");
    if ("error" in checked) throw new UserError(checked.error);
    // Resize only: rotation follows the camera tag, colour is converted to sRGB, and nothing is retouched or enlarged.
    const { data, info } = await sharp(bytes, { limitInputPixels: 40_000_000 }).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 }).toBuffer({ resolveWithObject: true }).catch(() => { throw new UserError("The photograph could not be read."); });
    const original = await saveUpload(file, "public-content", "image", null);
    const copy = await saveUpload(new File([new Uint8Array(data)], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" }), "public-content", "image", null);
    await rpc("home_media_add", { p_file: copy, p_original: original, p_alt: s(f, "alt", 150), p_width: info.width, p_height: info.height, p_sensitive: f.get("sensitive") === "on" });
    return "Added to the library.";
  });
}
const percent = (v: FormDataEntryValue | null) => Math.min(100, Math.max(0, Math.round(Number(v) || 0)));
export async function updateHomePhoto(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    await rpc("home_media_update", { p_id: s(f, "id", 36), p_alt: s(f, "alt", 150), p_order: Math.round(Number(f.get("order")) || 0), p_x: percent(f.get("x")), p_y: percent(f.get("y")),
      p_sensitive: f.get("sensitive") === "on", p_shown: f.get("shown") === "on", p_approve: f.get("approve") === "on" });
  });
}
export async function saveHomeMode(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => { await rpc("home_media_config", { p_mode: s(f, "mode", 10), p_mp4: s(f, "mp4", 500), p_webm: s(f, "webm", 500), p_poster: s(f, "poster", 500) }); });
}
