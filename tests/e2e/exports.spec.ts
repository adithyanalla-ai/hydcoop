import { test, expect, type Page } from "@playwright/test";
import ExcelJS from "exceljs";
import { PDFDocument } from "pdf-lib";
import { REPORTS } from "../../src/lib/reports";
import { BOOK_REPORTS } from "../../src/lib/finance";
import { IMPORT_KINDS } from "../../src/lib/import";

const signIn = async (page: Page, path: string, id: string) => {
  await page.goto(path);
  await page.locator('input[name="identifier"]').fill(id);
  await page.locator('input[name="password"]').fill(`Password@${id}`);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await page.waitForURL(/dashboard/);
};
/** Fetches a download with the signed-in session and opens it as the format it claims to be. */
async function opens(page: Page, url: string) {
  const res = await page.request.get(url);
  expect(res.status(), url).toBe(200);
  const body = await res.body(), type = res.headers()["content-type"] ?? "";
  if (type.includes("pdf")) expect((await PDFDocument.load(body)).getPageCount(), url).toBeGreaterThan(0);
  else if (type.includes("spreadsheet")) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(body as unknown as ArrayBuffer);
    expect(wb.worksheets[0].rowCount, url).toBeGreaterThan(0);
  } else {
    expect(type, url).toContain("text/csv");
    // A demonstration notice may come first; the table itself must follow.
    expect(body.toString("utf8").split("\n").some((l) => l.includes(",")), url).toBe(true);
  }
}

test("member downloads open as PDF, Excel and CSV", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, "/member/login", "EMP-D5200");
  for (const type of ["summary", "share", "thrift", "voluntary", "mbf", "deductions", "sureties"])
    for (const f of ["pdf", "xlsx", "csv"]) await opens(page, `/api/statements/${type}?format=${f}`);
  await opens(page, "/api/history");
  await opens(page, "/api/history?format=pdf");
});

test("officer exports, books and import templates open", async ({ page }) => {
  test.setTimeout(240_000);
  await signIn(page, "/admin/login", "manager");
  for (const r of REPORTS) for (const f of ["csv", "xlsx"]) await opens(page, `/api/export/${r.kind}?format=${f}`);
  // The general ledger is for one account, so it says so until a code is given.
  expect((await page.request.get("/api/export/books?report=ledger&format=csv")).status()).toBe(400);
  for (const [report] of BOOK_REPORTS.filter(([k]) => k !== "ledger")) for (const f of ["pdf", "xlsx", "csv"]) await opens(page, `/api/export/books?report=${report}&format=${f}`);
  for (const metric of ["bal_share", "loan_outstanding", "members", "transactions"]) for (const f of ["pdf", "xlsx", "csv"]) await opens(page, `/api/dashboard-export?metric=${metric}&range=fy&format=${f}`);
  // Templates belong to the officer who prepares imports, not the one who approves them.
  expect((await page.request.get("/api/templates/members?format=csv")).status()).toBe(401);
  await page.context().clearCookies();
  await signIn(page, "/admin/login", "accounts");
  for (const kind of Object.keys(IMPORT_KINDS)) for (const f of ["xlsx", "csv"]) await opens(page, `/api/templates/${kind}?format=${f}`);
});

test("downloads are refused without a session and officer files to members", async ({ page }) => {
  for (const url of ["/api/statements/share?format=csv", "/api/export/members?format=csv", "/api/export/books?format=csv"])
    expect((await page.request.get(url)).status(), url).toBeGreaterThanOrEqual(400);
  await signIn(page, "/member/login", "EMP-D5200");
  for (const url of ["/api/export/members?format=csv", "/api/export/books?format=csv", "/api/dashboard-export?metric=members&format=csv"])
    expect((await page.request.get(url)).status(), url).toBeGreaterThanOrEqual(400);
});
