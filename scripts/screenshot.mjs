// node scripts/screenshot.mjs <baseUrl> <path> <out.jpg> [width] [--full] [--as=<employee code or admin username>]
import { chromium } from "@playwright/test";

const [base, path, out, width = "1440", ...flags] = process.argv.slice(2);
const as = flags.find((f) => f.startsWith("--as="))?.slice(5);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(width) < 800 ? 844 : 900 }, reducedMotion: "reduce" });
if (as) {
  const admin = /^[a-z]+$/.test(as);
  await page.goto(`${base}/${admin ? "admin" : "member"}/login`);
  await page.getByLabel(admin ? "Email or username" : "Employee Code", { exact: true }).fill(as);
  await page.getByLabel("Password", { exact: true }).fill(`Password@${as}`);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await page.waitForURL(/dashboard/);
}
await page.goto(base + path, { waitUntil: "networkidle" });
if (flags.includes("--full")) {
  // Scroll once so lazy images below the fold are requested.
  for (let y = 0; y < await page.evaluate(() => document.body.scrollHeight); y += 600) { await page.mouse.wheel(0, 600); await page.waitForTimeout(80); }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForLoadState("networkidle");
}
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
if (overflow > 0) console.log("HORIZONTAL OVERFLOW", overflow, path, width);
await page.screenshot({ path: out, fullPage: flags.includes("--full"), type: "jpeg", quality: 72 });
await browser.close();
