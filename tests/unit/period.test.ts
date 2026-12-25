import { describe, expect, it } from "vitest";
import { period, todayIST } from "@/lib/period";

describe("reporting periods", () => {
  it("uses the Indian financial year and the date in Kolkata", () => {
    expect(period({}, "2026-12-25")).toEqual({ range: "fy", from: "2026-04-01", to: "2026-12-25" });
    expect(period({ range: "last-fy" }, "2027-02-10")).toMatchObject({ from: "2025-04-01", to: "2026-03-31" });
    expect(period({ range: "last-month" }, "2027-01-05")).toMatchObject({ from: "2026-12-01", to: "2026-12-31" });
    expect(period({ range: "week" }, "2026-12-27")).toMatchObject({ from: "2026-12-21", to: "2026-12-27" });
    expect(todayIST(new Date("2026-03-31T19:00:00Z"))).toBe("2026-04-01");
  });
  it("starts all time before the oldest admission", () => {
    expect(period({ range: "all" }, "2026-12-25").from).toBe("1900-01-01");
  });
  it("repairs impossible custom dates", () => {
    expect(period({ range: "custom", from: "2027-05-01", to: "2030-01-01" }, "2026-12-25")).toMatchObject({ from: "2026-12-25", to: "2026-12-25" });
    expect(period({ range: "nonsense" }, "2026-12-25").range).toBe("fy");
  });
});
