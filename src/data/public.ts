import "server-only";
import { publicContent } from "./store";
import type { Content } from "./types";
import { today } from "./store";

/** The only route by which the public site reads content: published, public and unexpired. */
export function published(type?: Content["type"]): Content[] {
  return publicContent()
    .filter((c) => (!type || c.type === type) && c.state === "Published" && c.audience === "public" && (!c.expires || c.expires >= today()))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (a.order ?? 0) - (b.order ?? 0) || b.date.localeCompare(a.date));
}
export const publishedById = (id: string, type: Content["type"]) => published(type).find((c) => c.id === id);
export const leaders = () => published("leader");
export const officeBearers = () => leaders().filter((c) => c.category === "Office bearer");
export const directors = () => leaders().filter((c) => c.category === "Director");
export const loc = (c: Content, lang: string) => ({ title: (lang === "te" && c.titleTe) || c.title, body: (lang === "te" && c.bodyTe) || c.body });
