import "server-only";
import { cache } from "react";
import { rpc } from "./rpc";
import { hasBackend, isDemo } from "@/lib/config";
import type { Content, BoardMember, LoanScheme } from "./types";

/** Public content only. With no data source the site is empty; demonstration content is never substituted. */
export const publicBundle = cache(async () => {
  if (!hasBackend) return { content: [] as Content[], board: [] as BoardMember[], schemes: [] as LoanScheme[] };
  const [bundle, hindi] = await Promise.all([rpc<{ content: Content[]; board: BoardMember[]; schemes: LoanScheme[] }>("public_bundle"), hindiContent()]);
  return { ...bundle, content: bundle.content.map((c) => ({ ...c, ...hindi[c.id] })) };
});
/** Approved Hindi text by content id. Empty until migration 0019 is applied. */
export const hindiContent = async () => rpc<Record<string, { titleHi: string; bodyHi: string }>>("content_hindi").catch(() => ({} as Record<string, { titleHi: string; bodyHi: string }>));

/** Switched on and started. Expiry is applied by `published`. */
export const isLive = (n: Content, today: string) => !!n.priority && n.meta?.disabled !== "true" && (n.meta?.start || n.date) <= today;
/** Priority notices that have started and not expired, in the administrator's display order. */
export async function announcements(members = false) {
  const today = new Date().toISOString().slice(0, 10);
  return (await published("notice", members)).filter((n) => isLive(n, today) && (members ? n.meta?.show !== "public" : n.meta?.show !== "members"))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || b.date.localeCompare(a.date)).slice(0, 8);
}
/** An optional link typed by an editor is used only if it is a path on this site or an https address. */
export const announcementHref = (c: Content) => (/^(\/(?![\/\\])|https:\/\/)/.test(c.meta?.link ?? "") ? c.meta!.link : `/notices/${c.id}`);

/** `members` adds members-only items. Row level security returns those to signed-in members only. */
export async function published(type?: Content["type"], members = false) {
  const today = new Date().toISOString().slice(0, 10);
  return (await publicBundle()).content
    .filter((c) => (!type || c.type === type) && c.meta?.disabled !== "true" && (c.meta?.start ?? "") <= today && (c.audience === "public" || members) && (!c.expires || c.expires >= today))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (a.order ?? 0) - (b.order ?? 0) || b.date.localeCompare(a.date));
}
export const publishedById = async (id: string, type: Content["type"], members = false) => (await published(type, members)).find((c) => c.id === id);
/** Editable page blocks (history, contact and so on) are published content of type "page", keyed by category. */
export const pageBlock = async (slot: string) => (await published("page")).find((c) => c.category === slot);
export type BoardDetails = Record<string, { tier: number; unit: string | null; former: boolean }>;
/** Hierarchy tier, unit and current or former committee. Empty until migration 0036 is applied. */
export const boardDetails = cache(async (): Promise<BoardDetails> => (hasBackend ? rpc<BoardDetails>("board_details").catch(() => ({})) : {}));
const everyProfile = async () => { const [b, d] = await Promise.all([publicBundle(), boardDetails()]); return b.board.map((m): BoardMember => ({ ...m, ...(d[m.id] ?? { tier: m.featured ? 1 : 3 }) })); };
export const board = async () => (await everyProfile()).filter((m) => !m.former);
export const formerMembers = async () => (await everyProfile()).filter((m) => m.former).sort((a, b) => (b.tenureStart ?? "").localeCompare(a.tenureStart ?? "") || a.order - b.order);
export const loc = (c: Content, lang: string) => ({ title: (lang === "te" && c.titleTe) || (lang === "hi" && c.titleHi) || c.title, body: (lang === "te" && c.bodyTe) || (lang === "hi" && c.bodyHi) || c.body });

export interface Committee { id: string; name: string; startsOn: string; endsOn: string | null; photoId: string | null; state: string; author: string | null; members: { name: string; designation: string }[] }
export interface Extras { applicationsOpen: boolean; fictional: boolean; committees: Committee[]; photos: { contentId: string; fileId: string; alt: string }[] }
const NO_EXTRAS: Extras = { applicationsOpen: false, fictional: false, committees: [], photos: [] };
/** Committees, event photographs and whether applications are open. Empty until migration 0013 is applied. */
export const publicExtras = cache(async (): Promise<Extras> => (hasBackend ? rpc<Extras>("public_extras").catch(() => NO_EXTRAS) : NO_EXTRAS));

/** Whether to say on screen and on documents that the records are fictional. Independent of where the data comes from. */
export const showsFictional = async () => hasBackend && (isDemo || process.env.VERCEL_ENV === "preview" || (await publicExtras()).fictional);
