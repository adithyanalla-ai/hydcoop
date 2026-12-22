import { chromium } from "@playwright/test";
const B = process.env.BASE || "http://localhost:3100";
const browser = await chromium.launch();
const problems = [];
async function login(page, path, id) {
  await page.goto(B + path); await page.fill('input[name="identifier"]', id); await page.click("main form button");
  await page.getByTestId("demo-code").waitFor();
  await page.fill('input[name="code"]', (await page.getByTestId("demo-code").innerText()).trim());
  await page.click("main form button[aria-busy]"); await page.waitForURL(/\/(member|staff$|cms|management)/);
}
const PUBLIC = ["/", "/about", "/history", "/membership", "/leadership", "/leadership/ld-0", "/directors", "/committee", "/former-committees", "/loan-schemes", "/savings", "/welfare", "/activities", "/activities/ac1", "/gallery", "/notices", "/notices/nt1", "/transparency", "/downloads", "/faq", "/contact", "/privacy", "/login", "/activate", "/staff-login"];
const MEMBER = ["/member", "/member/profile", "/member/nominees", "/member/loans", "/member/loans/l1", "/member/loans/apply", "/member/loans/calculator", "/member/loans/applications/DEMO-APP-0001", "/member/savings", "/member/savings/thrift", "/member/deductions", "/member/surety", "/member/services", "/member/services/new?category=Address%20correction", "/member/services/DEMO-SR-0001", "/member/welfare", "/member/statements", "/member/id-card", "/member/retirement", "/member/announcements", "/member/notifications", "/member/help", "/member/settings", "/member/verify"];
const OPS = { manager: ["/staff", "/staff/members", "/staff/members/m1", "/staff/requests", "/staff/loans", "/staff/demand", "/staff/imports", "/staff/reports", "/staff/tasks", "/management", "/management/audit", "/cms"], staff: ["/staff/correspondence", "/staff/directory"], content: ["/cms", "/cms/new", "/cms/ld-0"], admin: ["/management/access"] };
const links = new Set();
for (const width of [320, 390, 768, 1366]) {
  const run = async (name, paths, auth) => {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => problems.push(`${width} ${page.url()} JS ${e.message}`));
    page.on("console", (m) => m.type() === "error" && problems.push(`${width} ${page.url()} console ${m.text().slice(0, 200)}`));
    if (auth) await login(page, auth[0], auth[1]);
    for (const p of paths) {
      const r = await page.goto(B + p, { waitUntil: "networkidle" });
      if (r.status() >= 400) problems.push(`${width} ${p} HTTP ${r.status()}`);
      const over = await page.evaluate(() => { const W = document.documentElement.clientWidth; if (document.documentElement.scrollWidth <= W) return null; return [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > W + 1 && e.getClientRects().length).slice(0, 3).map((e) => e.tagName + "." + String(e.className).slice(0, 60)); });
      if (over) problems.push(`${width} ${p} horizontal overflow ${over.join(" | ")}`);
      if (width === 1366) for (const h of await page.$$eval("main a[href^='/'], header a[href^='/'], footer a[href^='/']", (a) => a.map((x) => x.getAttribute("href")))) links.add(`${name}|${h}`);
      if (width === 390 || width === 1366) await page.screenshot({ path: `/tmp/shots/${width}${p.replace(/[/?=%]/g, "_")}.png`, fullPage: true });
    }
    if (width === 1366) for (const l of [...links].filter((x) => x.startsWith(name + "|"))) {
      const href = l.split("|")[1]; const res = await ctx.request.get(B + href);
      if (res.status() >= 400) problems.push(`dead link ${href} (${name}) ${res.status()}`);
    }
    await ctx.close();
  };
  await run("public", PUBLIC);
  await run("member", MEMBER, ["/login", "DEMO-0001"]);
  for (const [u, paths] of Object.entries(OPS)) await run(u, paths, ["/staff-login", u]);
}
console.log([...new Set(problems)].join("\n") || "no problems", "\nlinks checked:", links.size);
await browser.close();
