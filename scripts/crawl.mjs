// Signs in as each demo role, follows every internal link and reports failures and sideways overflow.
import { chromium } from "playwright";
const BASE = process.env.BASE_URL || "http://localhost:3100";
const browser = await chromium.launch();
async function signIn(page, who) {
  const admin = !who.startsWith("DEMO");
  await page.goto(`${BASE}/${admin ? "admin" : "member"}/login`);
  await page.locator('input[name="identifier"]').fill(who);
  await page.getByRole("button", { name: "Send one-time code" }).click();
  await page.getByTestId("demo-code").waitFor();
  await page.locator('input[name="code"]').fill(await page.getByTestId("demo-code").innerText());
  await page.getByRole("button", { name: "Verify and continue" }).click();
  await page.waitForURL(/dashboard/);
}
let total = 0; const bad = [];
for (const who of ["public", "DEMO-0001", "DEMO-0004", "staff", "accounts", "manager", "content", "committee", "admin"]) {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (who !== "public") await signIn(page, who);
  const queue = [who === "public" ? "/" : new URL(page.url()).pathname], seen = new Set(queue);
  while (queue.length && seen.size < 160) {
    const path = queue.shift();
    errors.length = 0;
    if (path.startsWith("/api/")) {
      const r = await context.request.get(BASE + path); total++;
      if (!r.ok()) bad.push(`${who} ${path} ${r.status()}`);
      continue;
    }
    const res = await page.goto(BASE + path, { waitUntil: "load" }); total++;
    const text = await page.locator("body").innerText();
    if (!res || res.status() >= 400 || /Something went wrong|could not be completed|Application error/i.test(text)) bad.push(`${who} ${path} ${res?.status()}`);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 1) bad.push(`${who} ${path} overflows by ${over}px`);
    if (errors.length) bad.push(`${who} ${path} ${errors[0]}`);
    for (const href of await page.locator("a[href]").evaluateAll((a) => a.map((x) => x.getAttribute("href")))) {
      if (!href || !/^[/?]/.test(href)) continue;
      const u = new URL(href, BASE + path);
      // One visit per page shape is enough; query strings only matter for member tabs.
      const next = u.pathname + (u.searchParams.has("tab") || u.pathname.startsWith("/api/") ? u.search : "");
      if (!seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  console.log(who, "visited", seen.size);
  await context.close();
}
await browser.close();
console.log(`${total} requests, ${bad.length} problem(s)`); bad.slice(0, 40).forEach((b) => console.log(" ", b));
process.exit(bad.length ? 1 : 0);
