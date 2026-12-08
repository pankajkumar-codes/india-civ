// Dev helper: data-layer views and per-device screenshots of dist/index.html via Playwright
// (the views scripts/shots.cjs does not cover). Usage: node scripts/shots-devices.cjs [outdir] [names...]
const { chromium, devices } = require("playwright");
const path = require("path");
const out = process.argv[2] || path.join(__dirname, "../docs/screens");
const only = process.argv.slice(3);
// software-GL performance notes from headless Chromium, not page problems
const GPU_NOISE = /GL Driver Message/;
const url = process.env.SHOT_URL || "file://" + path.join(__dirname, "../dist/index.html");

// SHOT_SERVE=http://localhost:4180/ with SHOT_URL=https://indiaciv.3yp.workers.dev/ serves a local web build under the
// live address, so links and picture captions in screenshots show the real address. Counts and reports are answered here.
async function serveLocal(target) {
  await target.route("**/*", async (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === "/e" || u.pathname === "/log") return r.fulfill({ status: 204 });
    if (!process.env.SHOT_SERVE || !r.request().url().startsWith(url.replace(/#.*$/, ""))) return r.continue();
    const res = await fetch(new URL(u.pathname + u.search, process.env.SHOT_SERVE));
    return r.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) });
  });
}

const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const DEVICE = {
  desktop: DESKTOP,
  ipad: devices["iPad (gen 7)"],
  iphone14: devices["iPhone 14"],
  land: devices["iPhone 14 landscape"],
  pixel7: devices["Pixel 7"],
  se: devices["iPhone SE"],
  phone: { viewport: { width: 390, height: 664 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};
const INDIA = "#x=0&y=-50&z=0.32";
const HIMALAYA = "#x=-380&y=-900&z=1.5"; // 3D opens at the 2D zoom, so start close in

/** Click a toolbar button; on phones it lives in the menu sheet, so open that first. */
async function tool(p, id) {
  const b = p.locator("#" + id);
  if (!(await b.isVisible())) { await p.click("#btnMenu"); await p.waitForTimeout(400); }
  await b.click();
}
async function layer(p, key) {
  await p.click("#btnLayers"); await p.waitForTimeout(300);
  await p.click(`input[data-layer=${key}]`); await p.waitForTimeout(300);
  await p.click("#btnLayers");
}
// a selection in the hash makes 3D open close in on it
const to3d = async (p) => { await tool(p, "btn3d"); await p.waitForTimeout(6000); };
const lenses = async (p) => { await p.click("#btnLenses"); };

const views = [
  // desktop data layers
  { name: "51-rail-network", hash: "#x=-400&y=-300&z=0.55" },
  { name: "52-air-routes", hash: INDIA, act: (p) => layer(p, "air") },
  // 3D drapes only the routes ticked in Layers (#72): tick highways and expressways for this one
  { name: "53-3d-rail-roads", hash: "#x=-500&y=-400&z=1.6", act: async (p) => { await layer(p, "roads"); await layer(p, "expressway"); await to3d(p); } },
  { name: "57-yield-breakdown", hash: "#sel=city:patna", act: (p) => p.click("[data-yield=food]") },
  { name: "54-3d-taj-yamuna", dev: { viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 }, query: "?debug", hash: "#x=-348&y=-573&z=1.6", act: async (p) => { await to3d(p); await p.evaluate(() => window.__hooks.flyTo(78.042, 27.175, 2.5)); await p.waitForTimeout(6000); } },
  { name: "55-3d-city-districts", dev: { viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 }, hash: "#sel=city:patna", act: to3d },
  { name: "60-lok-sabha-2024", hash: INDIA + "&lens=ls2024" },
  { name: "61-monsoon-2026", hash: INDIA + "&lens=monsoon" },
  { name: "63-mother-tongue-2011", hash: INDIA + "&lens=mothertongue" },
  { name: "64-ls-district-panel", hash: "#x=-430&y=-560&z=1.3&lens=ls2024&sel=district:up-lucknow" },
  { name: "city-yield-breakdown", dev: { viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 1 }, hash: "#sel=city:kolkata", act: (p) => p.click("[data-yield=production]") },
  // phone (1x) data layers
  { name: "50-rail-network-mobile", dev: DEVICE.phone, hash: "#x=-400&y=-300&z=0.55" },
  { name: "56-yield-breakdown-mobile", dev: DEVICE.phone, hash: "#sel=city:patna", act: (p) => p.click("[data-yield=food]") },
  { name: "3d-mobile-iphone", dev: DEVICE.iphone14, hash: HIMALAYA, act: to3d },
];
const per = {
  desktop: ["map", "city", "3d", "history", "advisors"],
  ipad: ["map", "city", "3d", "history"],
  land: ["map", "tap-city", "history", "menu"],
  pixel7: ["map", "district", "3d", "lens-picker"],
  se: ["map", "city", "3d", "history", "menu"],
  iphone14: ["intro", "hometown", "map", "city", "district", "3d", "3d-lenses", "history", "history-open", "advisors", "advisor-econ", "almanac", "compare", "rankings", "pedia", "share", "search", "menu", "layers-panel", "legend", "lens-picker", "gdp", "pop-history"],
};
const STATE = {
  map: { hash: "" },
  intro: { hash: "", intro: true }, // the opening card with its Start-here tiles (#95)
  hometown: { hash: "", hometown: true, act: async (p) => { await p.click("#htInput"); await p.keyboard.type("pune"); await p.waitForTimeout(300); } }, // #96
  city: { hash: "#x=-440&y=900&z=2.5&sel=city:bengaluru" },
  // city labels are drawn on the canvas, so there is nothing to tap by selector: open the same panel through the URL
  "tap-city": { hash: "#x=-440&y=900&z=2.5&sel=city:bengaluru" },
  district: { hash: "#x=-880&y=380&z=2.5&sel=district:mh-pune" },
  "3d": { hash: HIMALAYA, act: to3d },
  "3d-lenses": { hash: HIMALAYA, act: async (p) => { await to3d(p); await lenses(p); } },
  history: { hash: "#x=-200&y=-300&z=0.35&mode=history&year=1650" },
  "history-open": { hash: "#x=-200&y=-300&z=0.35&mode=history&year=1650", act: (p) => p.click("h4[role=button]:has-text('Chronicle')") },
  advisors: { hash: INDIA, act: async (p) => { await tool(p, "btnAdvisors"); await p.waitForTimeout(1200); } },
  "advisor-econ": { hash: INDIA + "&adv=economy", act: (p) => p.waitForTimeout(1200) },
  almanac: { hash: INDIA, act: (p) => tool(p, "btnAlmanac") },
  compare: { hash: INDIA, act: (p) => tool(p, "btnCompare") },
  rankings: { hash: INDIA, act: (p) => tool(p, "btnRank") },
  pedia: { hash: INDIA, act: (p) => tool(p, "btnPedia") },
  share: { hash: INDIA, act: async (p) => { await tool(p, "btnShare"); await p.click("#shSnap"); await p.waitForSelector("#share .sh-img"); await p.evaluate(async () => { const i = document.querySelector("#share .sh-img"); await i.decode(); i.scrollIntoView({ block: "end" }); }); } }, // scrolled to the picture's two-line phone caption (#97)
  search: { hash: INDIA, act: async (p) => { await tool(p, "btnSearch"); await p.keyboard.type("pun"); } },
  menu: { hash: INDIA, act: (p) => p.click("#btnMenu") },
  "layers-panel": { hash: INDIA, act: (p) => p.click("#btnLayers") },
  legend: { hash: "#x=0&y=-300&z=0.6&lens=language", act: (p) => p.click("#legend h5") },
  "lens-picker": { hash: INDIA, act: lenses },
  gdp: { hash: INDIA, act: async (p) => { await p.click("[data-stat=gold]"); await p.waitForSelector("#gdp .gcards"); } }, // #80
  "pop-history": { hash: INDIA, act: async (p) => { await p.click("[data-stat=pop]"); await p.waitForSelector("#chipHist .gcards"); } }, // #87
};
// advisor dashboards, opened in the app from the URL hash
const ADV = { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 };
const advWait = (p) => p.waitForTimeout(1500);
views.push({ name: "adv-list", dev: ADV, hash: INDIA + "&adv=council", act: advWait });
for (const a of ["economy", "prosperity", "commerce", "energy", "people", "knowledge", "culture", "land", "military", "explorer"]) views.push({ name: "adv-" + a, dev: ADV, hash: INDIA + "&adv=" + a, act: advWait });
for (const v of ["bar", "scatter"]) views.push({ name: "adv-explorer-" + v, dev: ADV, hash: INDIA + "&adv=explorer", act: async (p) => { await advWait(p); await p.click(`[data-x=view] [data-v=${v}]`); } });
views.push({ name: "adv-explorer-columns", dev: ADV, hash: INDIA + "&adv=explorer", act: async (p) => { await advWait(p); await p.click(".colpick summary"); } });
views.push({ name: "adv-mobile-list", dev: { ...DEVICE.phone, viewport: { width: 390, height: 800 } }, hash: INDIA + "&adv=council", act: advWait });
views.push({ name: "adv-mobile-prosperity", dev: { ...DEVICE.phone, viewport: { width: 390, height: 800 } }, hash: INDIA + "&adv=prosperity", act: advWait });
for (const [dev, states] of Object.entries(per)) for (const s of states) views.push({ name: `m-${dev}-${s}`, dev: DEVICE[dev], ...STATE[s] });

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const v of views) {
    if (only.length && !only.some((o) => v.name.includes(o))) continue;
    const ctx = await browser.newContext(v.dev || DESKTOP);
    if (url.startsWith("http")) await serveLocal(ctx);
    const page = await ctx.newPage();
    page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !GPU_NOISE.test(m.text())) errors.push(`${v.name}: ${m.text()}`); });
    page.on("pageerror", (e) => errors.push(`${v.name}: PAGEERROR ${e.message}`));
    await page.goto(url + (v.query || "") + v.hash); // ?debug exposes window.__hooks (3D fly-to)
    try {
      if (!v.hash && !v.intro) {
        await page.waitForTimeout(1200); await page.click("#btnExplore", { timeout: 10000 });
        // "Where are you from?" (#96) shows after Explore and has its own shot; every other view closes it
        await page.waitForSelector("#hometown:not([hidden])", { timeout: 5000 }).catch(() => { throw new Error("the Where are you from? prompt did not show after Explore"); });
        if (!v.hometown) await page.click("#htClose");
      }
      await page.waitForTimeout(2500);
      await page.waitForSelector("#loading", { state: "detached", timeout: 10000 }).catch(() => { throw new Error("loading screen still up"); });
      await page.waitForTimeout(300);
      if (v.act) { await v.act(page); await page.waitForTimeout(800); }
    } catch (e) {
      // keep the committed file rather than overwrite it with the wrong state
      errors.push(`${v.name}: SKIPPED ${e.message.split("\n")[0]}`); await ctx.close(); continue;
    }
    await page.screenshot({ path: path.join(out, v.name + ".png") });
    await ctx.close();
  }
  console.log(errors.length ? errors.join("\n") : "no console errors");
  if (errors.length) process.exitCode = 1;
  await browser.close();
})();
