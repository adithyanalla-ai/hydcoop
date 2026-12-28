import { test, expect, type Browser, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

test.use({ baseURL: "http://localhost:3203" });
const png = readFileSync("public/brand/emblem.png");
const CODE: Record<string, string> = { "DEMO-0002": "EMP-D5201", "DEMO-0004": "EMP-D5203" };
async function as(browser: Browser, who: string, width = 1280) {
  const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
  const admin = !who.startsWith("DEMO"), id = admin ? who : CODE[who];
  await page.goto(admin ? "/admin/login" : "/member/login");
  await page.locator('input[name="identifier"]').fill(id);
  await page.locator('input[name="password"]').fill(`Password@${id}`);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await page.waitForURL(/dashboard/);
  return page;
}
const said = (page: Page, text: string | RegExp) => expect(page.getByRole("status").filter({ hasText: text }).first()).toBeVisible();
/** Photographs that are on screen must have loaded or fallen back to initials: no broken image icons. */
const noBrokenImages = async (page: Page) => {
  await expect.poll(() => page.evaluate(() => [...document.images].filter((i) => i.checkVisibility() && i.complete && !i.naturalWidth && i.loading !== "lazy").map((i) => i.src))).toEqual([]);
};

test("member dashboard puts loans first, before savings", async ({ browser }) => {
  const page = await as(browser, "DEMO-0004");
  const order = await page.locator("main h2").allInnerTexts();
  const at = (s: string) => order.findIndex((x) => x.includes(s));
  expect(at("Active loans")).toBeGreaterThan(-1);
  expect(at("Active loans")).toBeLessThan(at("Savings, share capital"));
  expect(at("Savings, share capital")).toBeLessThan(at("Monthly demand"));
  expect(at("Recent transactions")).toBeLessThan(at("Quick services"));
  expect(at("Quick services")).toBeLessThan(at("Nominees and sureties"));
  expect(at("Nominees and sureties")).toBeLessThan(at("Pending applications"));
  await noBrokenImages(page);
});

test("one correction request carries several details and is approved detail by detail", async ({ browser }) => {
  const member = await as(browser, "DEMO-0002");
  await member.goto("/member/profile");
  await expect(member.locator("main").getByRole("link", { name: "Request Correction" })).toHaveCount(1);
  await expect(member.locator("main").getByText(/Correct address|Request photograph update/)).toHaveCount(0);
  await member.locator("main").getByRole("link", { name: "Request Correction" }).click();
  await member.getByLabel("Residential address", { exact: true }).fill("H.No. 9-8-7, Corrected Colony, Hyderabad");
  await member.getByLabel("Mobile number", { exact: true }).fill("9123456780");
  await member.getByLabel("New photograph (under 4 MB)").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: png });
  await member.getByLabel("Why do these details need to change?").fill("Moved house and changed my number.");
  await member.getByRole("button", { name: "Submit request" }).click();
  await member.waitForURL(/profile\/corrections$/);
  const card = member.getByTestId("correction");
  await expect(card).toHaveCount(1);
  await expect(card.locator("li")).toHaveCount(3);
  await member.goto("/member/profile");
  await expect(member.locator("main")).not.toContainText("Corrected Colony");

  const staff = await as(browser, "staff");
  await staff.goto("/admin/corrections");
  await expect(staff.getByTestId("correction-item")).toHaveCount(3);
  await expect(staff.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
  await staff.getByRole("button", { name: "Mark as verified" }).click();
  await expect(staff.locator("main")).toContainText("Under Review");

  const manager = await as(browser, "manager");
  await manager.goto("/admin/corrections");
  const item = (name: string) => manager.getByTestId("correction-item").filter({ hasText: name });
  await item("Residential address").getByRole("button", { name: "Approve", exact: true }).click();
  await expect(item("Residential address")).toContainText("Approved");
  await item("Member photograph").getByRole("button", { name: "Approve", exact: true }).click();
  await expect(item("Member photograph")).toContainText("Approved");
  await item("Mobile number").getByLabel("Remark for the member").fill("Please confirm the number at the office.");
  await item("Mobile number").getByRole("button", { name: "Reject" }).click();
  await expect(manager.getByTestId("correction-item")).toHaveCount(0);

  await member.goto("/member/profile");
  await expect(member.locator("main")).toContainText("Corrected Colony");
  await expect(member.locator("main")).not.toContainText("9123456780");
  await noBrokenImages(member);
});

test("an announcement appears only after approval and publication, and can be switched off", async ({ browser }) => {
  const title = "Fictional: office timing notice for testing";
  const content = await as(browser, "content");
  await content.goto("/admin/announcements?id=new");
  await content.getByLabel("Title (English)").fill(title);
  await content.getByLabel("Title (Telugu)").fill("పరీక్ష ప్రకటన");
  await content.getByRole("button", { name: "Save draft" }).click();
  await said(content, "Saved as Draft");
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/");
  await expect(visitor.getByRole("region", { name: "Announcements" })).not.toContainText(title);
  const row = (page: Page) => page.getByTestId("announcement").filter({ hasText: title });
  await content.goto("/admin/announcements");
  await row(content).getByRole("button", { name: "Send for review" }).click();
  const manager = await as(browser, "manager");
  await manager.goto("/admin/announcements");
  await row(manager).getByRole("button", { name: "Approve" }).click();
  await row(manager).getByRole("button", { name: "Publish" }).click();
  await expect(row(manager)).toContainText("Showing now");
  await visitor.reload();
  await expect(visitor.getByRole("region", { name: "Announcements" })).toContainText(title);
  await row(manager).getByRole("button", { name: "Switch off" }).click();
  await expect(row(manager)).toContainText("Switched off");
  await visitor.reload();
  await expect(visitor.locator("body")).not.toContainText(title);
});

test("navigation, About page and Board directory", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/about");
  const nav = page.getByRole("navigation", { name: "Primary" });
  await nav.getByText("Member Services", { exact: true }).click();
  await expect(nav.getByRole("link", { name: "Membership", exact: true })).toBeVisible();
  for (const h of ["Introduction", "Vision", "Mission", "Objectives", "Who we serve", "Financial and member services", "Governance and transparency", "Digital transformation"]) await expect(page.getByRole("heading", { name: h, exact: true })).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/awaiting/i);
  await page.goto("/board");
  await expect(page.getByTestId("board-member")).toHaveCount(7);
  await expect(page.getByRole("heading", { name: "Committee Members" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Fictional Secretary 8"); // a former member
  await page.goto("/former-committees");
  await expect(page.locator("main")).toContainText("Fictional Secretary 8");
  for (const path of ["/notices/announcements", "/loan-schemes", "/savings", "/welfare", "/contact"]) expect((await page.goto(path))!.status()).toBe(200);
});

test("new screens fit every width without sideways scrolling, in three languages", async ({ browser }) => {
  test.setTimeout(240_000);
  const member = await as(browser, "DEMO-0004");
  const manager = await as(browser, "manager");
  const wide: string[] = [];
  const check = async (page: Page, path: string, lang: string, width: number) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 1) wide.push(`${lang} ${width} ${path} +${over}`);
    // a rupee figure sits on one line
    const broken = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".amount, .money")].filter((e) => e.checkVisibility() && /^₹[\d,.]+$/.test(e.innerText.trim()) && e.getClientRects().length && e.offsetHeight > parseFloat(getComputedStyle(e).lineHeight) * 1.5).map((e) => e.innerText));
    if (broken.length) wide.push(`${lang} ${width} ${path} wrapped ${broken.join(" ")}`);
  };
  for (const lang of ["en", "te", "hi"]) {
    for (const p of [member, manager]) await p.context().addCookies([{ name: "lang", value: lang, url: "http://localhost:3203" }]);
    for (const width of lang === "en" ? [320, 375, 390, 768, 1024, 1280, 1440, 1920] : [320, 1280]) {
      for (const path of ["/member/dashboard", "/member/profile", "/member/profile/corrections/new", "/member/sureties", "/about", "/board", "/gallery", "/notices/announcements"]) await check(member, path, lang, width);
      for (const path of ["/admin/announcements", "/admin/about", "/admin/corrections", "/admin/gallery", "/admin/board"]) await check(manager, path, lang, width);
    }
  }
  expect(wide).toEqual([]);
});
