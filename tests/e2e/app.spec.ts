import { test, expect, type Page, type Browser } from "@playwright/test";
import { readFileSync } from "node:fs";

const png = readFileSync("public/brand/emblem.png");
const file = (name: string, mimeType: string, buffer: Buffer) => ({ name, mimeType, buffer });

async function signIn(page: Page, who: string) {
  const admin = !who.startsWith("DEMO");
  await page.goto(admin ? "/admin/login" : "/member/login");
  await page.locator('input[name="identifier"]').fill(who);
  await page.getByRole("button", { name: "Send one-time code" }).click();
  await page.locator('input[name="code"]').fill((await page.getByTestId("demo-code").innerText()).trim());
  await page.getByRole("button", { name: "Verify and continue" }).click();
  await page.waitForURL(/dashboard/);
}
async function as(browser: Browser, who: string) {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, who);
  return page;
}
const status = (page: Page, text: string) => expect(page.locator("main").getByText(text, { exact: true }).first()).toBeVisible();
const said = (page: Page, text: string | RegExp) => expect(page.getByRole("status").filter({ hasText: text }).first()).toBeVisible();

/** Member raises a request and returns its reference. */
async function request(member: Page, category: string, subject: string, fill?: (p: Page) => Promise<void>) {
  await member.goto(`/member/grievances/new?category=${encodeURIComponent(category)}`);
  await expect(member.getByLabel("Category")).toHaveValue(category);
  await member.getByLabel("Subject").fill(subject);
  await member.getByLabel("Description").fill("Please check this record; details are attached.");
  await fill?.(member);
  await member.getByRole("button", { name: "Submit request" }).click();
  await member.waitForURL(/grievances\/GR-/);
  return member.url().split("/").pop()!;
}
async function act(admin: Page, ref: string, button: string, fill?: { remark?: string; internal?: string; cbs?: string }) {
  await admin.goto(`/admin/grievances/${ref}`);
  if (fill?.remark) await admin.getByLabel("Remarks the member will see").fill(fill.remark);
  if (fill?.internal) await admin.getByLabel(/Internal remarks/).fill(fill.internal);
  if (fill?.cbs) await admin.getByLabel("Smart CBS reconciliation reference").fill(fill.cbs);
  await admin.getByRole("button", { name: button, exact: true }).click();
}

test("public: one Board section with Director and Secretary first, and old URLs redirect", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Board of Co-op Credit Society" })).toHaveCount(1);
  await expect(page.getByText(/Principal office bearers|Board of Directors/)).toHaveCount(0);
  const lead = page.getByTestId("board-lead");
  await expect(lead).toHaveCount(2);
  await expect(lead.nth(0)).toContainText("Director");
  await expect(lead.nth(1)).toContainText("Secretary");
  await expect(page.getByTestId("board-member")).toHaveCount(0);
  await page.getByRole("button", { name: "తెలుగు" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "te");
  await page.getByRole("button", { name: "English" }).click();
  for (const [from, to] of [["/leadership", /\/board$/], ["/directors", /\/board$/], ["/committee", /\/board$/], ["/login", /\/member\/login$/], ["/staff-login", /\/admin\/login$/]] as const) {
    await page.goto(from); await expect(page).toHaveURL(to);
  }
  await page.goto("/notices");
  await expect(page.getByText("Scholarship applications")).toHaveCount(0); // members-only notice
});

test("anonymous visitors and forged cookies are refused", async ({ page, context, request }) => {
  await context.addCookies([{ name: "cpccs_session", value: Buffer.from('{"uid":"x","exp":9999999999}').toString("base64url") + ".forged", url: "http://localhost:3200" }]);
  for (const p of ["/member/dashboard", "/member/grievances", "/member/savings"]) { await page.goto(p); await expect(page).toHaveURL(/\/member\/login/); }
  for (const p of ["/admin/dashboard", "/admin/members", "/admin/audit-logs", "/staff", "/cms"]) { await page.goto(p); await expect(page).toHaveURL(/\/admin\/login/); }
  for (const p of ["/api/statements/share", "/api/id-card", "/api/export/recovery", "/api/templates/members"]) expect((await request.get(p)).status(), p).toBe(401);
});

test("member records are read-only and corrections go through requests", async ({ page }) => {
  await signIn(page, "DEMO-0001");
  await expect(page.locator("main")).toContainText("Outstanding principal");
  await expect(page.locator("main")).toContainText("Active loans");
  await expect(page.locator("main")).not.toContainText("have not been imported");
  for (const p of ["/member/profile", "/member/nominees", "/member/accounts", "/member/loans", "/member/deductions"]) {
    await page.goto(p);
    await expect(page.locator("main input:not([type=hidden]), main textarea, main input[type=file]"), p).toHaveCount(0);
  }
  await page.goto("/member/nominees");
  await page.getByRole("link", { name: "Request photograph update" }).first().click();
  await expect(page.getByLabel("Category")).toHaveValue("Nominee Photograph Update");
  await expect(page.locator("#nomineeId")).toBeVisible();
  await page.goto("/admin/dashboard"); // a member is not an administrator
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("address correction: review, second-officer approval, applied with history", async ({ browser }) => {
  const member = await as(browser, "DEMO-0001");
  const ref = await request(member, "Address Correction", "New address", async (p) => {
    await p.getByLabel("Correct address").fill("Flat 9, Verified Street, Hyderabad");
    await p.locator("#files").setInputFiles(file("proof.png", "image/png", png));
  });
  await expect(member.getByRole("link", { name: "proof.png" })).toBeVisible();

  const staff = await as(browser, "staff");
  await staff.goto("/admin/grievances?view=new");
  await expect(staff.getByRole("link", { name: ref })).toBeVisible();
  await act(staff, ref, "Start review", { internal: "Proof looks right" });
  await status(staff, "Under Review");
  await expect(staff.getByRole("button", { name: /Approve/ })).toHaveCount(0);

  const manager = await as(browser, "manager");
  await act(manager, ref, "Approve and apply correction", { remark: "Updated as requested" });
  await status(manager, "Approved");
  await expect(manager.locator("main")).toContainText("Flat 9, Verified Street");

  await member.goto("/member/profile");
  await expect(member.locator("main")).toContainText("Flat 9, Verified Street");
  await member.goto(`/member/grievances/${ref}`);
  await expect(member.locator("main")).toContainText("Updated as requested");
  await expect(member.locator("main")).not.toContainText("Proof looks right"); // internal remark stays internal

  await act(manager, ref, "Mark resolved", { remark: "Done" });
  await status(manager, "Resolved");
});

test("information can be asked for, supplied, and other members cannot see any of it", async ({ browser }) => {
  const member = await as(browser, "DEMO-0001");
  const ref = await request(member, "General Grievance", "Counter timing", async (p) => { await p.locator("#files").setInputFiles(file("note.png", "image/png", png)); });
  const link = (await member.getByRole("link", { name: "note.png" }).getAttribute("href"))!;
  expect((await member.context().request.get(link)).status()).toBe(200);

  const staff = await as(browser, "staff");
  await act(staff, ref, "Start review");
  await status(staff, "Under Review");
  await act(staff, ref, "Request information", { remark: "Which day was this?" });
  await status(staff, "Additional Information Required");

  await member.goto(`/member/grievances/${ref}`);
  await expect(member.locator("main")).toContainText("Which day was this?");
  await member.getByLabel("Message").fill("It was on Monday morning.");
  await member.getByRole("button", { name: "Send" }).click();
  await status(member, "Under Review");

  const other = await as(browser, "DEMO-0002");
  expect((await other.goto(`/member/grievances/${ref}`))!.status()).toBe(404);
  expect((await other.context().request.get(link)).status()).toBe(404);
  expect((await (await browser.newContext()).request.get(`http://localhost:3200${link}`)).status()).toBe(404);
});

test("financial discrepancy needs a Smart CBS reference and changes no balance", async ({ browser }) => {
  const member = await as(browser, "DEMO-0002");
  await member.goto("/member/accounts");
  const before = await member.locator("main ul").first().innerText();
  const ref = await request(member, "Savings Balance Discrepancy", "Thrift looks short");
  const staff = await as(browser, "staff");
  await act(staff, ref, "Start review");
  await status(staff, "Under Review");
  await act(staff, ref, "Mark resolved", { remark: "Checked" });
  await expect(staff.getByRole("alert").first()).toContainText("reconciliation reference");
  await act(staff, ref, "Mark resolved", { remark: "Checked with CBS", cbs: "CBS-REC-1" });
  await status(staff, "Resolved");
  await member.goto("/member/accounts");
  expect(await member.locator("main ul").first().innerText()).toBe(before);
});

test("photograph correction is applied only on approval, and stays private", async ({ browser }) => {
  const member = await as(browser, "DEMO-0001");
  const ref = await request(member, "Member Photograph Update", "New photo", async (p) => { await p.getByLabel(/New photograph/).setInputFiles(file("me.png", "image/png", png)); });
  await member.goto("/member/profile");
  await expect(member.locator('main img[src^="/api/files/"]')).toHaveCount(0);
  const staff = await as(browser, "staff");
  await act(staff, ref, "Start review");
  await status(staff, "Under Review");
  const manager = await as(browser, "manager");
  await act(manager, ref, "Approve and apply correction", { remark: "Accepted" });
  await status(manager, "Approved");
  await member.goto("/member/profile");
  const src = (await member.locator('main img[src^="/api/files/"]').first().getAttribute("src"))!;
  expect((await member.context().request.get(src)).status()).toBe(200);
  const other = await as(browser, "DEMO-0002");
  expect((await other.context().request.get(src)).status()).toBe(404);
  expect((await member.context().request.get("/api/id-card")).headers()["content-type"]).toContain("pdf");
});

test("nominee change is proposed by one officer and approved by another", async ({ browser }) => {
  const staff = await as(browser, "staff");
  await staff.goto("/admin/members?q=DEMO-0001");
  await staff.locator('main a[href^="/admin/members/"]').first().click();
  await staff.waitForURL(/members\/[0-9a-f-]{36}/);
  await staff.getByRole("link", { name: "Nominees", exact: true }).last().click();
  const rows = staff.locator("form details");
  await rows.nth(0).locator('input[name="n0.share"]').fill("70");
  await rows.nth(1).locator('input[name="n1.share"]').fill("20");
  await staff.getByLabel("Reason and request reference").fill("Member request at counter");
  await staff.getByRole("button", { name: "Propose nomination" }).click();
  await expect(staff.getByRole("alert").first()).toContainText("100");
  await rows.nth(1).locator('input[name="n1.share"]').fill("30");
  await staff.getByRole("button", { name: "Propose nomination" }).click();
  await said(staff, "Proposed");

  const member = await as(browser, "DEMO-0001");
  await member.goto("/member/nominees");
  await expect(member.locator("main")).toContainText("60%"); // still the approved nomination
  await expect(member.locator("main")).toContainText("Awaiting approval");
  const manager = await as(browser, "manager");
  await manager.goto("/admin/nominees");
  await manager.getByRole("button", { name: "Approve" }).click();
  await expect(manager.getByText("No nomination change is awaiting approval.")).toBeVisible();
  await member.goto("/member/nominees");
  await expect(member.locator("main")).toContainText("70%");
  await expect(member.locator("main")).not.toContainText("Awaiting approval");
});

test("admin adds and edits members, with approval and audit history", async ({ browser }) => {
  const staff = await as(browser, "staff");
  await staff.goto("/admin/members");
  await staff.getByText("Add member", { exact: true }).first().click();
  const form = staff.locator("#add form");
  await form.getByLabel("Society number").fill("demo-0900");
  await form.getByLabel("Full name").fill("Demo Newcomer");
  await form.getByLabel("Mobile (10 digits)").fill("9000000900");
  await form.getByLabel("Date of birth").fill("1992-02-02");
  await form.getByRole("button", { name: "Add member" }).click();
  await staff.waitForURL(/members\/[0-9a-f-]{36}/);
  await expect(staff.getByRole("button", { name: "Approve member" })).toHaveCount(0);
  const manager = await as(browser, "manager");
  await manager.goto(staff.url());
  await manager.getByRole("button", { name: "Approve member" }).click();
  await status(manager, "Active · Serving");

  await staff.goto(`${staff.url()}?tab=Service`);
  await staff.getByText("Edit these details").click();
  await staff.getByLabel("Rank", { exact: true }).fill("Head Constable");
  await staff.getByLabel(/Reason for the change/).fill("Service record verified");
  await staff.getByRole("button", { name: "Save changes" }).click();
  await said(staff, "recorded in the audit history");
  await staff.goto(staff.url().replace("tab=Service", "tab=Audit%20History"));
  await expect(staff.locator("main")).toContainText("Now: Head Constable");
});

test("board changes are public only after approval and publication", async ({ browser, page }) => {
  const content = await as(browser, "content");
  await content.goto("/admin/board");
  await content.getByRole("link", { name: "Edit Director" }).click();
  await content.getByLabel("Full name", { exact: true }).fill("Demo Director Person");
  await content.getByLabel(/Official photograph/).setInputFiles(file("director.png", "image/png", png));
  await content.getByRole("button", { name: "Save draft" }).click();
  await said(content, "Draft");
  await content.getByRole("button", { name: "Send for review" }).click();
  await expect(content.getByText("Under review")).toBeVisible();
  await page.goto("/board");
  await expect(page.getByText("Demo Director Person")).toHaveCount(0);

  const manager = await as(browser, "manager");
  await manager.goto("/admin/board");
  await manager.getByRole("button", { name: "Approve" }).click();
  await manager.getByRole("button", { name: "Publish" }).click();
  await expect(manager.getByRole("button", { name: "Archive" })).toHaveCount(2);
  await page.goto("/board");
  await expect(page.getByTestId("board-lead").first()).toContainText("Demo Director Person");
  const src = (await page.locator('img[src^="/api/files/"]').first().getAttribute("src"))!;
  expect((await page.context().request.get(src)).status()).toBe(200);
});

test("notice goes through draft, review, approval and publication", async ({ browser, page }) => {
  const content = await as(browser, "content");
  await content.goto("/admin/content/new");
  await content.getByLabel("Title (English)").fill("Test circular about office hours");
  await content.getByLabel("Category", { exact: true }).fill("Office");
  await content.getByLabel("Text or statistic value (English)").fill("Body text.");
  await content.getByRole("button", { name: "Save draft" }).click();
  await content.waitForURL(/content\/[0-9a-f-]{36}/);
  await content.goto("/admin/content");
  await content.getByRole("row", { name: /Test circular/ }).getByRole("button", { name: "Send for review" }).click();
  await expect(content.getByRole("row", { name: /Test circular/ })).toContainText("Under review");
  const manager = await as(browser, "manager");
  await manager.goto("/admin/content");
  const row = manager.getByRole("row", { name: /Test circular/ });
  await row.getByRole("button", { name: "Approve" }).click();
  await row.getByRole("button", { name: "Publish" }).click();
  await expect(row).toContainText("Published");
  await page.goto("/notices");
  await expect(page.getByRole("link", { name: "Test circular about office hours" })).toBeVisible();
});

test("Smart CBS import: map, validate, preview, second officer executes, member sees it", async ({ browser }) => {
  const accounts = await as(browser, "accounts");
  await accounts.goto("/admin/imports");
  expect(await (await accounts.context().request.get("/api/templates/share")).text()).toContain("Share Balance");
  await accounts.getByLabel("What does the file contain?").selectOption("share");
  await accounts.getByLabel(/CSV or XLSX/).setInputFiles(file("share.csv", "text/csv", Buffer.from("Society Number,Share Balance\nDEMO-0004,98765.00\nNOPE-9,10\nDEMO-0004,1\nDEMO-0005,abc\n")));
  await accounts.getByRole("button", { name: "Upload and map columns" }).click();
  await accounts.waitForURL(/imports\/[0-9a-f-]{36}/);
  await accounts.getByRole("button", { name: "Validate and preview" }).click();
  await said(accounts, "Validated");
  await expect(accounts.locator("main")).toContainText("No matching member");
  await expect(accounts.locator("main")).toContainText("Duplicate row in this file");
  await expect(accounts.getByRole("button", { name: "Execute import" })).toHaveCount(0);
  const manager = await as(browser, "manager");
  await manager.goto(accounts.url());
  await manager.getByRole("button", { name: "Execute import" }).click();
  await status(manager, "Accepted");
  const member = await as(browser, "DEMO-0004");
  await member.goto("/member/accounts");
  await expect(member.locator("main")).toContainText("₹98,765");
  expect(await (await manager.context().request.get("/api/export/failed-imports")).text()).toContain("No matching member");
});

test("member applies for a loan and officers move it along", async ({ browser }) => {
  const member = await as(browser, "DEMO-0004");
  await member.goto("/member/loans/apply");
  const next = () => member.getByRole("button", { name: /Next|Continue/ }).click();
  await next(); await next();
  await member.locator('input[name="amount"]').fill("50000");
  await member.locator('input[name="months"]').fill("12");
  await member.locator('[name="purpose"]').fill("Medical expenses");
  await next();
  await member.locator('input[name="files"]').setInputFiles(file("doc.png", "image/png", png));
  await next();
  await member.locator('input[name="surety1"]').fill("DEMO-0001");
  if (await member.locator('input[name="surety2"]').isVisible()) await member.locator('input[name="surety2"]').fill("DEMO-0002");
  await next();
  await member.locator('input[name="confirm"]').check();
  await member.getByRole("button", { name: /Submit/ }).click();
  await member.waitForURL(/applications\/LA-/);
  const ref = member.url().split("/").pop()!;
  const staff = await as(browser, "staff");
  await staff.goto("/admin/loans");
  const card = staff.locator("article", { hasText: ref });
  await card.getByRole("button", { name: "Move to: Under document verification" }).click();
  await expect(card).toContainText("Under document verification");
  await member.reload();
  await expect(member.locator("main")).toContainText("Under document verification");
});

test("roles limit what each administrator can open", async ({ browser }) => {
  for (const [who, allowed, denied] of [["content", "/admin/board", "/admin/members"], ["committee", "/admin/reports", "/admin/grievances"], ["admin", "/admin/users", "/admin/financial-records"], ["accounts", "/admin/imports", "/admin/content"]]) {
    const page = await as(browser, who);
    expect((await page.goto(allowed))!.status(), `${who} ${allowed}`).toBe(200);
    await page.goto(denied);
    await expect(page.getByRole("heading", { name: /not found/i }), `${who} ${denied}`).toBeVisible();
  }
  const admin = await as(browser, "admin");
  await admin.goto("/admin/users");
  await expect(admin.getByText("You cannot change your own roles.")).toBeVisible();
  await admin.goto("/admin/settings");
  await admin.locator("form", { has: admin.locator('input[name="name"]:not([readonly])') }).getByLabel("Category").fill("Library Request");
  await admin.locator("form", { has: admin.locator('input[name="name"]:not([readonly])') }).getByRole("button", { name: "Save" }).click();
  const member = await as(browser, "DEMO-0001");
  await member.goto("/member/grievances/new");
  await expect(member.getByLabel("Category")).toContainText("Library Request");
});

test("statements download and the ID card verifies with minimum disclosure", async ({ page }) => {
  await signIn(page, "DEMO-0001");
  for (const f of ["pdf", "xlsx", "csv"]) expect((await page.context().request.get(`/api/statements/share?format=${f}`)).status()).toBe(200);
  expect((await page.context().request.get("/api/statements/loan?loan=00000000-0000-0000-0000-000000000000")).status()).toBe(404);
  await page.goto("/member/id-card");
  await page.getByRole("link", { name: "Preview verification page" }).click();
  await expect(page.locator("main")).toContainText("Membership record found");
  await expect(page.locator("main .card")).not.toContainText(/Mobile|Address|₹/);
});

test("first-time activation links a member once", async ({ page }) => {
  await page.goto("/activate");
  await page.getByLabel("Society number").fill("DEMO-0003");
  await page.getByLabel("Date of birth").fill("1995-09-03");
  await page.getByLabel("Last four digits of registered mobile").fill("0003");
  await page.getByRole("button", { name: "Send one-time code" }).click();
  await page.locator('input[name="code"]').fill((await page.getByTestId("demo-code").innerText()).trim());
  await page.getByRole("button", { name: "Verify and continue" }).click();
  await page.waitForURL(/member\/dashboard/);
  await expect(page.locator("main")).toContainText("DEMO-0003");
});

test("phone: no sideways scrolling and the menu reaches every member section", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await signIn(page, "DEMO-0001");
  for (const p of ["/member/dashboard", "/member/grievances", "/member/profile"]) {
    await page.goto(p);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), p).toBeLessThanOrEqual(1);
  }
  await page.locator("header summary").click();
  await page.getByRole("navigation", { name: "All pages" }).getByRole("link", { name: "Surety Details" }).click();
  await expect(page).toHaveURL(/sureties/);
});

test("production mode without Supabase shows no demo data and refuses sign-in", async ({ page }) => {
  await page.goto("http://localhost:3201/");
  await expect(page.getByText(/fictional|Name to be supplied/)).toHaveCount(0);
  await page.goto("http://localhost:3201/board");
  await expect(page.getByText("Approved profiles will appear here.")).toBeVisible();
  await page.goto("http://localhost:3201/member/login");
  await page.locator('input[name="identifier"]').fill("9000000001");
  await page.getByRole("button", { name: "Send one-time code" }).click();
  await expect(page.getByRole("alert").first()).toContainText("not configured");
  await page.goto("http://localhost:3201/member/dashboard");
  await expect(page).toHaveURL(/member\/login/);
});
