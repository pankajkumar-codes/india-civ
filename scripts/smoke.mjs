// CI smoke test: serve dist-web, open the site in headless Chromium, check it boots without
// errors and that search opens a city panel. Usage: npm run build:web && node scripts/smoke.mjs
import { chromium } from "playwright";
import { preview } from "vite";

const server = await preview({ build: { outDir: "dist-web" }, preview: { port: 4173, strictPort: true } });
const url = "http://localhost:4173/";
const errors = [];
const browser = await chromium.launch();
let failed = false;
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"} ${msg}`); if (!ok) failed = true; };

try {
  for (const vp of [{ name: "desktop", width: 1440, height: 900 }, { name: "mobile", width: 390, height: 844, isMobile: true, hasTouch: true }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[${vp.name}] ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`[${vp.name}] console: ${m.text()}`); });
    page.on("requestfailed", (r) => { if (r.url().startsWith(url)) errors.push(`[${vp.name}] request failed: ${r.url()}`); });

    await page.goto(url, { waitUntil: "load" });
    const map = page.locator("#map");
    await map.waitFor({ state: "visible", timeout: 30_000 });
    const box = await map.boundingBox();
    check(!!box && box.width > 100 && box.height > 100, `${vp.name}: map canvas is drawn (${box ? `${Math.round(box.width)}x${Math.round(box.height)}` : "none"})`);

    // close the intro card if shown (the Explore button), then wait for it to fade out
    const explore = page.locator("#btnExplore");
    if (await explore.waitFor({ state: "visible", timeout: 15_000 }).then(() => true, () => false)) await explore.click();
    await page.waitForFunction(() => { const i = document.getElementById("intro"); return !i || getComputedStyle(i).display === "none"; }, null, { timeout: 10_000 });
    if (vp.isMobile) await page.tap("#btnSearch"); // phones show a search icon that expands the field
    await page.fill("#search", "Mumbai");
    await page.waitForSelector(".res", { timeout: 10_000 });
    await page.press("#search", "Enter");
    const panel = page.locator("#panel");
    await panel.waitFor({ state: "visible", timeout: 10_000 }).catch(() => {});
    const text = (await panel.isVisible()) ? await panel.innerText() : "";
    check(/Mumbai/i.test(text), `${vp.name}: search "Mumbai" opens the city panel`);
    await ctx.close();
  }
} catch (e) {
  check(false, `smoke run crashed: ${e.message}`);
} finally {
  await browser.close();
  server.httpServer.close();
}

check(errors.length === 0, `no page errors (${errors.length})`);
for (const e of errors) console.log("  " + e);
process.exit(failed ? 1 : 0);
