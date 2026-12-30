import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const signIn = async (page: Page, path: "/member/login" | "/admin/login", id: string) => {
  await page.goto(path);
  await page.locator('input[name="identifier"]').fill(id);
  await page.locator('input[name="password"]').fill(`Password@${id}`);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await page.waitForURL(/dashboard/);
};
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const language = (page: Page, value: string) => page.context().addCookies([{ name: "lang", value, url: "http://localhost:3200" }]);

const PUBLIC = ["/", "/about", "/history", "/board", "/gallery", "/membership", "/loan-schemes", "/savings", "/welfare", "/notices", "/downloads", "/contact", "/member/login", "/admin/login"];
const MEMBER = ["dashboard", "profile", "profile/corrections/new", "loans", "accounts", "accounts/share", "deductions", "transactions", "statements", "sureties", "nominees", "welfare", "retirement"].map((p) => `/member/${p}`);

for (const lang of ["en", "te", "hi"]) {
  test(`phone widths show no sideways scrolling and a one-row header (${lang})`, async ({ page }) => {
    test.setTimeout(150_000);
    await language(page, lang);
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 780 });
      for (const p of PUBLIC) {
        await page.goto(p);
        expect(await overflow(page), `${p} at ${width}`).toBeLessThanOrEqual(1);
        expect((await page.locator("header").first().boundingBox())!.height, `header on ${p} at ${width}`).toBeLessThan(72);
      }
    }
  });
  test(`member screens fit a small phone (${lang})`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 320, height: 640 });
    await signIn(page, "/member/login", "EMP-D5200");
    await language(page, lang);
    for (const p of MEMBER) { await page.goto(p); expect(await overflow(page), p).toBeLessThanOrEqual(1); }
  });
}

test("public phone menu: sections collapse, the current page is marked and it closes on a choice", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/about");
  await page.getByTestId("menu-button").click();
  const menu = page.getByRole("navigation", { name: "Mobile" });
  await expect(menu.getByRole("link", { name: "About the Society" })).toHaveAttribute("aria-current", "page");
  await expect(menu.getByRole("link", { name: "Membership", exact: true })).toBeHidden();
  await menu.getByText("Member Services").click();
  await menu.getByRole("link", { name: "Membership", exact: true }).click();
  await expect(page).toHaveURL(/membership/);
  await expect(menu).toBeHidden();
  await page.getByTestId("menu-button").click();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
});

test("an announcement is one line, can be paused and opens in full", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  const strip = page.locator("section.ticker");
  expect((await strip.boundingBox())!.height).toBeLessThan(56);
  const pause = strip.locator("button[aria-pressed]");
  if (await pause.isVisible()) { await pause.click(); await expect(pause).toHaveAttribute("aria-pressed", "true"); }
  await strip.locator("button[aria-haspopup=dialog]").first().click({ force: true });
  await expect(page.getByRole("dialog").getByRole("link", { name: "Open notice" })).toBeVisible();
});

test("home page: both actions are on screen on a short phone and in landscape", async ({ page }) => {
  for (const [width, height] of [[360, 640], [390, 844], [780, 360]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    for (const name of ["Access My Account", "Explore Services"]) {
      const box = (await page.getByRole("link", { name }).first().boundingBox())!;
      expect(box.height, name).toBeGreaterThanOrEqual(44);
      expect(box.y + box.height, `${name} at ${width}x${height}`).toBeLessThanOrEqual(height);
    }
  }
});

test("member bottom bar: five tabs, More holds the rest, hidden while typing, details on request", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await signIn(page, "/member/login", "EMP-D5200");
  const bar = page.getByRole("navigation", { name: "Bottom" });
  for (const name of ["Home", "Loans", "Finances", "Profile"]) await expect(bar.getByRole("link", { name })).toBeVisible();
  for (const target of await bar.locator(":scope > a, :scope > button").all()) expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.getByTestId("more-button").click();
  const more = page.getByRole("navigation", { name: "All pages" });
  for (const name of ["Statements", "Transaction History", "Monthly Deductions", "Surety Details", "My Nominees", "Digital Member ID", "Sign out"]) await expect(more.getByText(name)).toBeVisible();
  await more.getByRole("link", { name: "Statements" }).click();
  await expect(page).toHaveURL(/statements/);
  await expect(more).toBeHidden();

  await page.goto("/member/deductions");
  const row = page.locator("main tbody tr").first();
  const hidden = row.locator("td.extra").first();
  await expect(hidden).toBeHidden();
  await row.getByText("All details").click();
  await expect(hidden).toBeVisible();

  await page.goto("/member/profile/corrections/new");
  await page.getByText("Show fields").first().click();
  await page.locator('main fieldset input:not([type=checkbox], [type=file])').first().focus();
  await expect(bar).toBeHidden();
});

test("phone admin: drawer reaches sections and dashboard figures sit two to a row", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await signIn(page, "/admin/login", "manager");
  const [a, b] = [await page.getByTestId("stat-Total member savings").boundingBox(), await page.getByTestId("stat-Share capital").boundingBox()];
  if (a && b) expect(Math.abs(a.y - b.y)).toBeLessThan(40);
  for (const p of ["/admin/dashboard", "/admin/dashboard/transactions", "/admin/members", "/admin/approvals", "/admin/corrections", "/admin/documents", "/admin/content", "/admin/board"]) {
    await page.goto(p);
    expect(await overflow(page), p).toBeLessThanOrEqual(1);
  }
  await page.getByTestId("admin-menu").click();
  await page.getByRole("navigation", { name: "All pages" }).getByRole("link", { name: "Members", exact: true }).click();
  await expect(page).toHaveURL(/admin\/members/);
});

test("phone accessibility: no serious problems on the main screens, menus and panels", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 360, height: 780 });
  const check = async (where: string) => {
    const found = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(found.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`), where).toEqual([]);
  };
  for (const p of ["/", "/board", "/about", "/member/login"]) { await page.goto(p); await check(p); }
  await page.goto("/");
  await page.getByTestId("menu-button").click();
  await check("public menu");
  await signIn(page, "/member/login", "EMP-D5200");
  for (const p of ["/member/dashboard", "/member/loans", "/member/transactions", "/member/profile/corrections/new"]) { await page.goto(p); await check(p); }
  await page.getByTestId("more-button").click();
  await check("More sheet");
  await page.context().clearCookies();
  await signIn(page, "/admin/login", "manager");
  for (const p of ["/admin/dashboard", "/admin/members"]) { await page.goto(p); await check(p); }
});

test("the gallery shows the nine approved photographs two to a row, with a viewer", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  // The second demonstration server: no earlier journey has added gallery items to it.
  await page.goto("http://localhost:3203/gallery");
  const photos = page.locator("main ul img");
  await expect(photos).toHaveCount(9);
  const [a, b] = [await photos.nth(0).boundingBox(), await photos.nth(1).boundingBox()];
  expect(Math.abs(a!.y - b!.y)).toBeLessThan(5);
  await photos.nth(0).click();
  await expect(page.getByTestId("lightbox-image")).toBeVisible();
  await expect.poll(() => page.getByTestId("lightbox-image").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});
