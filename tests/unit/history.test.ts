import { describe, expect, it } from "vitest";
import { filterHistory, fyOf, paginate } from "@/lib/history";
import type { HistoryRow } from "@/data/types";

const row = (date: string, account: string, source = "Savings"): HistoryRow => ({ date, account, source, detail: "d", amount: 1, ref: null, id: `SAV-${date}`, type: "Credit", opening: 0, closing: 1, status: "Posted" });
const rows = [row("2026-03-31", "Share capital"), row("2026-04-01", "Regular thrift"), row("2026-11-28", "Regular thrift")];

describe("transaction history filters", () => {
  it("uses the April to March financial year", () => {
    expect([fyOf("2026-03-31"), fyOf("2026-04-01")]).toEqual([2025, 2026]);
    expect(filterHistory(rows, { fy: "2025" })).toHaveLength(1);
  });
  it("combines month, account, dates and search", () => {
    expect(filterHistory(rows, { account: "Regular thrift", month: "2026-11" })).toHaveLength(1);
    expect(filterHistory(rows, { from: "2026-04-01", to: "2026-04-30" })).toHaveLength(1);
    expect(filterHistory(rows, { q: "share" })).toHaveLength(1);
  });
  it("keeps the page number inside the results", () => {
    expect(paginate(Array(60).fill(0), "9")).toMatchObject({ at: 3, pages: 3 });
    expect(paginate(Array(60).fill(0), "nonsense").at).toBe(1);
  });
});
