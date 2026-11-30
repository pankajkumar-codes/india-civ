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
    // Any console error fails the run. The site loads nothing external at runtime today; if that
    // changes, list known-harmless messages here with a comment saying why.
    const IGNORE = [];
    page.on("console", (m) => { if (m.type() === "error" && !IGNORE.some((r) => r.test(m.text()))) errors.push(`[${vp.name}] console: ${m.text()}`); });
    page.on("requestfailed", (r) => { if (r.url().startsWith(url)) errors.push(`[${vp.name}] request failed: ${r.url()}`); });

    await page.goto(url, { waitUntil: "load" });
    const map = page.locator("#map");
    await map.waitFor({ state: "visible", timeout: 30_000 });
    const box = await map.boundingBox();
    check(!!box && box.width > 100 && box.height > 100, `${vp.name}: map canvas has a size (${box ? `${Math.round(box.width)}x${Math.round(box.height)}` : "none"})`);
    // The map must actually be painted, terrain included: a full render samples ~110 distinct colours,
    // overlays without the terrain layer 19-41, a blank canvas 1. Require at least 60.
    const colours = await page.waitForFunction(() => {
      const src = document.getElementById("map");
      const c = document.createElement("canvas"); c.width = 64; c.height = 64;
      const g = c.getContext("2d"); g.drawImage(src, 0, 0, 64, 64);
      const d = g.getImageData(0, 0, 64, 64).data, seen = new Set();
      for (let i = 0; i < d.length; i += 4 * 7) seen.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`);
      return seen.size >= 60 ? seen.size : false;
    }, null, { timeout: 20_000, polling: 250 }).then((h) => h.jsonValue(), async (e) => {
      const n = await page.evaluate(() => {
        try {
          const c = document.createElement("canvas"); c.width = 64; c.height = 64;
          const g = c.getContext("2d"); g.drawImage(document.getElementById("map"), 0, 0, 64, 64);
          const d = g.getImageData(0, 0, 64, 64).data, seen = new Set();
          for (let i = 0; i < d.length; i += 4 * 7) seen.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`);
          return seen.size;
        } catch (err) { return `error: ${err.message}`; }
      }).catch((err) => `error: ${err.message}`);
      console.log(`  paint check did not reach 60 colours: ${e.message.split("\n")[0]}; last sample: ${n}`);
      return typeof n === "number" ? n : 0;
    });
    check(colours >= 60, `${vp.name}: map is painted (${colours} distinct colours sampled)`);

    // close the intro card if shown (the Explore button), then wait for it to fade out
    const explore = page.locator("#btnExplore");
    const introShown = await page.evaluate(() => { const i = document.getElementById("intro"); return !!i && getComputedStyle(i).display !== "none"; });
    if (introShown && await explore.waitFor({ state: "visible", timeout: 15_000 }).then(() => true, () => false)) await explore.click();
    await page.waitForFunction(() => { const i = document.getElementById("intro"); return !i || getComputedStyle(i).display === "none"; }, null, { timeout: 10_000 });
    if (vp.isMobile) await page.tap("#btnSearch"); // phones show a search icon that expands the field
    await page.fill("#search", "Mumbai");
    await page.waitForSelector(".res", { timeout: 10_000 });
    await page.press("#search", "Enter");
    const panel = page.locator("#panel");
    await panel.waitFor({ state: "visible", timeout: 10_000 }).catch(() => {});
    const text = (await panel.isVisible()) ? await panel.innerText() : "";
    check(/Mumbai/i.test(text), `${vp.name}: search "Mumbai" opens the city panel`);
    if (!vp.isMobile) {
      // election history: a shared link opens the year, and the legend's next button steps to the following election
      await page.goto("about:blank"); await page.goto(url + "#lens=elhist:ls&ey=1977", { waitUntil: "load" });
      const legend = page.locator("#legend");
      await page.waitForFunction(() => /Lok Sabha 1977/.test(document.getElementById("legend")?.innerText ?? ""), null, { timeout: 30_000 }).catch(() => {});
      const t77 = await legend.innerText().catch(() => "");
      check(/Lok Sabha 1977/.test(t77), `${vp.name}: election link opens "Lok Sabha 1977" (${t77.split("\n")[0]})`);
      await page.click("#legend .ly-step[data-d='1']").catch(() => {});
      // wait for the legend title itself: the year label can switch a frame before the title re-renders
      await page.waitForFunction(() => /Lok Sabha 1980/.test(document.getElementById("legend")?.innerText ?? ""), null, { timeout: 10_000 }).catch(() => {});
      check(/Lok Sabha 1980/.test(await legend.innerText()), `${vp.name}: year picker steps to the 1980 election`);
    }
    await ctx.close();
  }
  // Reduced motion (e.g. Windows "Animation effects" off): the animated units layer starts unticked, and ticking it
  // must still move the trains. Then "Reset to default" must put every layer back the way the page opened.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[reduced-motion] ${e.message}`));
    await page.goto(url + "#x=-955&y=405&z=3", { waitUntil: "load" });
    const loadGone = await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).then(() => true, () => false);
    check(loadGone, "reduced motion: loading screen clears on a still map");
    const layerState = () => page.$$eval("input[data-layer]", (els) => els.map((i) => `${i.dataset.layer}:${i.checked}`).join(","));
    const defaults = await layerState();
    const units = page.locator("input[data-layer=units]");
    check(!(await units.isChecked()), "reduced motion: animated units start unticked");
    await page.click("#btnLayers"); await units.check();
    await page.mouse.move(4, 25); // leave the map so no hex tooltip changes the frame
    await page.click("#btnLayers"); // close the panel so it does not cover the trains
    await page.waitForTimeout(500);
    const frame = () => page.evaluate(() => {
      const c = document.createElement("canvas"); c.width = 160; c.height = 100;
      const g = c.getContext("2d"); g.drawImage(document.getElementById("map"), 0, 0, 160, 100);
      return Array.from(g.getImageData(0, 0, 160, 100).data);
    });
    const a = await frame(); await page.waitForTimeout(1000); const b = await frame();
    let diff = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) diff++;
    check(diff > 0, `reduced motion: ticked units move (${diff} pixels changed in 1 s)`);
    await page.click("#btnLayers");
    await page.locator("input[data-layer=grid]").check();
    await page.click("#layersReset");
    check((await layerState()) === defaults, "Reset to default restores the opening layers");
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
