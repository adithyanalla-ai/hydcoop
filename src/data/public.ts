import "server-only";
import { cache } from "react";
import { rpc } from "./rpc";
import { hasBackend } from "@/lib/config";
import type { Content, BoardMember, LoanScheme } from "./types";

/** Public content only. With no data source the site is empty; demonstration content is never substituted. */
export const publicBundle = cache(async () => (hasBackend
  ? rpc<{ content: Content[]; board: BoardMember[]; schemes: LoanScheme[] }>("public_bundle")
  : { content: [] as Content[], board: [] as BoardMember[], schemes: [] as LoanScheme[] }));

export async function published(type?: Content["type"]) {
  const today = new Date().toISOString().slice(0, 10);
  return (await publicBundle()).content
    .filter((c) => (!type || c.type === type) && c.audience === "public" && (!c.expires || c.expires >= today))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (a.order ?? 0) - (b.order ?? 0) || b.date.localeCompare(a.date));
}
export const publishedById = async (id: string, type: Content["type"]) => (await published(type)).find((c) => c.id === id);
/** Editable page blocks (history, contact and so on) are published content of type "page", keyed by category. */
export const pageBlock = async (slot: string) => (await published("page")).find((c) => c.category === slot);
export const board = async () => (await publicBundle()).board;
export const loc = (c: Content, lang: string) => ({ title: (lang === "te" && c.titleTe) || c.title, body: (lang === "te" && c.bodyTe) || c.body });
