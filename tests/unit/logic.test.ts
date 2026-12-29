import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { computeEmi } from "@/lib/emi";
import { formatINR, parsePaise } from "@/lib/money";
import { validateNominationShares, nextLoanStages, nextContentStates, age } from "@/lib/rules";
import { sign, verify } from "@/lib/token";
import { rateLimit, resetRateLimits } from "@/lib/ratelimit";
import { validateUpload, MAX_UPLOAD } from "@/lib/upload";
import { mapRows, suggestMapping, toCsv, csvSafeCell, IMPORT_KINDS, IMPORT_RULES, type ImportKind } from "@/lib/import";
import { passwordProblem, temporaryPassword } from "@/lib/password";
import { ART, HERO } from "@/lib/assets";
import { demoData } from "@/data/demo";
import { demandTotal, demandPending, balance } from "@/data/queries";
import { te } from "@/lib/te";
import { toLines } from "@/lib/posting";
import { hi } from "@/lib/hi";
import { LAUNCH_STRINGS } from "@/lib/launch-strings";
import type { Demand } from "@/data/types";
import { UI_STRINGS } from "@/lib/ui-strings";
import { ADMIN_STRINGS } from "@/lib/admin-strings";
import { DETAIL_STRINGS } from "@/lib/detail-strings";
import { V13_STRINGS } from "@/lib/v13-strings";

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
  it("issues random temporary passwords that pass the password rules", () => {
    const many = Array.from({ length: 200 }, () => temporaryPassword());
    expect(new Set(many).size).toBe(200);
    for (const p of many) { expect(p).toHaveLength(14); expect(passwordProblem(p, "EMP-1")).toBeNull(); }
  });
  it("refuses weak or code-derived passwords", () => {
    expect(passwordProblem("short1A", "004512")).toBeTruthy();
    expect(passwordProblem("alllowercase123", "004512")).toBeTruthy();
    expect(passwordProblem("Password@004512", "004512")).toBeTruthy();
    expect(passwordProblem("Mine004512Code", "004512")).toBeTruthy();
    expect(passwordProblem("Charminar2026x", "004512")).toBeNull();
  });
  it("judges uploads by content", () => {
    expect(validateUpload(new TextEncoder().encode("<svg onload=alert(1)></svg>"), "image")).toHaveProperty("error");
    expect(validateUpload(new TextEncoder().encode("%PDF-1.7 ........."), "image")).toHaveProperty("error");
    expect(validateUpload(new TextEncoder().encode("%PDF-1.7 ........."), "document")).toEqual({ mime: "application/pdf" });
    expect(validateUpload(new Uint8Array(MAX_UPLOAD + 1), "document")).toHaveProperty("error");
  });
  it("neutralises spreadsheet formulas in CSV", () => expect(toCsv([["=1+1", "a,b"]])).toBe(`'=1+1,"a,b"`));
});
describe("import mapping", () => {
  it("suggests columns from headers and reports missing required ones", () => {
    const m = suggestMapping("share", ["membership no", "Share_Balance"]);
    expect(m).toEqual({ societyNo: 0, balance: 1 });
    expect(mapRows("share", {}, [["A1"]]).missing).toEqual(["Society Number", "Share Balance"]);
  });
  it("rejects badly formed values without converting them", () => {
    const { records } = mapRows("share", { societyNo: 0, balance: 1 }, [["a1", "1,234.50"], ["a2", "12.345"]]);
    expect(records[0].errors).toEqual([]);
    expect(records[1].errors.length).toBeGreaterThan(0);
  });
});
describe("demonstration data", () => {
  const d = demoData();
  it("has valid nominations and non-negative balances", () => { for (const m of d.members) { expect(validateNominationShares(m.nominees.map((n) => ({ share: n.share, active: true })), 4)).toBeNull(); for (const a of m.accounts) expect(balance(a)).toBeGreaterThanOrEqual(0); } });
  it("reconciles monthly demands", () => { for (const raw of d.demands) { const x = { adjustments: 0, ...raw } as unknown as Demand; expect(x.recovered + demandPending(x) + x.adjustments).toBe(demandTotal(x)); } });
  it("is labelled fictional", () => expect(d.members.every((m) => m.name.includes("Demo"))).toBe(true));
});
describe("illustrations", () => {
  it("has a file for every manifest entry", () => { for (const src of [HERO.src, ...Object.values(ART)]) expect(existsSync(`public${src}`), src).toBe(true); expect(Object.keys(ART)).toHaveLength(20); });
});
describe("translation coverage", () => {
  it("has Telugu and Hindi for every literal passed to t()", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx"));
    // Mirrors the phrase lists that src/lib/i18n.ts loads.
    const rows = [...LAUNCH_STRINGS, ...UI_STRINGS, ...ADMIN_STRINGS, ...DETAIL_STRINGS, ...V13_STRINGS];
    const launch = { te: new Set(rows.filter((r) => r[1]).map((r) => r[0])), hi: new Set(rows.filter((r) => r[2]).map((r) => r[0])) };
    const missing = new Set<string>();
    for (const f of files) for (const m of readFileSync(`src/${f}`, "utf8").matchAll(/\bt\("((?:[^"\\]|\\.)*)"\)/g)) if (!(te[m[1]] ?? launch.te.has(m[1])) || !(hi[m[1]] ?? launch.hi.has(m[1]))) missing.add(m[1]);
    expect([...missing]).toEqual([]);
  });
});

describe("posting file rows", () => {
  it("reads component columns into paise and checks the row total", () => {
    const { lines, errors } = toLines([["Employee Code", "Share Capital", "Loan Principal", "Loan Reference", "Row Total"], ["E1", "1,000.50", "200", "LN-1", "1200.50"], ["E2", "10", "", "", "11"], ["E3", "1.234", "", "", ""]]);
    expect(lines.slice(0, 2)).toEqual([{ employeeCode: "E1", societyNo: "", loanRef: "", component: "share", amount: 100050 }, { employeeCode: "E1", societyNo: "", loanRef: "LN-1", component: "loan_principal", amount: 20000 }]);
    expect(errors).toHaveLength(2);
  });
  it("refuses a file without identifiers or amounts", () => { expect(toLines([["Name"], ["x"]]).errors).toHaveLength(2); });
});

describe("import templates and reports", () => {
  it("has a rule and a valid example row for every import category", () => {
    for (const [kind, def] of Object.entries(IMPORT_KINDS)) {
      expect(IMPORT_RULES[kind as keyof typeof IMPORT_RULES]).toBeTruthy();
      const columns = def.columns as { sample: string }[];
      const mapping = suggestMapping(kind as ImportKind, (def.columns as { label: string }[]).map((c) => c.label));
      const { missing, records } = mapRows(kind as ImportKind, mapping, [columns.map((c) => c.sample)]);
      expect(missing).toEqual([]);
      expect(records[0].errors, kind).toEqual([]);
    }
  });
  it("neutralises spreadsheet formulas but leaves numbers alone", () => {
    expect(csvSafeCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvSafeCell(-5)).toBe(-5);
  });
});
