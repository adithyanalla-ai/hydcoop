import { describe, expect, it } from "vitest";
import { headingColumns, readTable, toCsvText, visualRows } from "@/lib/ocr/table";
import { toLines } from "@/lib/posting";

const line = (text: string, confidence = 95, box?: [number, number, number, number]) => ({ text, confidence, page: 1, box });
const head = line("Sl Employee Code Name Share Capital Regular Thrift Voluntary Thrift Total");

describe("reading a transaction table from a scan", () => {
  it("takes the column order from the heading", () => {
    expect(headingColumns("Membership No Thrift Voluntary Thrift MBF Principal Interest")).toEqual(["thrift", "voluntary", "mbf", "loan_principal", "loan_interest"]);
  });
  it("reads rows and keeps them valid for posting", () => {
    const rows = readTable([head, line("1 EMP-D5200 Ravi Teja 500 1,500 - 2,000"), line("Grand Total 500 1500 0 2000")]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "EMP-D5200", idKind: "employee", amounts: { share: "500", thrift: "1500" }, total: "2000", warning: null });
    const table = toCsvText(rows).split("\n").map((r) => r.split(","));
    expect(toLines(table)).toMatchObject({ errors: [], lines: [{ component: "share", amount: 50000 }, { component: "thrift", amount: 150000 }] });
  });
  it("never guesses when a cell is missing", () => {
    const [row] = readTable([head, line("2 EMP-D5201 Sita 500 1500 2000")]);
    expect(row.amounts).toEqual({});
    expect(row.warning).toMatch(/Found 3 amounts for 4 columns/);
  });
  it("warns when a row does not add up or is unclear", () => {
    expect(readTable([head, line("EMP-D5200 Ravi 500 1500 0 2100")])[0].warning).toMatch(/add up/);
    expect(readTable([head, line("EMP-D5200 Ravi 500 1500 0 2000", 40)])[0].warning).toMatch(/confidence/);
  });
  it("joins cells printed on the same line", () => {
    const cells = [line("2000", 90, [0.8, 0.5, 0.1, 0.02]), line("DEMO-0001", 99, [0.1, 0.501, 0.2, 0.02]), line("next", 90, [0.1, 0.6, 0.2, 0.02])];
    expect(visualRows(cells).map((l) => l.text)).toEqual(["DEMO-0001 2000", "next"]);
  });
  it("ignores text before any heading", () => expect(readTable([line("Voucher 12345 500")])).toEqual([]));
});
