import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const WIDTHS = [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920];
const PUBLIC = ["/", "/services", "/services/monthly-deductions", "/about", "/board", "/loan-schemes", "/savings", "/welfare", "/faq", "/contact", "/transparency", "/notices", "/membership", "/membership/apply", "/member/login", "/admin/login", "/admin/forgot", "/admin/reset?token_hash=x", "/downloads", "/gallery", "/history", "/former-committees", "/privacy", "/activities", "/membership/status", "/member/forgot-password"];
const MEMBER = ["/member/dashboard", "/member/profile", "/member/accounts", "/member/loans", "/member/deductions", "/member/statements", "/member/transactions", "/member/nominees", "/member/sureties", "/member/settings", "/member/grievances", "/member/accounts/share", "/member/id-card", "/member/claims", "/member/welfare", "/member/retirement", "/member/notifications", "/member/loans/apply", "/member/loans/calculator", "/member/profile/corrections/new", "/member/grievances/new"];
const ADMIN = ["/admin/dashboard", "/admin/members", "/admin/reports", "/admin/content", "/admin/home-media", "/admin/applications", "/admin/documents", "/admin/loans", "/admin/grievances", "/admin/board", "/admin/posting", "/admin/accounting", "/admin/reconciliation", "/admin/books", "/admin/claims", "/admin/rules", "/admin/sureties", "/admin/imports", "/admin/about", "/admin/accounts", "/admin/announcements", "/admin/approvals", "/admin/audit-logs", "/admin/committees", "/admin/corrections", "/admin/documents/templates", "/admin/financial-records", "/admin/financial-records/history", "/admin/gallery", "/admin/nominees", "/admin/password", "/admin/recoveries"];

async function signIn(page: Page, id: string, path: string) {
  await page.goto(path);
  await page.locator('input[name="identifier"]').fill(id);
  await page.locator('input[name="password"]').fill(`Password@${id}`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/dashboard/);
}
/** Pages wider than the window, and pages that are missing altogether. */
async function sweep(page: Page, paths: string[]) {
  const bad: string[] = [];
  for (const lang of ["en", "te", "hi"]) {
    await page.context().addCookies([{ name: "lang", value: lang, url: "http://localhost:3200" }]);
    for (const path of paths) {
      const res = await page.goto(path);
      if (res!.status() >= 400) { bad.push(`${path} status ${res!.status()}`); continue; }
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 });
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (over > 1) bad.push(`${lang} ${width} ${path} +${over}px`);
      }
    }
  }
  return bad;
}
/** Serious and critical WCAG 2.1 A and AA findings. */
async function axe(page: Page, paths: string[]) {
  const bad: string[] = [];
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of paths) {
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      for (const v of violations.filter((x) => x.impact === "serious" || x.impact === "critical")) bad.push(`${width} ${path} ${v.id}: ${v.nodes.length} · ${v.nodes[0].target.join(" ")}`);
    }
  }
  return bad;
}
test.describe.configure({ timeout: 600_000 });
test("audit: public pages", async ({ page }) => {
  expect(await sweep(page, PUBLIC), "width").toEqual([]);
  await page.context().clearCookies();
  expect(await axe(page, PUBLIC), "accessibility").toEqual([]);
});
test("audit: member portal", async ({ page }) => {
  await signIn(page, "EMP-D5200", "/member/login");
  expect.soft(await sweep(page, MEMBER), "width").toEqual([]);
  await page.context().addCookies([{ name: "lang", value: "en", url: "http://localhost:3200" }]);
  expect.soft(await axe(page, MEMBER), "accessibility").toEqual([]);
});
test("audit: administrator portal", async ({ page }) => {
  await signIn(page, "manager", "/admin/login");
  expect.soft(await sweep(page, ADMIN), "width").toEqual([]);
  await page.context().addCookies([{ name: "lang", value: "en", url: "http://localhost:3200" }]);
  expect.soft(await axe(page, ADMIN), "accessibility").toEqual([]);
});
// Earlier journeys change some officers' passwords, so these use the second demonstration with untouched data.
test.describe(() => {
  test.use({ baseURL: "http://localhost:3203" });
  for (const [who, paths] of [["staff", ["/admin/correspondence"]], ["content", ["/admin/content/new"]], ["admin", ["/admin/settings", "/admin/users"]]] as const)
    test(`audit: screens only the ${who} role opens`, async ({ page }) => {
      await signIn(page, who, "/admin/login");
      expect.soft(await sweep(page, [...paths]), "width").toEqual([]);
      await page.context().addCookies([{ name: "lang", value: "en", url: "http://localhost:3200" }]);
      expect.soft(await axe(page, [...paths]), "accessibility").toEqual([]);
    });
});
