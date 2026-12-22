import type { HistoryRow } from "@/data/types";

export interface HistoryQuery { from?: string; to?: string; q?: string; account?: string; source?: string; fy?: string; month?: string; page?: string }
export const PAGE_SIZE = 25;
const day = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
export const range = (from?: string, to?: string) => ({ p_from: day(from), p_to: day(to) });
/** Indian financial year, April to March, named by its first year. */
export const fyOf = (date: string) => Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) < 4 ? 1 : 0);
export const fyLabel = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, "0")}`;

export function filterHistory(rows: HistoryRow[], f: HistoryQuery) {
  const text = f.q?.trim().toLowerCase();
  return rows.filter((r) =>
    (!day(f.from) || r.date >= f.from!) && (!day(f.to) || r.date <= f.to!) &&
    (!f.month || r.date.startsWith(f.month)) && (!f.fy || fyOf(r.date) === Number(f.fy)) &&
    (!f.account || r.account === f.account) && (!f.source || r.source === f.source) &&
    (!text || [r.id, r.ref, r.detail, r.account, r.source].some((v) => v?.toLowerCase().includes(text))));
}
export function paginate<T>(rows: T[], page?: string) {
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const at = Math.min(pages, Math.max(1, Math.trunc(Number(page)) || 1));
  return { at, pages, slice: rows.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE) };
}
