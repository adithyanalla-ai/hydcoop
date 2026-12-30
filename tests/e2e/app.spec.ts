import { test, expect, type Page, type Browser } from "@playwright/test";
import { readFileSync } from "node:fs";

const png = readFileSync("public/brand/emblem.png");
const file = (name: string, mimeType: string, buffer: Buffer) => ({ name, mimeType, buffer });

/** Demo accounts only: the password is Password@<employee code or username>. */
const CODE: Record<string, string> = { "DEMO-0001": "EMP-D5200", "DEMO-0002": "EMP-D5201", "DEMO-0003": "EMP-D5202", "DEMO-0004": "EMP-D5203", "DEMO-0005": "004512", "DEMO-0006": "EMP-D5205" };
async function submitLogin(page: Page, identifier: string, password: string, path = "/member/login") {
  await page.goto(path);
  await page.locator('input[name="identifier"]').fill(identifier);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
}
async function signIn(page: Page, who: string) {
  const admin = !who.startsWith("DEMO"), id = admin ? who : CODE[who];
  await submitLogin(page, id, `Password@${id}`, admin ? "/admin/login" : "/member/login");
  await page.waitForURL(/dashboard/);
}
async function choosePassword(page: Page, current: string, next: string) {
  await page.getByLabel("Current password", { exact: true }).fill(current);
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Repeat new password", { exact: true }).fill(next);
  await page.getByRole("button", { name: "Change Password", exact: true }).click();
}
const alert = (page: Page) => page.locator("main").getByRole("alert").first();
const fresh = async (browser: Browser) => (await browser.newContext()).newPage();
async function as(browser: Browser, who: string) {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, who);
  return page;
}
/** A new member joins: office application, signed form, physical verification, then approval by a different officer. */
async function joinMember(staff: Page, manager: Page, who: { name: string; mobile: string; dob: string; code: string; societyNo: string }) {
  await staff.goto("/admin/applications");
  await staff.getByText("Record an office (paper) application").click();
  const form = staff.locator("#add form");
  for (const [label, value] of [["Full name", who.name], ["Mobile (10 digits)", who.mobile], ["Date of birth", who.dob], ["Employee Code", who.code], ["Residential address", "Quarters 4, Hyderabad"]]) await form.getByLabel(label, { exact: true }).fill(value);
  await form.getByRole("button", { name: "Record application" }).click();
  await staff.waitForURL(/applications\/APP-/);
  const url = staff.url();
  await manager.goto(url);
  await expect(manager.getByRole("button", { name: "Approve membership" })).toHaveCount(0); // not before verification
  await staff.getByLabel(/File \(PDF or image/).setInputFiles(file("form.png", "image/png", png));
  await staff.getByRole("button", { name: "Upload" }).click();
  await expect(staff.locator("main")).toContainText("Signed application form: form.png");
  for (const box of ["The applicant attended the office in person", "Original identity document seen", "Original police service proof seen", "Signed the application form in front of me"]) await staff.getByLabel(box).check();
  await staff.getByLabel("Original documents seen").fill("Police ID card and service book");
  await staff.getByRole("button", { name: "Record verification" }).click();
  await status(staff, "Verified");
  await manager.goto(url);
  await manager.getByLabel("New society number").fill(who.societyNo);
  await manager.getByRole("button", { name: "Approve membership" }).click();
  await status(manager, "Approved");
  await manager.getByRole("link", { name: "Open member record" }).click();
  await manager.waitForURL(/members\/[0-9a-f-]{36}/);
  return manager.url();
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

async function switchLang(page: Page, name: string) {
  await page.getByTestId("lang-menu").click();
  await page.getByRole("button", { name, exact: true }).click();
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
  await switchLang(page, "తెలుగు");
  await expect(page.locator("html")).toHaveAttribute("lang", "te");
  await switchLang(page, "English");
  for (const [from, to] of [["/leadership", /\/board$/], ["/directors", /\/board$/], ["/committee", /\/board$/], ["/login", /\/member\/login$/], ["/activate", /\/member\/forgot-password#activation$/], ["/staff-login", /\/admin\/login$/]] as const) {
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
  const staff = await as(browser, "staff"), manager = await as(browser, "manager");
  const record = await joinMember(staff, manager, { name: "Demo Newcomer", mobile: "9000000900", dob: "1992-02-02", code: "NEW900", societyNo: "demo-0900" });
  await status(manager, "Active · Serving");
  await staff.goto(record);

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
  await content.getByRole("link", { name: "Edit Director" }).first().click();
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
  await expect(manager.getByRole("button", { name: "Archive" })).toHaveCount(10);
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
  expect(await (await accounts.context().request.get("/api/templates/share?format=csv")).text()).toContain("Share Balance");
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

  // Verification, sanction, then a disbursement recorded by one officer and approved by another.
  const move = async (page: Page, to: string) => {
    const mine = page.locator("article", { hasText: ref });
    await mine.getByRole("button", { name: `Move to: ${to}` }).click();
    await expect(mine.getByText(to, { exact: true })).toBeVisible();
  };
  for (const to of ["Under eligibility verification", "Surety verification", "Pending approval"]) await move(staff, to);
  const manager = await as(browser, "manager");
  await manager.goto("/admin/loans");
  await move(manager, "Approved");
  const accounts = await as(browser, "accounts");
  await accounts.goto("/admin/loans");
  const mine = accounts.locator("article", { hasText: ref });
  await expect(mine.getByRole("button", { name: "Move to: Disbursed" })).toHaveCount(0);
  await mine.getByText("Record the disbursement").click();
  await mine.getByLabel("Payment reference").fill(`UTR-${ref}`);
  await mine.getByRole("button", { name: "Send for approval" }).click();
  await accounts.waitForURL(/admin\/posting\/[0-9a-f-]{36}$/);
  await manager.goto(accounts.url());
  await manager.getByRole("button", { name: "Approve and post" }).click();
  await expect(manager.locator("main")).toContainText("Posted");
  await member.goto("/member/loans");
  await expect(member.locator("main")).toContainText("LN-D");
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

test("login screen: validation, show and hide, Enter key, password-manager hints, Telugu", async ({ page }) => {
  await page.goto("/member/login");
  const code = page.getByLabel("Employee Code", { exact: true }), password = page.getByLabel("Password", { exact: true });
  await expect(page.getByRole("heading", { name: "Welcome Back" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/one-time|OTP|mobile number/i);
  await expect(code).toHaveAttribute("autocomplete", "username");
  await expect(password).toHaveAttribute("autocomplete", "current-password");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByText("Enter your employee code.")).toBeVisible();
  await expect(code).toBeFocused();
  await password.fill("secret");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await code.fill("emp-d5200"); // codes are not case sensitive
  await password.fill("Password@EMP-D5200");
  await password.press("Enter");
  await page.waitForURL(/member\/dashboard/);
  await page.context().clearCookies();
  await page.goto("/member/login");
  await switchLang(page, "తెలుగు");
  await expect(page.getByRole("heading", { name: "తిరిగి స్వాగతం" })).toBeVisible();
  await expect(page.getByLabel("ఉద్యోగి కోడ్", { exact: true })).toBeVisible();
  await page.locator('input[name="identifier"]').fill("EMP-D5200");
  await page.locator('input[name="password"]').fill("wrong");
  await page.locator('main button[type="submit"]').click();
  await expect(alert(page)).toContainText("సరైనది కాదు");
});

test("wrong details look the same for real and unknown codes; leading zeroes matter", async ({ page }) => {
  for (const [code, password] of [["EMP-D5203", "Password@wrong"], ["NO-SUCH-1", "Password@NO-SUCH-1"], ["4512", "Password@4512"], ["DEMO-0001", "Password@DEMO-0001"], ["9000000001", "Password@EMP-D5200"]]) {
    await submitLogin(page, code, password);
    await expect(alert(page), code).toHaveText("The employee code or password is not correct.");
  }
  await signIn(page, "DEMO-0005");
  await expect(page.locator("main")).toContainText("004512");
});

test("repeated failures lock the employee code", async ({ page }) => {
  for (let i = 0; i < 5; i++) { await submitLogin(page, "LOCK-ME", "no"); await expect(alert(page)).toContainText("not correct"); }
  await submitLogin(page, "LOCK-ME", "no");
  await expect(alert(page)).toContainText("Too many attempts");
});

test("first sign-in: nothing is reachable until the temporary password is replaced", async ({ page, browser }) => {
  await submitLogin(page, "EMP-D5202", "Password@EMP-D5202");
  await page.waitForURL(/set-password/);
  for (const p of ["/member/dashboard", "/member/profile", "/member/accounts"]) { await page.goto(p); await expect(page, p).toHaveURL(/set-password/); }
  for (const p of ["/api/statements/share", "/api/id-card"]) expect((await page.context().request.get(p)).status(), p).not.toBe(200);
  await choosePassword(page, "Password@EMP-D5202", "Password@EMP-D5202x");
  await expect(alert(page)).toContainText("employee code");
  await choosePassword(page, "wrong-current", "Charminar2026x");
  await expect(alert(page)).toContainText("current password is not correct");
  await choosePassword(page, "Password@EMP-D5202", "Charminar2026x");
  await page.waitForURL(/member\/dashboard/);
  await expect(page.locator("main")).toContainText("DEMO-0003");
  const later = await fresh(browser);
  await submitLogin(later, "EMP-D5202", "Password@EMP-D5202");
  await expect(alert(later)).toContainText("not correct");
  await submitLogin(later, "EMP-D5202", "Charminar2026x");
  await later.waitForURL(/member\/dashboard/);
});

test("password change ends the member's other sessions; logout ends this one", async ({ browser }) => {
  const one = await as(browser, "DEMO-0002"), two = await as(browser, "DEMO-0002");
  await one.goto("/member/settings");
  await choosePassword(one, "Password@EMP-D5201", "Golconda2026x");
  await said(one, "has been changed");
  await two.goto("/member/dashboard");
  await expect(two).toHaveURL(/member\/login/);
  await one.goto("/member/dashboard");
  await expect(one).toHaveURL(/member\/dashboard/);
  await one.getByRole("button", { name: "Sign out" }).first().click();
  await one.waitForURL(/member\/login/);
  await one.goto("/member/dashboard");
  await expect(one).toHaveURL(/member\/login/);
});

test("a suspended account cannot sign in", async ({ page }) => {
  await submitLogin(page, "EMP-D5205", "Password@EMP-D5205");
  await expect(alert(page)).toContainText("cannot be used");
  await page.goto("/member/dashboard");
  await expect(page).toHaveURL(/member\/login/);
});

test("officer provisions, suspends and resets an account", async ({ browser }) => {
  const staff = await as(browser, "staff");
  const manager = await as(browser, "manager");
  await joinMember(staff, manager, { name: "Demo Provisioned", mobile: "9000000901", dob: "1993-03-03", code: "007001", societyNo: "DEMO-0901" });

  await staff.goto("/admin/accounts?q=007001");
  await staff.getByLabel("Select 007001").check();
  await staff.getByRole("button", { name: "Create access for selected" }).click();
  await expect(alert(staff)).toContainText("verified");
  await staff.getByLabel("Select 007001").check();
  await staff.getByLabel(/I have verified/).check();
  await staff.getByRole("button", { name: "Create access for selected" }).click();
  const temp = (await staff.getByTestId("temp-007001").innerText()).trim();
  expect(temp).toHaveLength(14);
  await expect(staff.getByRole("row", { name: /Demo Provisioned/ })).toContainText("Awaiting first sign-in");
  await expect(staff.getByRole("row", { name: /Demo Provisioned/ }).getByRole("checkbox")).toHaveCount(0); // no second account

  const member = await fresh(browser);
  await submitLogin(member, "007001", temp);
  await member.waitForURL(/set-password/);
  await choosePassword(member, temp, "Hussain2026Sagar");
  await member.waitForURL(/member\/dashboard/);

  const row = staff.getByRole("row", { name: /Demo Provisioned/ });
  await staff.reload();
  await row.getByText("Suspend", { exact: true }).click();
  await row.getByLabel("Reason").fill("Under verification");
  await row.getByRole("button", { name: "Confirm" }).click();
  await expect(row).toContainText("Suspended");
  await member.goto("/member/dashboard");
  await expect(member).toHaveURL(/member\/login/);
  await row.getByText("Reactivate", { exact: true }).click();
  await row.getByLabel("Reason").fill("Verification done");
  await row.getByRole("button", { name: "Confirm" }).click();
  await expect(row).toContainText("Active");

  await row.getByRole("link", { name: "Reset password" }).click();
  await expect(staff.locator('#reset input[name="code"]')).toHaveValue("007001");
  await staff.getByLabel("How identity was verified").fill("Identity card checked at counter");
  await staff.getByRole("button", { name: "Reset password" }).click();
  const reset = (await staff.getByTestId("temp-007001").last().innerText()).trim();
  const again = await fresh(browser);
  await submitLogin(again, "007001", "Hussain2026Sagar");
  await expect(alert(again)).toContainText("not correct");
  await submitLogin(again, "007001", reset);
  await again.waitForURL(/set-password/);
  await expect(staff.locator("main")).toContainText("Account password reset");
});

test("accounts page is closed to roles without permission", async ({ browser }) => {
  for (const who of ["content", "accounts", "committee", "admin"]) {
    const page = await as(browser, who);
    await page.goto("/admin/accounts");
    await expect(page.getByRole("heading", { name: /not found/i }), who).toBeVisible();
  }
});

test("illustrations load undistorted at every width, without sideways scrolling", async ({ page }) => {
  test.setTimeout(240_000);
  await signIn(page, "DEMO-0001");
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const p of ["/", "/member/login", "/member/forgot-password", "/about", "/loan-schemes", "/board", "/member/dashboard", "/member/nominees", "/member/sureties"]) {
      await page.goto(p);
      for (const img of await page.locator('img[src*="hydcoop"]').all()) await img.scrollIntoViewIfNeeded();
      await expect.poll(() => page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('img[src*="hydcoop"]')].filter((i) => !i.complete || !i.naturalWidth).map((i) => i.getAttribute("src"))), { message: `${p} at ${width}`, timeout: 15_000 }).toEqual([]);
      const report = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        distorted: [...document.querySelectorAll<HTMLImageElement>('img[src*="hydcoop"]')].filter((i) => Math.abs(i.clientWidth / i.clientHeight - i.naturalWidth / i.naturalHeight) > 0.03).map((i) => i.src),
      }));
      expect(report.overflow, `${p} at ${width}`).toBeLessThanOrEqual(1);
      expect(report.distorted, `${p} at ${width}`).toEqual([]);
    }
  }
});

test("phone: no sideways scrolling and the menu reaches every member section", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await signIn(page, "DEMO-0001");
  for (const p of ["/member/dashboard", "/member/grievances", "/member/profile"]) {
    await page.goto(p);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), p).toBeLessThanOrEqual(1);
  }
  await page.getByTestId("more-button").click();
  await page.getByRole("navigation", { name: "All pages" }).getByRole("link", { name: "Surety Details" }).click();
  await expect(page).toHaveURL(/sureties/);
});

test("production mode without Supabase shows no demo data or accounts and takes no sign-in", async ({ page }) => {
  await page.goto("http://localhost:3201/");
  await expect(page.getByText(/fictional|Name to be supplied/)).toHaveCount(0);
  await page.goto("http://localhost:3201/board");
  await expect(page.getByText("Approved profiles will appear here.")).toBeVisible();
  for (const path of ["/member/login", "/admin/login"]) {
    await page.goto(`http://localhost:3201${path}`);
    await expect(page.getByTestId("unavailable")).toBeVisible();
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
  }
  await page.goto("http://localhost:3201/member/dashboard");
  await expect(page).toHaveURL(/member\/login/);
});

const PUBLIC_PATHS = ["/", "/services", "/about", "/history", "/board", "/membership", "/loan-schemes", "/savings", "/welfare", "/notices", "/activities", "/gallery", "/former-committees", "/transparency", "/downloads", "/faq", "/contact", "/privacy",
  "/member/login", "/admin/login", "/membership/apply", "/membership/status", ...["share-capital", "surety", "monthly-deductions", "financial-statements", "nominee-services", "retirement", "grievances", "digital-card"].map((s) => `/services/${s}`)];

test("public launch mode: no fictional, placeholder or demonstration content, and nothing to submit", async ({ page }) => {
  test.setTimeout(180_000);
  for (const path of PUBLIC_PATHS) {
    const res = await page.goto(`http://localhost:3202${path}`);
    expect(res!.status(), path).toBe(200);
    await expect(page.locator("body"), path).not.toContainText(/demonstration|fictional|\bsample\b|to be supplied|awaited|awaiting|Demo accounts|Password@|To be published/i);
    await expect(page.locator('input[type="password"], input[type="file"], form[method="post"] textarea'), path).toHaveCount(0);
  }
  await expect(page.getByRole("region", { name: "Announcements" })).toHaveCount(0);
  expect((await page.request.get("http://localhost:3202/api/forms/membership")).status()).toBe(404);
  await page.goto("http://localhost:3202/services");
  await page.getByRole("link", { name: "Monthly Deductions" }).click();
  await expect(page).toHaveURL(/services\/monthly-deductions/);
  await expect(page.locator("main")).toContainText("Online access is not open yet");
});

test("public launch mode: published homepage photographs are read and played", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("http://localhost:3202/");
  const stage = page.getByTestId("photo-sequence");
  await expect(stage.locator("img.slide-on")).toHaveAttribute("data-slide", "0");
  await expect(stage.locator("img.slide-on")).toHaveAttribute("data-slide", "1", { timeout: 10_000 });
  expect((await page.request.get("http://localhost:3202/api/home-media/00000000-0000-0000-0000-000000000001")).headers()["content-type"]).toBe("image/png");
  expect((await page.request.get("http://localhost:3202/api/home-media/00000000-0000-0000-0000-000000000009")).status()).toBe(404);
});

test("Excel templates and reports download, respecting permissions", async ({ browser }) => {
  const accounts = await as(browser, "accounts");
  const template = await accounts.request.get("/api/templates/repayments");
  expect(template.headers()["content-type"]).toContain("spreadsheetml");
  await accounts.goto("/admin/reports");
  await expect(accounts.getByRole("heading", { name: "Account activation" })).toHaveCount(0);
  for (const kind of ["members", "savings", "unit-rank", "grievance-performance"]) {
    const csv = await accounts.request.get(`/api/export/${kind}`);
    expect(csv.status(), kind).toBe(200);
    expect(await csv.text()).not.toMatch(/\d{10}/);
    const xlsx = await accounts.request.get(`/api/export/${kind}?format=xlsx`);
    expect(xlsx.status()).toBe(200);
    expect((await xlsx.body()).subarray(0, 2).toString()).toBe("PK");
  }
  expect((await accounts.request.get("/api/export/activation")).status()).toBe(403);
  expect((await accounts.request.get("/api/export/everything")).status()).toBe(404);
  const member = await as(browser, "DEMO-0001");
  expect((await member.request.get("/api/export/members")).status()).toBe(401);
  expect((await member.request.get("/api/templates/members")).status()).toBe(401);
});

test("dashboard figures open lists with the same count and total", async ({ browser }) => {
  const admin = await as(browser, "manager");
  for (const label of ["Without photographs", "Inactive members", "Activated accounts", "Share capital", "Loans disbursed", "Pending grievances"]) {
    await admin.goto("/admin/dashboard?range=all");
    const shown = await admin.getByTestId(`stat-${label}`).first().innerText();
    await admin.getByTestId(`stat-${label}`).first().click();
    await admin.waitForURL(/\/admin\/dashboard\/\w+\?range=all/);
    const summary = await admin.getByTestId("drill-summary").innerText();
    if (shown.startsWith("\u20b9")) expect(summary.replace(/\.00/g, "")).toContain(shown.replace(/\.00/g, ""));
    else expect(summary.startsWith(`${shown} record`)).toBe(true);
  }
  await expect(admin.getByRole("link", { name: "← Back to dashboard" })).toBeVisible();
  // The chosen period follows the officer to pages opened without one.
  await admin.goto("/admin/dashboard?range=last-month");
  await admin.waitForLoadState("networkidle");
  await admin.goto("/admin/dashboard");
  await expect(admin.locator("select[name=range]")).toHaveValue("last-month");
  await admin.goto("/admin/dashboard/transactions?range=all");
  const csv = await admin.request.get("/api/dashboard-export?metric=transactions&range=all&format=csv");
  expect(csv.status()).toBe(200);
  const count = Number((await admin.getByTestId("drill-summary").innerText()).split(" ")[0]);
  expect((await csv.text()).trim().split(/\r?\n/).length).toBe(count + 1);
});

test("dashboard detail: search, sort and paging agree with the record count", async ({ browser }) => {
  const admin = await as(browser, "manager");
  await admin.goto("/admin/dashboard/transactions?range=all");
  const total = async () => Number((await admin.getByTestId("drill-summary").innerText()).split(" ")[0]);
  const rows = admin.locator("main tbody tr");
  const all = await total();
  expect(all).toBeGreaterThan(25);
  await expect(rows).toHaveCount(25);
  const firstPage = await rows.allInnerTexts();
  await admin.getByRole("link", { name: "Next", exact: true }).click();
  await expect(admin).toHaveURL(/page=2/);
  await expect(rows).toHaveCount(Math.min(25, all - 25));
  expect(await rows.allInnerTexts()).not.toEqual(firstPage);

  await admin.getByRole("link", { name: /^Amount/ }).click();
  await expect(admin.locator('th[aria-sort="descending"]')).toContainText("Amount");
  const amounts = async () => (await admin.locator("main tbody td.money").allInnerTexts()).map((x) => Number(x.replace(/[^0-9.-]/g, "")));
  const down = await amounts();
  expect(down).toEqual([...down].sort((a, b) => b - a));
  await admin.getByRole("link", { name: /^Amount/ }).click();
  await expect(admin.locator('th[aria-sort="ascending"]')).toContainText("Amount");
  const up = await amounts();
  expect(up).toEqual([...up].sort((a, b) => a - b));

  const name = (await rows.first().locator("td a").innerText()).trim();
  await admin.getByLabel("Search name, number or reference").fill(name);
  await admin.getByRole("button", { name: "Filter", exact: true }).click();
  await expect(admin).toHaveURL(/q=/);
  const found = await total();
  expect(found).toBeGreaterThan(0);
  expect(found).toBeLessThan(all);
  for (const link of await rows.locator("td:first-child a").allInnerTexts()) expect(link.trim()).toBe(name);
});

test("dashboard shows its data source, and only what the role may see", async ({ browser }) => {
  const sys = await as(browser, "admin");
  await sys.goto("/admin/dashboard");
  await expect(sys.getByTestId("data-source")).toContainText("Demonstration data");
  await expect(sys.getByText("Financial figures are shown to officers with financial access")).toBeVisible();
  await expect(sys.getByTestId("stat-Share capital")).toHaveCount(0);
  await sys.goto("/admin/dashboard/bal_share");
  await expect(sys.getByRole("heading", { name: "The dashboard could not be loaded" })).toBeVisible();
  expect((await sys.request.get("/api/dashboard-export?metric=bal_share")).status()).toBe(403);
});

test("dashboard lists download as PDF, and the dashboard reads in Telugu", async ({ browser }) => {
  const admin = await as(browser, "manager");
  const pdf = await admin.request.get("/api/dashboard-export?metric=transactions&range=all&format=pdf");
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
  await admin.context().addCookies([{ name: "lang", value: "te", url: admin.url() }]);
  await admin.goto("/admin/dashboard?range=all");
  await expect(admin.getByRole("heading", { name: "ఆర్థిక అవలోకనం" })).toBeVisible();
  await expect(admin.getByText("వాటా మూలధనం").first()).toBeVisible();
  await admin.getByTestId("stat-Share capital").click();
  await expect(admin.getByRole("heading", { name: "వాటా మూలధనం" })).toBeVisible();
});

test("a request can be assigned, and new summaries download", async ({ browser }) => {
  const member = await as(browser, "DEMO-0004");
  const ref = await request(member, "General Grievance", "Please call me back");
  const admin = await as(browser, "staff");
  await admin.goto(`/admin/grievances/${ref}`);
  await admin.getByLabel("Assign to").selectOption({ index: 0 });
  await admin.getByRole("button", { name: "Assign", exact: true }).click();
  await said(admin, "Assigned.");
  for (const type of ["summary", "sureties"]) {
    const pdf = await member.request.get(`/api/statements/${type}?format=pdf`);
    expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
  }
});

test("a members-only notice reaches members and nobody else", async ({ browser, page }) => {
  const writer = await as(browser, "content"), approver = await as(browser, "manager");
  await writer.goto("/admin/content/new");
  await writer.getByLabel("Title (English)").fill("Members only: counter timings");
  await writer.getByLabel("Text or statistic value (English)").fill("For members.");
  await writer.getByLabel("Visibility").selectOption({ label: "Signed-in members only" });
  await writer.getByRole("button", { name: "Save draft" }).click();
  await writer.waitForURL(/content\/[0-9a-f-]{36}/);
  await writer.goto("/admin/content");
  await writer.getByRole("row", { name: /counter timings/ }).getByRole("button", { name: "Send for review" }).click();
  await expect(writer.getByRole("row", { name: /counter timings/ })).toContainText("Under review");
  await approver.goto("/admin/content");
  const row = approver.getByRole("row", { name: /counter timings/ });
  await row.getByRole("button", { name: "Approve" }).click();
  await row.getByRole("button", { name: "Publish" }).click();
  await expect(row).toContainText("Published");
  const member = await as(browser, "DEMO-0001");
  await member.goto("/member/notifications");
  await member.getByRole("button", { name: /Notice: Members only/ }).click();
  await member.waitForURL(/\/notices\//);
  await expect(member.getByRole("heading", { name: "Members only: counter timings" })).toBeVisible();
  const address = member.url();
  await page.goto(address);
  await expect(page.getByRole("heading", { name: "Members only: counter timings" })).toHaveCount(0);
});

test("two-step sign-in page is for administrators and is honest in the demonstration", async ({ browser, page }) => {
  await page.goto("/admin/mfa");
  await expect(page).toHaveURL(/\/admin\/login/);
  const admin = await as(browser, "admin");
  await admin.goto("/admin/mfa");
  await admin.getByRole("button", { name: "Continue" }).click();
  await expect(alert(admin)).toContainText("needs a Supabase project");
});

test("online application is received, listed for the office, and does not create a member", async ({ browser, page }) => {
  await page.goto("/membership/apply");
  await expect(page.getByRole("note")).toContainText("does not reach the Society");
  for (const step of [[["Full name", "Demo Online Applicant"], ["Date of birth", "1994-04-04"]], [["Employee Code", "ONL902"]], [["Mobile (10 digits)", "9000000902"], ["Residential address", "Line 2, Hyderabad"]]]) {
    for (const [label, value] of step) await page.getByLabel(label, { exact: true }).fill(value);
    await page.getByRole("button", { name: "Continue" }).click();
  }
  await page.getByLabel("Nominee 1 name").fill("Demo Nominee");
  await page.getByLabel("Nominee 1 relationship").fill("Spouse");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByTestId("review")).toContainText("Demo Online Applicant");
  await page.getByLabel(/details are correct/).check();
  await page.getByLabel("I have entered fictitious details.").check();
  await page.getByRole("button", { name: "Submit application" }).click();
  await page.waitForURL(/apply\/documents/);
  await said(page, /reference is APP-/);
  const ref = (await page.getByRole("status").locator("strong").innerText()).trim();
  await page.getByLabel(/File \(JPG or PNG/).setInputFiles(file("me.png", "image/png", png));
  await page.getByLabel(/holds no real personal details/).check();
  await page.getByRole("button", { name: "Upload" }).click();
  await said(page, "me.png received.");
  await page.goto("/membership/status");
  const track = async (dob: string) => { await page.getByLabel("Application reference").fill(ref); await page.getByLabel("Date of birth").fill(dob); await page.getByLabel("Mobile (10 digits)").fill("9000000902"); await page.getByRole("button", { name: "Show status" }).click(); };
  await track("1990-01-01");
  await expect(alert(page)).toContainText("No application matches");
  await track("1994-04-04");
  await said(page, /Received\. Visit the Society office/);
  const staff = await as(browser, "staff");
  await staff.goto("/admin/applications?status=Submitted");
  await expect(staff.locator("main")).toContainText("Demo Online Applicant");
  await staff.getByRole("link", { name: ref }).click();
  await expect(staff.locator("main")).toContainText("Member photograph: me.png");
  await expect(staff.locator("main")).toContainText("Demo Nominee");
  await staff.goto("/admin/members?q=ONL902");
  await expect(staff.locator("main")).not.toContainText("Demo Online Applicant");
});

test("registers number entries in order; cancelled entries stay; export is restricted", async ({ browser }) => {
  const staff = await as(browser, "staff");
  await staff.goto("/admin/correspondence");
  const add = async (party: string) => {
    if (!(await staff.locator("#add form").isVisible())) await staff.getByText("New entry").click();
    await staff.locator("#add").getByLabel("From or to").fill(party);
    await staff.locator("#add").getByLabel("Subject").fill("Test letter");
    await staff.locator("#add").getByRole("button", { name: "Register" }).click();
    await said(staff, /Registered IN\//);
  };
  await add("First Office"); await add("Second Office");
  await expect(staff.locator("main")).toContainText(/IN\/\d{4}\/0001/);
  await expect(staff.locator("main")).toContainText(/IN\/\d{4}\/0002/);
  const row = staff.getByRole("row", { name: /Second Office/ });
  await row.getByText("Cancel", { exact: true }).click();
  await row.getByLabel("Reason").fill("Entered twice");
  await row.getByRole("button", { name: "Confirm cancel" }).click();
  await expect(row).toContainText("Cancelled: Entered twice");
  expect((await (await staff.request.get("/api/registers")).text())).toContain("First Office");
  const member = await as(browser, "DEMO-0004");
  expect((await member.request.get("/api/registers")).status()).toBeGreaterThanOrEqual(401);
});

test("transaction history shows only the member's own entries", async ({ browser }) => {
  const member = await as(browser, "DEMO-0004");
  await member.goto("/member/transactions");
  await expect(member.locator("main")).toContainText("entries");
  const mine = await (await member.request.get("/api/history")).text();
  const spoof = await (await member.request.get("/api/history?member=00000000-0000-0000-0000-000000000000")).text();
  expect(mine.split("\n").length).toBeGreaterThan(1);
  expect(spoof).toBe(mine);
});

test("announcements, event gallery and committee history go public only after approval", async ({ browser, page }) => {
  const content = await as(browser, "content"), manager = await as(browser, "manager");
  const publish = async (path: string, name: string) => {
    await content.goto(path);
    await content.getByRole("row", { name: new RegExp(name) }).or(content.getByRole("listitem").filter({ hasText: name })).getByRole("button", { name: "Send for review" }).click();
    for (const step of ["Approve", "Publish"]) {
      await manager.goto(path);
      await manager.getByRole("row", { name: new RegExp(name) }).or(manager.getByRole("listitem").filter({ hasText: name })).getByRole("button", { name: step, exact: true }).click();
      await manager.waitForLoadState("networkidle");
    }
  };
  await content.goto("/admin/content/new");
  await content.getByLabel("Title (English)").fill("Office closed on Friday");
  await content.getByLabel(/Priority/).check();
  await content.getByRole("button", { name: "Save draft" }).click();
  await content.waitForURL(/content\/[0-9a-f-]{36}/);
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Announcements" }).getByText("Office closed on Friday")).toHaveCount(0);
  await publish("/admin/content", "Office closed on Friday");
  await page.goto("/");
  // Choosing an announcement opens it in full, with a link to its page.
  await page.getByRole("region", { name: "Announcements" }).getByRole("button", { name: /Office closed on Friday/ }).click({ force: true });
  await expect(page.getByRole("dialog").getByRole("link", { name: "Open notice" })).toBeVisible();
  await page.keyboard.press("Escape");

  await content.goto("/admin/content/new");
  await content.getByLabel("Type").selectOption("activity");
  await content.getByLabel("Title (English)").fill("Demo annual meet");
  await content.getByRole("button", { name: "Save draft" }).click();
  await content.waitForURL(/content\/[0-9a-f-]{36}/);
  await content.getByLabel("Photograph (under 4 MB)").setInputFiles(file("meet.png", "image/png", png));
  await content.getByLabel("Description of the photograph").fill("Members at the annual meet");
  await content.getByRole("button", { name: "Add photograph" }).click();
  await expect(content.locator("main")).toContainText("Event gallery (1 of 30)");
  const src = await content.getByRole("img", { name: "Members at the annual meet" }).first().getAttribute("src");
  const fileUrl = new URL(src!, "http://x").searchParams.get("url") ?? src!;
  expect((await page.request.get(fileUrl)).status()).not.toBe(200); // draft photograph is private
  await publish("/admin/content", "Demo annual meet");
  await page.goto("/gallery");
  await expect(page.getByRole("img", { name: "Members at the annual meet" }).first()).toBeVisible();
  expect((await page.request.get(fileUrl)).status()).toBe(200);

  await content.goto("/admin/committees?id=new");
  await content.getByLabel("Committee name").fill("Demo Committee 2018");
  await content.getByLabel("Tenure start").fill("2018-04-01");
  await content.getByLabel("Tenure end").fill("2023-03-31");
  await content.getByLabel(/Members, one per line/).fill("Demo Former Director | Director\nDemo Former Secretary | Secretary");
  await content.getByRole("button", { name: "Save draft" }).click();
  await said(content, "Draft");
  await page.goto("/former-committees");
  await expect(page.locator("main")).not.toContainText("Demo Former Director");
  await publish("/admin/committees", "Demo Committee 2018");
  await page.goto("/former-committees");
  await expect(page.locator("main")).toContainText("Demo Former Director");
});

test("home: rolling headline, compact member assistance, and no motion when asked", async ({ browser }) => {
  // The suite reduces motion by default; this page asks for it explicitly.
  const page = await (await browser.newContext({ reducedMotion: "no-preference", viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your Society. Always Within Reach.");
  const width = () => page.getByTestId("hero-word").evaluate((e) => e.getBoundingClientRect().width);
  const before = await width();
  // "Your" and the rolling word share a baseline.
  const offset = await page.getByTestId("hero-word").evaluate((word) => {
    const probe = () => { const i = document.createElement("i"); i.style.cssText = "display:inline-block;width:0;height:0"; return i; };
    const outer = probe(), inner = probe();
    word.before(outer); word.firstElementChild!.append(inner);
    const d = inner.getBoundingClientRect().bottom - outer.getBoundingClientRect().bottom;
    outer.remove(); inner.remove();
    return d;
  });
  expect(Math.abs(offset)).toBeLessThan(1);
  await expect(page.getByTestId("home-hero").getByRole("button", { name: /animation|photographs|video/ })).toHaveCount(1);
  await expect(page.getByTestId("hero-word").locator(".roll-in")).toHaveText("Finances.", { timeout: 6000 });
  expect(await width()).toBe(before);
  await page.getByRole("button", { name: "Pause animation" }).click();
  const box = await page.getByTestId("assistance").boundingBox();
  expect(box!.height).toBeLessThan(280);
  expect(await page.getByTestId("assistance").evaluate((s) => s.getBoundingClientRect().bottom - document.querySelector("footer")!.getBoundingClientRect().top)).toBeGreaterThanOrEqual(-1);
  const still = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  await still.goto("/");
  await expect(still.getByRole("button", { name: "Pause animation" })).toHaveCount(0);
});

/** A fictional filled form, photographed by the browser itself, so no real document is ever used in tests. */
async function fictionalForm(browser: Browser) {
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 1400 } })).newPage();
  const lines = ["Full name: Demo Scanned Applicant", "Date of birth: 05/06/1992", "Employee Code: SCN301", "Mobile number: 9000000931", "Residential address: Line 7, Hyderabad", "Nominee 1 name: Demo Kin", "Nominee 1 relationship: Spouse"];
  await page.setContent(`<body style="background:#fff;color:#000;font:34px Arial;padding:60px"><h1>SAMPLE FORM - FICTIONAL</h1>${lines.map((l) => `<p>${l}</p>`).join("")}</body>`);
  return page.screenshot();
}
test("a scanned form is read, checked beside the original, and becomes an application for another officer", async ({ browser }) => {
  const staff = await as(browser, "staff");
  await staff.goto("/admin/documents");
  await staff.getByLabel(/Scans \(PDF/).setInputFiles(file("fictional-form.png", "image/png", await fictionalForm(browser)));
  await staff.getByRole("button", { name: "Upload" }).click();
  await staff.getByRole("link", { name: /^DOC-/ }).first().click();
  await staff.waitForURL(/documents\/DOC-/);
  const url = staff.url();
  await expect(staff.getByRole("img", { name: /Scan: fictional-form/ })).toBeVisible();
  const value = (label: string) => staff.getByRole("textbox", { name: new RegExp(`^${label}`) });
  // With a reader installed the fields arrive filled; without one they are typed. Either way a person confirms them.
  for (const [label, text] of [["Full name", "Demo Scanned Applicant"], ["Date of birth", "1992-06-05"], ["Employee Code", "SCN301"], ["Mobile number", "9000000931"], ["Residential address", "Line 7, Hyderabad"]]) {
    if (process.env.E2E_OCR) await expect(value(label)).toHaveValue(text);
    else await value(label).fill(text);
  }
  await staff.getByRole("button", { name: "Submit for verification" }).click();
  await expect(staff.getByRole("status").filter({ hasText: /as application APP-/ })).toBeVisible();
  await staff.getByRole("link", { name: /^Application APP-/ }).click();
  await expect(staff.locator("main")).toContainText("Scanned application");
  await expect(staff.locator("main")).toContainText("Signed application form: fictional-form.png");
  await staff.goto(url);
  await expect(staff.getByRole("button", { name: "Save draft" })).toHaveCount(0);
  // Selected values can update an existing record, applied by a second officer.
  await staff.goto(`${url}?member=DEMO-0004`);
  const panel = staff.getByTestId("record-match");
  await panel.getByRole("checkbox", { name: "Update Residential address" }).check();
  await panel.getByRole("button", { name: "Send selected changes for approval" }).click();
  await expect(panel).toContainText("Proposed update for");
  const officer = await as(browser, "manager");
  await officer.goto(url);
  await officer.getByRole("button", { name: "Apply to the record" }).click();
  await expect(officer.getByTestId("record-match")).toContainText("Applied");
  const owner = await as(browser, "DEMO-0004");
  await owner.goto("/member/profile");
  await expect(owner.locator("main")).toContainText("Line 7, Hyderabad");
  const content = await as(browser, "content");
  await content.goto("/admin/documents");
  await expect(content.getByRole("heading", { name: /not found/i })).toBeVisible();
});

test("a scanned recovery sheet becomes a proposed voucher that a second officer posts", async ({ browser }) => {
  test.skip(!process.env.E2E_OCR, "Needs the local reader");
  const paper = await (await browser.newContext({ viewport: { width: 1500, height: 700 }, deviceScaleFactor: 2 })).newPage();
  await paper.setContent(`<body style="background:#fff;color:#000;font:30px Arial;padding:50px"><h2>SAMPLE CONTRIBUTION SHEET - FICTIONAL</h2><p>Reference number: E2E-SHEET-1</p>
    <table style="border-collapse:separate;border-spacing:40px 14px"><tr><td>Membership Number</td><td>Share Capital</td><td>Regular Thrift</td><td>Total</td></tr><tr><td>DEMO-0004</td><td>450</td><td>2250</td><td>2700</td></tr></table></body>`);
  const accounts = await as(browser, "accounts");
  await accounts.goto("/admin/documents");
  await accounts.getByLabel("Document category").selectOption("financial");
  await accounts.getByLabel(/Scans \(PDF/).setInputFiles(file("fictional-sheet.png", "image/png", await paper.screenshot()));
  await accounts.getByRole("button", { name: "Upload" }).click();
  await accounts.getByRole("listitem").filter({ hasText: "fictional-sheet.png" }).getByRole("link").click();
  await accounts.waitForURL(/documents\/DOC-/);
  const url = accounts.url();
  const panel = accounts.getByTestId("document-voucher");
  await expect(panel.getByLabel(/^Rows/)).toHaveValue(/,DEMO-0004,,450,2250,,,,,2700/);
  await panel.getByLabel("Transaction type").selectOption("contribution");
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  await panel.getByLabel("Transaction date").fill(yesterday);
  await panel.getByLabel("Source reference").fill("E2E-SHEET-1");
  await panel.getByRole("button", { name: "Send for approval" }).click();
  await expect(accounts.getByRole("alert").filter({ hasText: /compared every row/ })).toBeVisible();
  await panel.getByRole("checkbox").check();
  await panel.getByLabel("Transaction date").fill(yesterday);
  await panel.getByLabel("Source reference").fill("E2E-SHEET-1");
  await panel.getByLabel("Transaction type").selectOption("contribution");
  await panel.getByRole("button", { name: "Send for approval" }).click();
  await accounts.waitForURL(/admin\/posting\//);
  const voucher = accounts.url();
  const officer = await as(browser, "manager");
  await officer.goto(voucher);
  await officer.getByRole("button", { name: /Approve/ }).click();
  await expect(officer.locator("main")).toContainText("Posted");
  const owner = await as(browser, "DEMO-0004");
  await owner.goto("/member/transactions");
  await expect(owner.locator("main")).toContainText("₹2,250");
  await accounts.goto(url);
  await expect(accounts.getByTestId("document-voucher")).toContainText("Posted");
});

test("homepage photographs are private until an officer chooses them, then play with a pause control", async ({ browser }) => {
  test.setTimeout(240_000); // Eight screen sizes; slower when the whole suite runs.
  const editor = await as(browser, "content");
  await editor.goto("/admin/home-media");
  const shot = async (colour: string) => { const p = await editor.context().newPage(); await p.setViewportSize({ width: 900, height: 600 }); await p.setContent(`<body style="background:${colour}">`); const b = await p.screenshot(); await p.close(); return b; };
  const one = await shot("#086b3b");
  await editor.getByLabel(/^Photographs/).setInputFiles([file("one.png", "image/png", one), file("two.png", "image/png", await shot("#a96917"))]);
  await editor.getByRole("button", { name: "Upload" }).click();
  await expect(editor.getByTestId("home-photo")).toHaveCount(2);
  await editor.getByLabel(/^Photographs/).setInputFiles([file("again.png", "image/png", one)]);
  await editor.getByRole("button", { name: "Upload" }).click();
  await expect(editor.getByText("This photograph is already in the library.")).toBeVisible();
  await expect(editor.getByTestId("home-photo")).toHaveCount(2);
  await expect(editor.getByRole("button", { name: "Save photograph" })).toHaveCount(0);
  const visitor = await (await browser.newContext({ reducedMotion: "no-preference" })).newPage();
  await visitor.goto("/");
  const panel = visitor.getByTestId("home-hero");
  // Nothing is published yet, so the approved photographs that ship with the site are shown.
  await expect(panel).toHaveAttribute("data-media", "photos");
  await expect(panel.locator("img.slide-on")).toHaveAttribute("src", "/images/society/society-1.webp");
  await editor.goto("/admin/home-media");
  await expect(editor.getByTestId("home-status")).toContainText("built into the website");
  await expect(editor.getByTestId("home-status")).toContainText("none is published");
  const officer = await as(browser, "manager");
  await officer.goto("/admin/home-media");
  await officer.getByLabel("These photographs are cleared for public display").check();
  await officer.getByRole("button", { name: "Publish all that are not sensitive" }).click();
  await expect(officer.getByText("2 shown")).toBeVisible();
  await officer.getByLabel("Seconds per photograph").fill("4");
  const saved = officer.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/admin/home-media"));
  await officer.getByRole("button", { name: "Save homepage mode" }).click();
  await (await saved).finished();
  await officer.goto("/admin/home-media");
  await expect(officer.getByLabel("Seconds per photograph")).toHaveValue("4");
  await officer.goto("/admin/home-media/preview");
  await expect(officer.getByTestId("home-hero")).toHaveAttribute("data-media", "photos");
  await visitor.reload();
  const stage = visitor.getByTestId("photo-sequence");
  await expect(stage.locator("img.slide-on")).toHaveAttribute("data-slide", "0");
  await expect(stage.locator("img.slide-on")).toHaveAttribute("data-slide", "1", { timeout: 12_000 });
  await visitor.getByRole("button", { name: "Pause animation" }).click();
  await expect(stage).toHaveAttribute("data-paused", "true");
  const hidden = await visitor.request.get("/api/home-media/00000000-0000-0000-0000-000000000000");
  expect(hidden.status()).toBe(404);
  // The headline and both buttons fit in the first screen at every supported width.
  for (const [width, height] of [[320, 700], [390, 844], [768, 1024], [1024, 700], [1176, 700], [1280, 720], [1440, 900], [1920, 1080]]) {
    await visitor.setViewportSize({ width, height });
    await visitor.goto("/");
    for (const name of ["Access My Account", "Explore Services"]) await expect(panel.getByRole("link", { name }), `${name} at ${width}x${height}`).toBeInViewport({ ratio: 1 });
    await expect(panel.locator("h1")).toBeInViewport({ ratio: 1 });
    expect(await visitor.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await visitor.context().addCookies([{ name: "lang", value: "te", url: visitor.url() }]);
  for (const width of [320, 1440]) {
    await visitor.setViewportSize({ width, height: 800 });
    await visitor.goto("/");
    await expect(panel.getByTestId("hero-word")).toContainText("సొసైటీ");
    await expect(panel.getByRole("link").first()).toBeInViewport({ ratio: 1 });
    expect(await visitor.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await officer.goto("/admin/home-media");
  await expect(officer.getByTestId("home-status")).toContainText("Animated photographs");
});

test("home shows nine services and the directory keeps every route", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#services").getByTestId("service-tile")).toHaveCount(9);
  await page.getByRole("link", { name: "View All Services" }).click();
  await expect(page).toHaveURL(/\/services$/);
  const links = await page.getByTestId("service-tile").evaluateAll((els) => els.map((e) => (e.closest("a") ?? e.querySelector("a"))!.getAttribute("href")!));
  for (const href of new Set(links.map((h) => h.split("#")[0]))) expect((await page.request.get(href)).status(), href).toBe(200);
});

test("three languages: interface, explanations and glossary", async ({ page }) => {
  await signIn(page, "DEMO-0001");
  await page.goto("/member/dashboard");
  const balances = () => page.locator("main").innerText().then((s) => s.match(/₹[\d,.]+/g));
  const before = await balances();
  const tip = page.getByTestId("term-shareCapital").first();
  await tip.click();
  const open = page.locator(".tip:popover-open");
  await expect(open).toBeVisible();
  // The choices must be readable inside a navy card too.
  await expect(open.getByRole("button", { name: "తెలుగు" })).toHaveCSS("color", "rgb(23, 35, 52)");
  const url = page.url();
  for (const [name, text] of [["తెలుగు", /[\u0C00-\u0C7F]{4}/], ["हिन्दी", /[\u0900-\u097F]{4}/]] as const) {
    await open.getByRole("button", { name }).click();
    await expect(open).toContainText(text);
  }
  expect(page.url()).toBe(url);
  await expect(page.locator("html")).toHaveAttribute("lang", "en"); // the explanation language is separate from the page
  await page.keyboard.press("Escape");
  await expect(open).toHaveCount(0);
  await switchLang(page, "हिन्दी");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  expect(await balances()).toEqual(before); // language never changes a figure
  await page.goto("/faq#glossary");
  await expect(page.getByTestId("glossary")).toContainText(/[\u0900-\u097F]{4}/);
});

test("no sideways scrolling at any supported width in any language", async ({ page, context }) => {
  test.setTimeout(240_000);
  for (const lang of ["en", "te", "hi"]) {
    await context.addCookies([{ name: "lang", value: lang, url: "http://localhost:3200" }]);
    for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ["/", "/services", "/loan-schemes", "/faq", "/member/login"]) {
        await page.goto(path);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${lang} ${width} ${path}`).toBeLessThanOrEqual(0);
      }
    }
  }
});

test("a recovery is prepared, approved by another officer, reaches the member and can be reversed", async ({ browser }) => {
  const accounts = await as(browser, "accounts");
  await accounts.goto("/admin/posting");
  await accounts.getByText("Prepare a transaction or recovery batch").click();
  await accounts.getByLabel("Type", { exact: true }).selectOption("contribution");
  await accounts.getByLabel("Source or batch reference").fill("E2E-POST-1");
  await accounts.getByLabel("Description").fill("Counter deposit for posting test");
  await accounts.getByLabel(/Or type rows/).fill("Membership Number,Regular Thrift\nDEMO-0001,1234.56");
  await accounts.getByRole("button", { name: "Check without saving" }).click();
  await expect(accounts.getByRole("status")).toContainText("Nothing has been saved");
  await accounts.getByRole("button", { name: "Send for approval" }).click();
  await expect(accounts.getByRole("heading", { level: 1 })).toHaveText(/VCH-/);
  await expect(accounts.getByRole("button", { name: "Approve and post" })).toHaveCount(0);
  const url = accounts.url();
  const member = await as(browser, "DEMO-0001");
  await member.goto("/member/transactions");
  await expect(member.getByText("Counter deposit for posting test")).toHaveCount(0);
  const manager = await as(browser, "manager");
  await manager.goto(url);
  await manager.getByRole("button", { name: "Approve and post" }).click();
  await expect(manager.getByText("Posted", { exact: true })).toBeVisible();
  await member.goto("/member/transactions");
  await expect(member.getByText("Counter deposit for posting test").filter({ visible: true }).first()).toBeVisible();
  await accounts.goto(url);
  await accounts.getByLabel("Reason for reversal").fill("Deposited to the wrong member");
  await accounts.getByRole("button", { name: "Request reversal" }).click();
  await expect(accounts.getByText(/Reversal voucher: VCH-/)).toBeVisible();
});

test("claim to payment to member history, with books, reconciliation and exports", async ({ browser }) => {
  test.setTimeout(150_000);
  const [member, staff, manager, accounts] = [await as(browser, "DEMO-0001"), await as(browser, "staff"), await as(browser, "manager"), await as(browser, "accounts")];
  await member.goto("/member/claims");
  await member.getByText("New claim", { exact: true }).click();
  await member.getByLabel("Details").fill("Test welfare claim for medical help");
  await member.getByLabel("Amount requested (₹)").fill("2000");
  await member.getByRole("button", { name: "Submit claim" }).click();
  await said(member, /submitted/);
  const ref = (await member.getByRole("status").first().innerText()).match(/CLM-\d+/)![0];

  // The books start empty; the manager enters accounts and accounts proposes the mapping.
  await manager.goto("/admin/accounting");
  for (const [code, name, type, money] of [["T-BANK", "Test bank", "Asset", "Bank"], ["T-WEL", "Test welfare expense", "Expense", "Neither"]]) {
    await manager.getByText("Add a ledger account").click();
    await manager.getByLabel("Code", { exact: true }).fill(code); await manager.getByLabel("Name", { exact: true }).fill(name);
    await manager.getByLabel("Type").selectOption({ label: type }); await manager.getByLabel("Cash or bank").selectOption({ label: money });
    await manager.getByRole("button", { name: "Save" }).click();
    await expect(manager.locator("main")).toContainText(name);
    await manager.reload();
  }
  await accounts.goto("/admin/accounting");
  await accounts.getByText("Propose a mapping").click();
  await accounts.getByLabel("Transaction").selectOption({ label: "claim payment" });
  await accounts.getByLabel("Debit account").selectOption({ label: "T-WEL Test welfare expense" });
  await accounts.getByLabel("Credit account").selectOption({ label: "T-BANK Test bank" });
  await accounts.getByRole("button", { name: "Propose" }).click();
  await said(accounts, /Another officer/);
  await manager.reload();
  await manager.getByRole("button", { name: "Approve" }).first().click();
  await expect(manager.locator("main")).toContainText("Approved");

  const card = (page: Page) => page.locator("tr", { hasText: ref });
  await staff.goto("/admin/claims");
  await card(staff).getByRole("button", { name: "Verify" }).click();
  await expect(card(staff)).toContainText("Verified");
  await manager.goto("/admin/claims");
  await card(manager).getByLabel("Sanctioned amount (₹)").fill("1500");
  await card(manager).getByRole("button", { name: "Sanction" }).click();
  await expect(card(manager)).toContainText("Approved");
  await accounts.goto("/admin/claims");
  await card(accounts).getByLabel("Payment reference").fill("E2E-CLAIM-1");
  await card(accounts).getByRole("button", { name: "Record payment" }).click();
  await expect(card(accounts)).toContainText("Pending approval");
  await manager.goto("/admin/claims");
  await card(manager).getByRole("link", { name: /VCH-/ }).click();
  await manager.getByRole("button", { name: /Approve/ }).click();
  await status(manager, "Posted");

  await member.reload();
  await expect(member.locator("main")).toContainText("Paid");
  await member.goto("/member/transactions");
  await expect(member.locator("main")).toContainText("Claim payment");

  await manager.goto("/admin/books?report=trial_balance");
  await expect(manager.locator("main")).toContainText("Test welfare expense");
  for (const format of ["pdf", "xlsx", "csv"]) expect((await manager.request.get(`/api/export/books?report=trial_balance&format=${format}`)).status()).toBe(200);
  expect((await member.request.get("/api/export/books?report=trial_balance&format=csv")).status()).toBe(401);

  await accounts.goto("/admin/reconciliation");
  await accounts.getByText("Import a bank statement").click();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  await accounts.getByLabel("Statement name").fill("E2E statement");
  await accounts.getByLabel("CSV or Excel file").setInputFiles(file("s.csv", "text/csv", Buffer.from(`Date,Description,Reference,Amount\n${today},Cheque paid,E2E-CLAIM-1,-1500.00\n`)));
  await accounts.getByRole("button", { name: "Import" }).click();
  await expect(accounts.locator("main")).toContainText("same reference");
  await accounts.getByRole("button", { name: "Match", exact: true }).click();
  await expect(accounts.locator("main")).toContainText("No unmatched statement lines.");
  await manager.goto("/admin/dashboard");
  await expect(manager.getByTestId("finance-metrics")).toContainText("Welfare paid");
  await expect(manager.getByTestId("finance-metrics")).toContainText("1,500");
  for (const path of ["/admin/rules", "/admin/sureties"]) { await manager.goto(path); await expect(manager.locator("main h1")).toBeVisible(); }
});

test("an administrator can reset a forgotten password once, without revealing which addresses exist", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/admin/login");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  const answer = page.getByRole("status");
  await page.getByLabel("Registered email").fill("nobody@example.org");
  await page.getByRole("button", { name: "Send reset link" }).click();
  const unknown = await answer.innerText();
  const { readFileSync, rmSync } = await import("node:fs");
  rmSync("/tmp/hydcoop-outbox.txt", { force: true });
  await page.goto("/admin/forgot");
  await page.getByLabel("Registered email").fill("content@demo.invalid");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(answer).toHaveText(unknown);
  const link = readFileSync("/tmp/hydcoop-outbox.txt", "utf8").trim().split(" ")[1];
  await page.goto(link);
  await page.getByLabel("New password", { exact: true }).fill("Changed@Recovery1");
  await page.getByLabel("Confirm new password").fill("Changed@Recovery1");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page).toHaveURL(/admin\/login\?reset=done/);
  await page.getByLabel("Email or username").fill("content");
  await page.getByLabel("Password", { exact: true }).fill("Changed@Recovery1");
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL(/admin\/(dashboard|mfa)/);
  const again = await (await browser.newContext()).newPage();
  await again.goto(link);
  await again.getByLabel("New password", { exact: true }).fill("Changed@Recovery2");
  await again.getByLabel("Confirm new password").fill("Changed@Recovery2");
  await again.getByRole("button", { name: "Change password" }).click();
  await expect(again.getByRole("alert").first()).toContainText("not valid or has expired");
});

test("officer screens read in Telugu and Hindi without sideways scrolling on a phone", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const page = await context.newPage();
  await signIn(page, "manager");
  for (const [lang, claims, books] of [["te", "సంక్షేమ, పదవీ విరమణ క్లెయిమ్‌లు", "బ్యాంక్ రికన్సిలియేషన్"], ["hi", "कल्याण और सेवानिवृत्ति दावे", "बैंक मिलान"]]) {
    await context.addCookies([{ name: "lang", value: lang, url: "http://localhost:3200" }]);
    for (const [path, heading] of [["/admin/claims", claims], ["/admin/reconciliation", books], ["/admin/accounting", ""], ["/admin/rules", ""], ["/admin/imports", ""], ["/admin/members", ""]]) {
      await page.goto(path);
      if (heading) await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
      else await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(/^[A-Za-z ,&-]+$/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${lang} ${path}`).toBeLessThanOrEqual(0);
    }
  }
});
