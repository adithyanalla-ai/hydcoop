import "server-only";
import { cache } from "react";
import { rpc } from "./rpc";
import { hasBackend, isDemo } from "@/lib/config";
import type { Content, BoardMember, LoanScheme } from "./types";

/** Public content only. With no data source the site is empty; demonstration content is never substituted. */
export const publicBundle = cache(async () => (hasBackend
  ? rpc<{ content: Content[]; board: BoardMember[]; schemes: LoanScheme[] }>("public_bundle")
  : { content: [] as Content[], board: [] as BoardMember[], schemes: [] as LoanScheme[] }));

/** Priority notices that have started and not expired, in the administrator's display order. */
export async function announcements() {
  const today = new Date().toISOString().slice(0, 10);
  return (await published("notice")).filter((n) => n.priority && n.date <= today)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || b.date.localeCompare(a.date)).slice(0, 8);
}
/** An optional link typed by an editor is used only if it is a path on this site or an https address. */
export const announcementHref = (c: Content) => (/^(\/(?![\/\\])|https:\/\/)/.test(c.meta?.link ?? "") ? c.meta!.link : `/notices/${c.id}`);

/** `members` adds members-only items. Row level security returns those to signed-in members only. */
export async function published(type?: Content["type"], members = false) {
  const today = new Date().toISOString().slice(0, 10);
  return (await publicBundle()).content
    .filter((c) => (!type || c.type === type) && (c.audience === "public" || members) && (!c.expires || c.expires >= today))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (a.order ?? 0) - (b.order ?? 0) || b.date.localeCompare(a.date));
}
export const publishedById = async (id: string, type: Content["type"], members = false) => (await published(type, members)).find((c) => c.id === id);
/** Editable page blocks (history, contact and so on) are published content of type "page", keyed by category. */
export const pageBlock = async (slot: string) => (await published("page")).find((c) => c.category === slot);
export const board = async () => (await publicBundle()).board;
export const loc = (c: Content, lang: string) => ({ title: (lang === "te" && c.titleTe) || c.title, body: (lang === "te" && c.bodyTe) || c.body });

export interface Committee { id: string; name: string; startsOn: string; endsOn: string | null; photoId: string | null; state: string; author: string | null; members: { name: string; designation: string }[] }
export interface Extras { applicationsOpen: boolean; fictional: boolean; committees: Committee[]; photos: { contentId: string; fileId: string; alt: string }[] }
const NO_EXTRAS: Extras = { applicationsOpen: false, fictional: false, committees: [], photos: [] };
/** Committees, event photographs and whether applications are open. Empty until migration 0013 is applied. */
export const publicExtras = cache(async (): Promise<Extras> => (hasBackend ? rpc<Extras>("public_extras").catch(() => NO_EXTRAS) : NO_EXTRAS));

/** Whether to say on screen and on documents that the records are fictional. Independent of where the data comes from. */
export const showsFictional = async () => isDemo || process.env.VERCEL_ENV === "preview" || (await publicExtras()).fictional;
