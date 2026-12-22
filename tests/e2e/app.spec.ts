import { test, expect, type Page, type Browser } from "@playwright/test";

async function code(page: Page) {
  const c = (await page.getByTestId("demo-code").innerText()).trim();
  await page.getByLabel("One-time code").fill(c);
  await page.getByRole("button", { name: "Verify and continue" }).click();
}
async function member(page: Page, id = "DEMO-0001") {
  await page.goto("/login");
  await page.getByLabel("Society number or registered mobile number").fill(id);
  await page.getByRole("button", { name: "Send one-time code" }).click();
  await code(page);
  await page.waitForURL("**/member");
}
async function staff(browser: Browser, user: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/staff-login");
  await page.getByLabel("Username").fill(user);
  await page.getByRole("button", { name: "Send one-time code" }).click();
  await code(page);
  await page.waitForURL(/\/(staff$|cms|management)/);
  return page;
}
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAZAAAAH0CAIAAACcuOzXAAAGeElEQVR4Xu3UMQ0AIADAMEA1IhCBVIKMJa2CXZv7ngFQsAqRAJ9hARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkGBaQYVhAhmEBGYYFZBgWkGFYQIZhARmGBWQYFpBhWECGYQEZhgVkPPPABYxCZgUwAAAAAElFTkSuQmCC", "base64");

test("public site: navigation, language and unpublished content", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("One Society");
  await expect(page.getByText("To be published").first()).toBeVisible();
  await page.getByRole("button", { name: "తెలుగు" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ఒకే సొసైటీ");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "te");
  await page.getByRole("button", { name: "English" }).click();
  await page.goto("/notices");
  await expect(page.getByText("Scholarship applications")).toHaveCount(0); // members-only notice
  expect((await page.goto("/notices/nt3"))!.status()).toBe(404);
});

test("protected routes and APIs refuse anonymous visitors", async ({ page, request }) => {
  for (const p of ["/member", "/member/loans/l1"]) { await page.goto(p); await expect(page).toHaveURL(/\/login/); }
  for (const p of ["/staff", "/cms", "/management/audit"]) { await page.goto(p); await expect(page).toHaveURL(/\/staff-login/); }
  expect((await request.get("/api/statements/share")).status()).toBe(401);
  expect((await request.get("/api/id-card")).status()).toBe(401);
  expect((await request.get("/api/export/recovery")).status()).toBe(401);
});

test("a forged session cookie is rejected", async ({ page, context }) => {
  await context.addCookies([{ name: "cpccs_session", value: Buffer.from('{"uid":"m1","role":"member","exp":9999999999}').toString("base64url") + ".forged", url: "http://localhost:3200" }]);
  await page.goto("/member");
  await expect(page).toHaveURL(/\/login/);
});

test("unknown and wrong codes do not sign in", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Society number or registered mobile number").fill("NOPE-1");
  await page.getByRole("button", { name: "Send one-time code" }).click();
  await code(page);
  await expect(page.getByRole("alert").first()).toContainText("could not be verified");
});

test("member data isolation, statements and ID card", async ({ page }) => {
  await member(page);
  await expect(page.getByRole("heading", { name: /Ravi/ }).first()).toBeVisible();
  for (const p of ["/member/loans/l4", "/member/services/DEMO-SR-0003", "/member/loans/applications/DEMO-APP-0002"]) expect((await page.goto(p))!.status(), p).toBe(404);
  expect((await page.request.get("/api/statements/loan?loan=l4")).status()).toBe(404);
  await page.goto("/staff");
  await expect(page).toHaveURL(/staff-login/);
  for (const f of ["pdf", "xlsx", "csv"]) {
    const r = await page.request.get(`/api/statements/thrift?format=${f}`);
    expect(r.status(), f).toBe(200);
    expect((await r.body()).length).toBeGreaterThan(100);
  }
  const card = await page.request.get("/api/id-card");
  expect((await card.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await page.goto("/member/id-card");
  await page.getByRole("link", { name: "Preview verification page" }).click();
  await expect(page.getByText("Membership record found")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("₹");
});

test("activation for a first-time member", async ({ page }) => {
  await page.goto("/activate");
  await page.getByLabel("Society number").fill("DEMO-0003");
  await page.getByLabel("Date of birth").fill("1995-09-03");
  await page.getByLabel("Last four digits of registered mobile").fill("0003");
  await page.getByRole("button", { name: "Send one-time code" }).click();
  await code(page);
  await expect(page).toHaveURL(/\/member$/);
});

test("EMI calculator", async ({ page }) => {
  await page.goto("/loan-schemes");
  await page.getByLabel("Loan amount (₹)").fill("100000");
  await page.getByLabel("Annual interest rate (%)").fill("12");
  await page.getByLabel("Tenure (months)").fill("12");
  await expect(page.getByTestId("emi")).toHaveText("₹8,885");
});

test("address change: verify, then a different officer approves; other member cannot read the file", async ({ page, browser }) => {
  await member(page);
  await page.goto("/member/services/new?category=Address%20correction");
  await page.getByLabel("New address").fill("Flat 9, Updated Demo Street");
  await page.getByLabel("Details").fill("I have moved house.");
  await page.getByLabel("Supporting documents").setInputFiles({ name: "proof.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Submit request" }).click();
  await page.waitForURL(/services\/DEMO-SR-/);
  const ref = page.url().split("/").pop()!;
  const file = (await page.getByRole("link", { name: "Attachment 1" }).getAttribute("href"))!;
  await page.goto("/member/profile");
  await expect(page.locator("main")).not.toContainText("Updated Demo Street");

  const other = await (await browser.newContext()).newPage();
  await member(other, "DEMO-0002");
  expect((await other.request.get(file)).status()).toBe(404);

  const s = await staff(browser, "staff");
  await s.goto("/staff/requests");
  await s.getByTestId(`req-${ref}`).getByRole("button", { name: "Verify" }).click();
  await expect(s.getByTestId(`req-${ref}`).getByRole("button", { name: "Verify" })).toHaveCount(0);
  await expect(s.getByTestId(`req-${ref}`).getByRole("button", { name: "Approve" })).toHaveCount(0);
  const m = await staff(browser, "manager");
  await m.goto("/staff/requests");
  await m.getByTestId(`req-${ref}`).getByRole("button", { name: "Approve" }).click();
  await expect(m.getByTestId(`req-${ref}`)).toHaveCount(0);
  await page.reload();
  await expect(page.locator("main")).toContainText("Updated Demo Street");
  await m.goto("/management/audit");
  await expect(m.locator("main")).toContainText(ref);
});

test("photograph upload is cropped, submitted and held for approval", async ({ page }) => {
  await member(page, "DEMO-0002");
  await page.goto("/member/profile");
  await page.getByTestId("photo-file").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Submit for verification" }).click();
  await expect(page.getByRole("status")).toContainText("Submitted as");
});

test("nominee shares must total 100", async ({ page }) => {
  await member(page);
  await page.goto("/member/nominees");
  await page.getByLabel("Nominee name").fill("Extra Demo");
  await page.getByLabel("Relationship").fill("Mother");
  await page.getByLabel("Date of birth").fill("1960-01-01");
  await page.getByLabel("Nomination share (%)").fill("10");
  await page.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByRole("alert").first()).toContainText("must total 100%");
});

test("loan application wizard", async ({ page }) => {
  await member(page);
  await page.goto("/member/loans/apply");
  const next = () => page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel(/Sample Short-Term/).check(); await next(); await next();
  await page.getByLabel("Amount requested (₹)").fill("25000");
  await page.getByLabel("Tenure (months)").fill("12");
  await page.getByLabel("Purpose").fill("Medical expense"); await next();
  await page.getByLabel(/Supporting documents/).setInputFiles({ name: "slip.png", mimeType: "image/png", buffer: png }); await next();
  await page.getByLabel("Surety 1: society number").fill("DEMO-0002"); await next();
  await page.getByLabel("I confirm these details are correct.").check();
  await page.getByRole("button", { name: "Submit application" }).click();
  await page.waitForURL(/applications\/DEMO-APP-/);
  await expect(page.locator("main")).toContainText("Submitted");
});

test("grievance can be raised and tracked", async ({ page }) => {
  await member(page);
  await page.goto("/member/help");
  await page.getByRole("link", { name: "Raise a grievance" }).click();
  await page.getByLabel("Details").fill("Statement total looks different.");
  await page.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByRole("heading", { name: "General grievance" })).toBeVisible();
});

test("content lifecycle: draft is private until another person publishes it", async ({ browser, page }) => {
  const c = await staff(browser, "content");
  await c.goto("/cms/new");
  await c.getByLabel("Title or full name (English)").fill("E2E circular");
  await c.getByRole("button", { name: "Save draft" }).click();
  await expect(c.getByRole("status")).toContainText("Draft");
  await page.goto("/notices");
  await expect(page.getByText("E2E circular")).toHaveCount(0);
  await c.goto("/cms");
  const item = c.getByTestId("content-E2E circular");
  await item.getByRole("button", { name: "Send for review" }).click();
  await expect(item).toContainText("Under review");
  await expect(item.getByRole("button", { name: "Approve" })).toHaveCount(0);
  const m = await staff(browser, "manager");
  await m.goto("/cms");
  const mi = m.getByTestId("content-E2E circular");
  await mi.getByRole("button", { name: "Approve" }).click();
  await mi.getByRole("button", { name: "Publish" }).click();
  await expect(mi).toContainText("Published");
  await page.reload();
  await expect(page.getByText("E2E circular")).toBeVisible();
});

test("import preview flags duplicates and cannot be self-authorised", async ({ browser }) => {
  const a = await staff(browser, "accounts");
  await a.goto("/staff/imports");
  await a.getByLabel("CSV or Excel export").setInputFiles("public/sample-import.csv");
  await a.getByRole("button", { name: "Validate and preview" }).click();
  await expect(a.locator("main")).toContainText("Duplicate society number");
  await expect(a.locator("main")).toContainText("No matching member account");
  await expect(a.getByRole("button", { name: "Authorise" })).toHaveCount(0);
  const m = await staff(browser, "manager");
  await m.goto("/staff/imports");
  await m.getByRole("button", { name: "Authorise" }).click();
  await expect(m.locator("main")).toContainText("Accepted");
});

test("roles limit pages and exports", async ({ browser }) => {
  const c = await staff(browser, "committee");
  expect((await c.goto("/management"))!.status()).toBe(200);
  for (const p of ["/staff/members", "/staff/members/m1", "/management/access", "/management/audit"]) expect((await c.goto(p))!.status(), p).toBe(404);
  const s = await staff(browser, "staff");
  expect((await s.request.get("/api/export/recovery")).status()).toBe(403);
});

test("mobile has bottom navigation", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await member(page);
  const nav = page.getByRole("navigation", { name: "Bottom" });
  await nav.getByRole("link", { name: "Loans" }).click();
  await expect(page).toHaveURL(/member\/loans/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("production mode never serves demonstration data", async ({ page }) => {
  const P = "http://localhost:3201";
  for (const p of ["/", "/notices", "/leadership", "/login"]) {
    await page.goto(P + p);
    await expect(page.locator("body")).not.toContainText(/Sample notice|DEMO-\d|Demonstration environment/);
  }
  await page.getByLabel("Society number or registered mobile number").fill("DEMO-0001");
  await page.getByRole("button", { name: "Send one-time code" }).click();
  await expect(page.getByRole("alert").first()).toContainText("not configured");
  expect((await page.goto(P + "/member"))!.url()).toContain("/login");
});
