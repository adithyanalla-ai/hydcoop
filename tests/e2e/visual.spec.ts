import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { layoutFaults } from "./overlap";

// Every public and signed-in page, checked for text that collides, spills or breaks mid-word.
// Uses the second demonstration server, whose data no other journey changes.
const BASE = "http://localhost:3203";
const source = readFileSync("tests/e2e/audit.spec.ts", "utf8");
const list = (name: string): string[] => JSON.parse("[" + source.match(new RegExp(`const ${name} = \\[(.*?)\\];`))![1] + "]");
const WIDTHS = [320, 360, 375, 390, 393, 412, 414, 430, 480, 768, 1024, 1280, 1440, 1920];
const LANGS = ["en", "te", "hi"];
test.use({ baseURL: BASE });
test.describe.configure({ timeout: 600_000 });

async function signIn(page: Page, id: string, path: string) {
  await page.goto(path);
  await page.locator('input[name="identifier"]').fill(id);
  await page.locator('input[name="password"]').fill(`Password@${id}`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/dashboard/);
}
const lang = (page: Page, value: string) => page.context().addCookies([{ name: "lang", value, url: BASE }]);
async function scan(page: Page, paths: string[], sizes = WIDTHS.map((w) => [w, 800])) {
  const bad: string[] = [];
  for (const l of LANGS) {
    await lang(page, l);
    for (const path of paths) {
      await page.goto(path);
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        for (const fault of await layoutFaults(page)) bad.push(`${l} ${width}x${height} ${path}: ${fault}`);
      }
    }
  }
  return bad;
}
const LANDSCAPE = [[640, 360], [740, 360], [932, 430]];

test("visual: public pages at every width and in landscape", async ({ page }) => {
  expect(await scan(page, list("PUBLIC"))).toEqual([]);
  expect(await scan(page, ["/", "/services", "/board", "/member/login"], LANDSCAPE)).toEqual([]);
});
test("visual: member portal", async ({ page }) => {
  await signIn(page, "EMP-D5200", "/member/login");
  expect(await scan(page, list("MEMBER"))).toEqual([]);
});
test("visual: administrator portal", async ({ page }) => {
  await signIn(page, "manager", "/admin/login");
  expect(await scan(page, list("ADMIN"))).toEqual([]);
});

test("visual: a long section title and its side link never share a line they do not fit", async ({ page }) => {
  for (const l of LANGS) {
    await lang(page, l);
    for (const width of [320, 360, 393, 430]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const head = page.getByTestId("section-head").filter({ has: page.locator('a[href="/transparency"]') });
      const title = (await head.locator("h2").boundingBox())!, link = (await head.locator("a").boundingBox())!;
      expect(link.y, `${l} ${width}`).toBeGreaterThanOrEqual(title.y + title.height - 1);
      expect(link.x + link.width, `${l} ${width}`).toBeLessThanOrEqual(width);
    }
  }
});

test("visual: the home page keeps the requested order on phones", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const at = async (text: string) => (await page.getByRole("heading", { name: text, exact: true }).boundingBox())!.y;
  const order = [await at("Quick digital services"), await at("About the Society"), await at("Member resources and official documents"), await at("Loans, savings and thrift"), await at("Member assistance")];
  expect(order).toEqual([...order].sort((a, b) => a - b));
});

test("visual: open menus fit the longest translated labels", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const l of LANGS) {
    await lang(page, l);
    await page.goto("/");
    await page.locator("header button[aria-haspopup], header button[popovertarget], header button").filter({ visible: true }).last().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    for (const group of await page.getByRole("dialog").locator("summary").all()) await group.click();
    expect(await layoutFaults(page), l).toEqual([]);
  }
  await lang(page, "en");
  await signIn(page, "EMP-D5200", "/member/login");
  for (const l of LANGS) {
    await lang(page, l);
    await page.goto("/member/dashboard");
    await page.locator("nav button").filter({ visible: true }).last().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await layoutFaults(page), l).toEqual([]);
  }
});

test("visual: the photographs change on a phone without moving the headline", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const stage = page.getByTestId("photo-sequence"), headline = page.locator("h1");
  await expect(stage.locator("img.slide-on")).toHaveAttribute("data-slide", "0");
  const before = (await headline.boundingBox())!;
  for (const slide of ["1", "2"]) {
    await expect(stage.locator("img.slide-on")).toHaveAttribute("data-slide", slide, { timeout: 12_000 });
    const now = (await headline.boundingBox())!;
    expect([now.y, now.height]).toEqual([before.y, before.height]);
    for (const name of ["Access My Account", "Explore Services"]) await expect(page.getByTestId("home-hero").getByRole("link", { name })).toBeVisible();
  }
});
