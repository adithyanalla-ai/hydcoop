import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { computeEmi } from "@/lib/emi";
import { formatINR, parsePaise } from "@/lib/money";
import { validateNominationShares, nextLoanStages, nextContentStates, checkerAllowed, age } from "@/lib/rules";
import { can, ROLES } from "@/lib/permissions";
import { sign, verify } from "@/lib/token";
import { rateLimit, resetRateLimits } from "@/lib/ratelimit";
import { validateUpload, MAX_UPLOAD } from "@/lib/upload";
import { stageImport, toCsv } from "@/lib/import";
import { canReadFile } from "@/lib/access";
import { createChallenge, checkChallenge, demoCode } from "@/lib/otp";
import { demoStore } from "@/data/demo";
import { demandTotal, demandPending, balance } from "@/data/queries";
import { te } from "@/lib/te";

describe("EMI", () => {
  it("matches the standard reducing-balance figure", () => expect(computeEmi(100_000_00, 1200, 12).emi).toBe(8885_00));
  it("repays exactly the principal", () => {
    for (const [p, r, n] of [[600000_00, 1000, 84], [1234_56, 975, 7], [50000_00, 0, 24], [1000000_00, 4000, 360]]) {
      const x = computeEmi(p, r, n);
      expect(x.schedule.reduce((a, s) => a + s.principal, 0)).toBe(p);
      expect(x.schedule.at(-1)!.balance).toBe(0);
      expect(x.totalRepayment).toBe(p + x.totalInterest);
    }
  });
  it("rejects invalid input", () => { expect(() => computeEmi(0, 1000, 12)).toThrow(); expect(() => computeEmi(100, 1000, 0)).toThrow(); expect(() => computeEmi(10.5, 1000, 12)).toThrow(); });
});
describe("money", () => {
  it("parses without floating point", () => { expect(parsePaise("1,234.5")).toBe(123450); expect(parsePaise("0.29")).toBe(29); expect(parsePaise("1.234")).toBeNull(); expect(parsePaise("abc")).toBeNull(); });
  it("uses Indian grouping", () => expect(formatINR(12345678_90)).toBe("₹1,23,45,678.90"));
});
describe("rules", () => {
  const n = (share: number) => ({ share, active: true });
  it("requires shares to total 100", () => { expect(validateNominationShares([n(60), n(40)], 4)).toBeNull(); expect(validateNominationShares([n(60)], 4)).toMatch("100%"); expect(validateNominationShares([n(100), n(0)], 4)).toBeTruthy(); expect(validateNominationShares([n(50), n(50)], 1)).toMatch("No more than"); });
  it("blocks skipped stages", () => { expect(nextLoanStages("Submitted")).not.toContain("Approved"); expect(nextContentStates("Draft")).not.toContain("Published"); });
  it("separates maker and checker", () => { expect(checkerAllowed("a", "a")).toBe(false); expect(checkerAllowed("b", "a", undefined)).toBe(true); });
  it("computes age on the birthday boundary", () => { expect(age("2000-12-23", new Date("2026-12-22"))).toBe(25); expect(age("2000-12-22", new Date("2026-12-22"))).toBe(26); });
});
describe("security primitives", () => {
  beforeEach(resetRateLimits);
  const secret = "x".repeat(40);
  it("rejects tampered and expired tokens", () => {
    const t = sign({ uid: "m1" }, secret, 60);
    expect(verify<{ uid: string }>(t, secret)?.uid).toBe("m1");
    expect(verify(Buffer.from('{"uid":"m2","exp":9999999999}').toString("base64url") + "." + t.split(".")[1], secret)).toBeNull();
    expect(verify(t, "y".repeat(40))).toBeNull();
    expect(verify(t, secret, Date.now() + 61_000)).toBeNull();
  });
  it("limits attempts per window", () => { for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 1000, 0)).toBe(true); expect(rateLimit("k", 3, 1000, 1)).toBe(false); expect(rateLimit("k", 3, 1000, 1001)).toBe(true); });
  it("limits codes issued and guesses made", () => {
    const id = createChallenge("m1", "login")!;
    for (let i = 0; i < 5; i++) checkChallenge(id, "bad", "login");
    expect(checkChallenge(id, demoCode(id) ?? "", "login")).toBeNull();
    for (let i = 0; i < 4; i++) createChallenge("m1", "login");
    expect(createChallenge("m1", "login")).toBeNull();
  });
  it("makes a code single use and purpose bound", () => {
    const id = createChallenge("m2", "login")!, code = demoCode(id)!;
    expect(checkChallenge(id, code, "staff")).toBeNull();
    expect(checkChallenge(id, code, "login")).toBe("m2");
    expect(checkChallenge(id, code, "login")).toBeNull();
  });
  it("judges uploads by content", () => {
    expect(validateUpload(new TextEncoder().encode("<svg onload=alert(1)></svg>"), "image")).toHaveProperty("error");
    expect(validateUpload(new TextEncoder().encode("%PDF-1.7 ........."), "image")).toHaveProperty("error");
    expect(validateUpload(new TextEncoder().encode("%PDF-1.7 ........."), "document")).toEqual({ mime: "application/pdf" });
    expect(validateUpload(new Uint8Array(MAX_UPLOAD + 1), "document")).toHaveProperty("error");
  });
  it("isolates private files between members", () => {
    const f = { public: false, ownerMemberId: "m1", uploadedBy: "m1" };
    expect(canReadFile(f, { uid: "m1", role: "member" })).toBe(true);
    expect(canReadFile(f, { uid: "m2", role: "member" })).toBe(false);
    expect(canReadFile(f, null)).toBe(false);
    for (const role of ["committee", "content", "sysadmin"] as const) expect(canReadFile(f, { uid: "u", role })).toBe(false);
  });
  it("gives no role both sides of content or import approval except where checked per person", () => {
    for (const r of ROLES) { expect(can(r, "content.edit") && can(r, "content.publish")).toBe(false); expect(can(r, "import.stage") && can(r, "import.approve")).toBe(false); }
  });
  it("neutralises spreadsheet formulas in CSV", () => expect(toCsv([["=1+1", "a,b"]])).toBe(`'=1+1,"a,b"`));
});
describe("import", () => {
  const known = [{ societyNo: "A1", name: "One", shareBalance: 100_00, thriftBalance: 0, loanPrincipal: 0 }];
  it("flags duplicates, unknown members and mismatches without changing balances", () => {
    const { rows } = stageImport([["Society No", "Member Name", "Share Balance"], ["A1", "One", "99"], ["A1", "One", "100"], ["Z9", "No", "x"]], known);
    expect(rows[0].mismatches).toContain("shareBalance"); expect(rows[1].duplicate).toBe(true);
    expect(rows[2].errors).toEqual(expect.arrayContaining(["No matching member account", "Invalid amount for shareBalance"]));
    expect(known[0].shareBalance).toBe(100_00);
  });
  it("reports missing columns", () => expect(stageImport([["x"], ["1"]], known).missing).toEqual(["societyNo", "name"]));
});
describe("demonstration data", () => {
  const d = demoStore();
  it("has valid nominations and non-negative balances", () => { for (const m of d.members) { expect(validateNominationShares(m.nominees, 4)).toBeNull(); for (const a of m.accounts) expect(balance(a)).toBeGreaterThanOrEqual(0); } });
  it("reconciles monthly demands", () => { for (const x of d.demands) expect(x.recovered + demandPending(x) + x.adjustments).toBe(demandTotal(x)); });
  it("is labelled fictional and names no officials", () => { expect(d.members.every((m) => m.name.includes("Demo"))).toBe(true); expect(d.content.filter((c) => c.type === "leader").every((c) => c.title.includes("supplied"))).toBe(true); expect(d.content.some((c) => c.type === "statistic")).toBe(false); });
});
describe("Telugu coverage", () => {
  it("translates every literal passed to t()", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx"));
    const missing = new Set<string>();
    for (const f of files) for (const m of readFileSync(`src/${f}`, "utf8").matchAll(/\bt\("((?:[^"\\]|\\.)*)"\)/g)) if (!te[m[1]]) missing.add(m[1]);
    expect([...missing]).toEqual([]);
  });
});
