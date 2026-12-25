/** Reporting periods. Dates are calendar dates in Asia/Kolkata; the financial year runs 1 April to 31 March. */
export const PRESETS = [["today", "Today"], ["yesterday", "Yesterday"], ["week", "This week"], ["month", "This month"], ["last-month", "Last month"], ["30d", "Last 30 days"], ["90d", "Last 90 days"],
  ["fy", "This financial year"], ["last-fy", "Previous financial year"], ["all", "All time"], ["custom", "Custom range"]] as const;
export type Range = (typeof PRESETS)[number][0];
export interface Period { range: Range; from: string; to: string }

export const todayIST = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const valid = (v?: string): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && iso(new Date(v)) === v;

export function period(q: { range?: string; from?: string; to?: string }, today = todayIST()): Period {
  const [y, m, d] = today.split("-").map(Number);
  const at = (yy: number, mm: number, dd: number) => iso(new Date(Date.UTC(yy, mm - 1, dd)));
  const fy = m >= 4 ? y : y - 1;
  const spans: Record<string, [string, string]> = {
    today: [today, today], yesterday: [at(y, m, d - 1), at(y, m, d - 1)], week: [at(y, m, d - ((new Date(today).getUTCDay() + 6) % 7)), today], month: [at(y, m, 1), today],
    "last-month": [at(y, m - 1, 1), at(y, m, 0)], "30d": [at(y, m, d - 29), today], "90d": [at(y, m, d - 89), today], fy: [at(fy, 4, 1), today], "last-fy": [at(fy - 1, 4, 1), at(fy, 3, 31)], all: ["1900-01-01", today],
  };
  const range = (q.range ?? (q.from || q.to ? "custom" : "fy")) as Range;
  if (range === "custom") {
    const to = valid(q.to) && q.to <= today ? q.to : today, from = valid(q.from) ? q.from : spans.fy[0];
    return { range, from: from <= to ? from : to, to };
  }
  const [from, to] = spans[range] ?? spans.fy;
  return { range: spans[range] ? range : "fy", from, to };
}
export const periodQuery = (p: Period) => (p.range === "custom" ? `range=custom&from=${p.from}&to=${p.to}` : `range=${p.range}`);
