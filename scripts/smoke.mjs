// CI smoke test: serve dist-web (and load the single-file dist/index.html in a sandboxed frame), open the site in headless Chromium at desktop and phone sizes and check that the main
// flows load and work without page errors (see README, "Continuous integration"). Usage: npm run build:web && npm run build && node scripts/smoke.mjs
import { chromium } from "playwright";
import { preview } from "vite";
import { readFileSync, existsSync } from "node:fs";

// the single-file build is checked in a sandboxed frame (#97): stop now, not minutes in, if it hasn't been built
if (!existsSync("dist/index.html")) { console.error("dist/index.html is missing: run npm run build before the smoke test"); process.exit(1); }
const server = await preview({ build: { outDir: "dist-web" }, preview: { port: 4173, strictPort: true } });
const url = "http://localhost:4173/";
const errors = [];
const browser = await chromium.launch();
let failed = false;
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"} ${msg}`); if (!ok) failed = true; };
// a small copy of the map canvas, and how many of its pixels differ between two copies
const frame = (page) => page.evaluate(() => {
  const c = document.createElement("canvas"); c.width = 160; c.height = 100;
  const g = c.getContext("2d"); g.drawImage(document.getElementById("map"), 0, 0, 160, 100);
  return Array.from(g.getImageData(0, 0, 160, 100).data);
});
const changed = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++; return n; };
// a route handler that holds requests until release() is called
const held = () => { let release; const gate = new Promise((r) => (release = r)); return { release, handler: async (r) => { await gate; await r.continue(); } }; };
// the detail halves of districts, cities, elections, elhist, monsoon and layers, fetched after the map appears (#74, #75)
const DETAIL = /\.d-[\w-]+\.json$/, DETAIL_COUNT = 6;

try {
  for (const vp of [{ name: "desktop", width: 1440, height: 900 }, { name: "mobile", width: 390, height: 844, isMobile: true, hasTouch: true }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
    const page = await ctx.newPage();
    // FORCED is the error the failure-reporter check below throws on purpose; anything else fails the run.
    const FORCED = "indiaciv smoke: forced failure";
    page.on("pageerror", (e) => { if (!e.message.includes(FORCED)) errors.push(`[${vp.name}] ${e.message}`); });
    // failure reports to /log (src/core/report.ts); the preview server has no /log, so answer them here
    const reports = [];
    await page.route("**/log", (r) => { try { reports.push(JSON.parse(r.request().postData() || "null")); } catch { reports.push(null); } return r.fulfill({ status: 204 }); });
    // visit and feature counts to /e (src/core/track.ts, #94); answered here too
    const counts = [];
    await page.route("**/e", (r) => { try { counts.push(JSON.parse(r.request().postData() || "null")); } catch { counts.push(null); } return r.fulfill({ status: 204 }); });
    const counted = () => counts.flatMap((b) => (b?.ev ?? []).map((e) => e[0] + (e[1] ? ":" + e[1] : "")));
    // Any console error fails the run. The site loads nothing external at runtime today; if that
    // changes, list known-harmless messages here with a comment saying why.
    const IGNORE = [];
    page.on("console", (m) => { if (m.type() === "error" && !IGNORE.some((r) => r.test(m.text()))) errors.push(`[${vp.name}] console: ${m.text()}`); });
    page.on("requestfailed", (r) => { if (r.url().startsWith(url)) errors.push(`[${vp.name}] request failed: ${r.url()}`); });

    // startup speed (#49): count canvas-to-image encodes (each one waits on the GPU in a real browser) and note, on the
    // page's own clock, when the loading screen clears and how many encodes had run by then
    await page.addInitScript(() => {
      window.__encodes = 0; const enc = HTMLCanvasElement.prototype.toDataURL;
      HTMLCanvasElement.prototype.toDataURL = function (...a) { window.__encodes++; return enc.apply(this, a); };
      new MutationObserver(() => {
        if (!window.__goneAt && document.getElementById("loading")?.classList.contains("gone")) { window.__goneAt = performance.now(); window.__encodesAtGone = window.__encodes; }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ["class"] });
    });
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
    await page.waitForFunction(() => window.__goneAt > 0, null, { timeout: 30_000 });
    // icons are encoded later in idle time (warmSearchIcons); before the map is up only a handful may be
    const encodes = await page.evaluate(() => window.__encodesAtGone);
    check(encodes <= 50, `${vp.name}: startup encodes few icons before the map appears (${encodes}; search icons are made later, #49)`);
    // the road network is requested only once the map is up, after every startup data file has arrived
    const late = await page.waitForFunction(() => {
      const rs = performance.getEntriesByType("resource"), road = rs.find((r) => /\/roadnet-[\w-]+\.json$/.test(r.name));
      if (!road) return false;
      const startupEnd = Math.max(...rs.filter((r) => r.name.endsWith(".json") && r !== road && !/\.d-[\w-]+\.json$/.test(r.name)).map((r) => r.responseEnd));
      return { start: Math.round(road.startTime), gone: Math.round(window.__goneAt), startupEnd: Math.round(startupEnd) };
    }, null, { timeout: 15_000, polling: 100 }).then((h) => h.jsonValue(), () => null);
    check(!!late && late.start >= late.gone - 50 && late.start >= late.startupEnd,
      `${vp.name}: road network loads after the map appears (${late ? `requested at ${late.start} ms, map up at ${late.gone} ms, startup files in at ${late.startupEnd} ms` : "never requested"}, #49)`);
    // ... and so do the panels' and lenses' details (#74, #75)
    const det = await page.waitForFunction((n) => {
      const ds = performance.getEntriesByType("resource").filter((r) => /\.d-[\w-]+\.json$/.test(r.name));
      return ds.length >= n && { n: ds.length, start: Math.round(Math.min(...ds.map((r) => r.startTime))), gone: Math.round(window.__goneAt) };
    }, DETAIL_COUNT, { timeout: 15_000, polling: 100 }).then((h) => h.jsonValue(), () => null);
    check(!!det && det.n === DETAIL_COUNT && det.start >= det.gone - 50,
      `${vp.name}: panel and lens details load after the map appears (${det ? `${det.n} files, requested at ${det.start} ms, map up at ${det.gone} ms` : "never requested"}, #74, #75)`);

    // close the intro card if shown (the Explore button), then wait for it to fade out
    const explore = page.locator("#btnExplore");
    const introShown = await page.evaluate(() => { const i = document.getElementById("intro"); return !!i && getComputedStyle(i).display !== "none"; });
    if (introShown && await explore.waitFor({ state: "visible", timeout: 15_000 }).then(() => true, () => false)) await explore.click();
    await page.waitForFunction(() => { const i = document.getElementById("intro"); return !i || getComputedStyle(i).display === "none"; }, null, { timeout: 10_000 });
    // the top bar's Gold chip opens India's GDP growth history, loaded on first open (#80)
    const gdpLatest = JSON.parse(readFileSync("data/gdp.json", "utf8")).data.latestQuarter;
    await (vp.hasTouch ? page.tap("[data-stat=gold]") : page.click("[data-stat=gold]"));
    await page.waitForSelector("#gdp .gcards", { timeout: 10_000 }).catch(() => {});
    const gdp = await page.evaluate(() => ({ open: !document.getElementById("gdp").hidden, cards: document.querySelector("#gdp .gcards")?.textContent ?? "", charts: document.querySelectorAll("#gdp svg.gchart rect").length, rows: document.querySelectorAll("#gdp .gtable tbody tr").length }));
    check(gdp.open && gdp.cards.includes(`${gdpLatest.growth.toFixed(1)}%`) && gdp.cards.includes(`${gdpLatest.q} ${gdpLatest.fy}`) && gdp.charts >= 80 && gdp.rows >= 90,
      `${vp.name}: the Gold chip opens GDP growth with the latest quarter (${gdpLatest.q} ${gdpLatest.fy} ${gdpLatest.growth}%), both charts and the table (${JSON.stringify({ ...gdp, cards: gdp.cards.slice(0, 60) })}, #80)`);
    await page.keyboard.press("Escape");
    await page.focus("[data-stat=gold]"); await page.keyboard.press("Enter"); await page.waitForTimeout(100);
    const gk = { open: await page.evaluate(() => !document.getElementById("gdp").hidden), inside: await page.evaluate(() => document.getElementById("gdp").contains(document.activeElement)) };
    await page.keyboard.press("Escape"); await page.waitForTimeout(50);
    gk.back = await page.evaluate(() => document.activeElement?.dataset?.stat ?? "");
    check(gk.open && gk.inside && gk.back === "gold", `${vp.name}: keyboard: Enter on the Gold chip opens GDP growth with focus inside, Escape gives focus back (${JSON.stringify(gk)}, #80)`);
    // every other chip opens its own details too, with the figure's history loaded only then (#87)
    const histEarly = await page.evaluate(() => performance.getEntriesByType("resource").filter((r) => /\/(national|heritage|institutes)[-.][\w-]*\.js|history\/\w+\.json/.test(r.name)).map((r) => r.name));
    check(histEarly.length === 0, `${vp.name}: no chip history is loaded before a chip is clicked (${JSON.stringify(histEarly)}, #87)`);
    const nat = JSON.parse(readFileSync("data/history/national.json", "utf8")).data.series;
    const ins = JSON.parse(readFileSync("data/history/institutes.json", "utf8")).data, her = JSON.parse(readFileSync("data/history/heritage.json", "utf8")).data;
    const expect = {
      pop: { rows: nat.population.points.length, card: String(nat.population.points.at(-1)[0]) },
      food: { rows: nat.agri.points.length, card: String(nat.agri.points.at(-1)[0]) },
      prod: { rows: nat.ind.points.length, card: String(nat.ind.points.at(-1)[0]) },
      sci: { rows: ins.iit.length + ins.iim.length, card: String(ins.iit.length) },
      cult: { rows: her.total, card: String(her.total) },
      faith: { rows: null, card: "Historic sites" },
    };
    for (const [k, e] of Object.entries(expect)) {
      const sel = `[data-stat=${k}]`;
      await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ inline: "center", block: "nearest" }), sel);
      const shown = await page.locator(sel).isVisible();
      if (shown) await (vp.hasTouch ? page.tap(sel) : page.click(sel)); else await page.evaluate((s) => document.querySelector(s).click(), sel); // a chip the narrow top bar hides
      await page.waitForSelector("#chipHist .gcards", { timeout: 10_000 }).catch(() => {});
      const r = await page.evaluate(() => ({ open: !document.getElementById("chipHist").hidden, title: document.getElementById("chipHistTitle")?.textContent ?? "", now: document.querySelector("#chipHist .cnow b")?.textContent ?? "",
        cards: document.querySelector("#chipHist .gcards")?.textContent ?? "", bars: document.querySelectorAll("#chipHist svg.gchart rect").length, rows: document.querySelectorAll("#chipHist .gtable tbody tr").length }));
      const chipVal = await page.evaluate((s) => document.querySelector(`${s} b`)?.textContent ?? "", sel);
      if (k === "pop") { // the history file arrives only now
        const histNow = await page.evaluate(() => performance.getEntriesByType("resource").filter((r) => /\/(national|heritage|institutes)[-.][\w-]*\.js|history\/\w+\.json/.test(r.name)).length);
        check(histNow >= 1, `${vp.name}: the Population chip's click loads its history file (${histNow} requests, #87)`);
      }
      if (k === "faith") { // each place in one era: Meenakshi (16th-17th c.) is Mughal-era, Ellora (6th-10th c.) Early Medieval
        const era = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("#chipHist .gtable tbody tr")].map((tr) => [tr.children[2].textContent, tr.children[0].textContent])));
        check(/Mughal/.test(era["Meenakshi Amman Temple"] ?? "") && /Early Medieval/.test(era["Ellora Caves"] ?? "") && !("Lumbini (Nepal)" in era) && !("Mahabodhi Temple" in era) && "Bodh Gaya" in era,
          `${vp.name}: Sacred sites puts each place in one era, counts it once, and leaves out Lumbini (${JSON.stringify({ meenakshi: era["Meenakshi Amman Temple"], ellora: era["Ellora Caves"] })}, #87)`);
      }
      check(r.open && r.now === chipVal && r.cards.includes(e.card) && r.bars >= 3 && r.rows === (e.rows ?? Number(chipVal)),
        `${vp.name}: ${k} chip ${shown ? (vp.hasTouch ? "tap" : "click") : "click (hidden chip)"} opens its history with today's figure, cards, chart and table (${JSON.stringify({ ...r, cards: r.cards.slice(0, 50), want: e })}, #87)`);
      await page.keyboard.press("Escape");
      const closed = await page.evaluate(() => document.getElementById("chipHist").hidden);
      check(closed, `${vp.name}: Escape closes the ${k} history (#87)`);
      await page.evaluate(() => { document.getElementById("chipHist").hidden = true; }); // cleanup if it did not
      // keyboard: Enter opens the same panel with focus inside, Escape closes it and gives focus back to the chip
      await page.focus(sel); await page.keyboard.press("Enter"); await page.waitForTimeout(150);
      const kb = { open: await page.evaluate(() => !document.getElementById("chipHist").hidden), inside: await page.evaluate(() => document.getElementById("chipHist").contains(document.activeElement)) };
      await page.keyboard.press("Escape"); await page.waitForTimeout(50);
      kb.back = await page.evaluate(() => document.activeElement?.dataset?.stat ?? "");
      check(kb.open && kb.inside && kb.back === k, `${vp.name}: keyboard: Enter on the ${k} chip opens its history with focus inside, Escape gives focus back (${JSON.stringify(kb)}, #87)`);
      await page.evaluate(() => { document.getElementById("chipHist").hidden = true; document.activeElement?.blur?.(); });
    }
    if (!vp.hasTouch) {
      await page.hover("[data-stat=pop]"); await page.waitForTimeout(100);
      const tipOk = await page.evaluate(() => { const t = document.getElementById("statTip"); return !t.hidden && /Population/.test(t.textContent) && [...document.querySelectorAll(".stat")].every((c) => getComputedStyle(c).cursor === "pointer"); });
      check(tipOk, `${vp.name}: hovering a chip still shows its tooltip, and every chip has the hand pointer (#87)`);
      await page.mouse.move(5, 400);
      // closing a panel with the mouse gives focus back to the chip without popping its tooltip up
      await page.click("[data-stat=pop]"); await page.waitForSelector("#chipHist .gcards", { timeout: 10_000 }).catch(() => {});
      await page.click("#chipHist .x"); await page.mouse.move(5, 400); await page.waitForTimeout(100);
      const mc = await page.evaluate(() => ({ closed: document.getElementById("chipHist").hidden, tip: !document.getElementById("statTip").hidden, focus: document.activeElement?.dataset?.stat ?? "" }));
      check(mc.closed && !mc.tip && mc.focus === "pop", `${vp.name}: closing a history with the mouse returns focus to its chip with no tooltip (${JSON.stringify(mc)}, #87)`);
      await page.evaluate(() => document.activeElement?.blur?.());
    }
    await page.evaluate(() => document.querySelector("[data-stat=turn]").click()); await page.waitForTimeout(300);
    const yr = await page.evaluate(() => ({ open: !document.getElementById("almanac")?.hidden, src: /sources/i.test(document.querySelector("#almanac .on, #almanac [aria-selected=true]")?.textContent ?? "") }));
    check(yr.open && yr.src, `${vp.name}: the Year chip opens the sources list (${JSON.stringify(yr)}, #87)`);
    await page.keyboard.press("Escape"); await page.evaluate(() => { const a = document.getElementById("almanac"); if (a) a.hidden = true; });
    await page.evaluate(() => document.activeElement?.blur?.());
    if (vp.isMobile) await page.tap("#btnSearch"); // phones show a search icon that expands the field
    await page.fill("#search", "Mumbai");
    await page.waitForSelector(".res", { timeout: 10_000 });
    await page.press("#search", "Enter");
    const panel = page.locator("#panel");
    await panel.waitFor({ state: "visible", timeout: 10_000 }).catch(() => {});
    const text = (await panel.isVisible()) ? await panel.innerText() : "";
    check(/Mumbai/i.test(text), `${vp.name}: search "Mumbai" opens the city panel`);
    check(/Most similar cities/i.test(text) && /Population of its district\(s\), 2011\s*[\d,]+/.test(text), `${vp.name}: the city panel has its details (district population, similar cities, #74)`);
    // landmarks drawn in 3D are also wonders that search finds and opens (#46)
    // ... and extra spaces, easy to type on a phone keyboard, are ignored ("new  delhi", #70)
    for (const [q, name] of [["India Gate", "India Gate"], ["Bandra Worli", "Bandra-Worli Sea Link"], ["new  delhi", "New Delhi"]]) {
      if (vp.isMobile) await page.tap("#btnSearch").catch(() => {});
      await page.fill("#search", q);
      await page.waitForSelector("#results .res[data-i]", { timeout: 10_000 }).catch(() => {});
      const first = await page.$eval("#results .res[data-i] .nm", (e) => e.textContent).catch(() => "");
      check(first === name, `${vp.name}: search "${q}" lists "${name}" first (${first || "no matches"}, ${q.includes("  ") ? "#70" : "#46"})`);
      await page.press("#search", "Escape");
    }
    if (vp.isMobile) {
      // phone search: pick results with a real tap, the way a finger does (a tap's click used to fall through the closing
      // list onto the 3D view's "Back to 2D" button, #32)
      const pick = async (q, name) => {
        await page.tap("#btnSearch").catch(() => {});
        await page.fill("#search", q);
        const row = page.locator("#results .res[data-i]", { hasText: name }).first();
        await row.waitFor({ state: "visible", timeout: 10_000 });
        const b = await row.boundingBox();
        if (!b) throw new Error(`search row "${name}" has no box`);
        await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      };
      await page.tap("#btnSearch").catch(() => {});
      await page.fill("#search", "Pune");
      await page.waitForSelector("#results .res[data-i]", { timeout: 10_000 });
      const rows = await page.$$eval("#results .res[data-i] .nm", (els) => els.map((e) => e.textContent));
      check(rows.includes("Pune") && rows.includes("Pune district"), `${vp.name}: "Pune" lists the city and "Pune district" (#34): ${rows.slice(0, 4).join(" / ")}`);
      await page.press("#search", "Escape");
      await pick("Statue of Unity", "Statue of Unity");
      await page.waitForFunction(() => /Statue of Unity/.test(document.getElementById("panel")?.innerText ?? ""), null, { timeout: 10_000 }).catch(() => {});
      check(/Coordinates\s*\d+\.\d+°N/.test(await panel.innerText()), `${vp.name}: wonder sheet shows its coordinates (#30)`);
      // the searched place is named on the 2D map, on screen and above the bottom sheet (#29)
      // (the map flies there first, so poll until the tag settles in place)
      const tagAt = () => page.evaluate(() => {
        const t = document.getElementById("map")?.dataset.selTag ?? "", m = /^(.*)@(-?\d+),(-?\d+)$/.exec(t); if (!m) return null;
        const top = document.getElementById("topbar").getBoundingClientRect().bottom, sheet = document.getElementById("panel").getBoundingClientRect().top;
        return { name: m[1], x: +m[2], y: +m[3], top: Math.round(top), sheet: Math.round(sheet), ok: m[1] === "Statue of Unity" && +m[3] > top && +m[3] < sheet && +m[2] > 0 && +m[2] < innerWidth };
      });
      let tag = null; for (let k = 0; k < 40 && !tag?.ok; k++) { tag = await tagAt(); if (!tag?.ok) await page.waitForTimeout(250); }
      check(!!tag?.ok, `${vp.name}: searched place is named on the map above the sheet (#29): ${JSON.stringify(tag)}`);
      // 3D: opens close on the selected wonder, and searching from 3D stays in 3D and moves there (#31, #32, #33)
      await page.evaluate(() => { const z = document.getElementById("z3d"); (z && z.offsetParent ? z : document.getElementById("btn3d")).click(); });
      const in3d = await page.waitForFunction(() => document.body.classList.contains("v3d"), null, { timeout: 30_000 }).then(() => true, () => false);
      if (!in3d) console.log("SKIP 3D checks: the 3D view did not start in this browser (no WebGL)");
      else {
        const dist = () => page.evaluate(() => +(document.querySelector("#view3d [data-dist]")?.getAttribute("data-dist") ?? 1e9));
        const near = (km) => page.waitForFunction((k) => +(document.querySelector("#view3d [data-dist]")?.getAttribute("data-dist") ?? 1e9) < k, km, { timeout: 15_000 }).then(() => true, () => false);
        // the flight starts once 3D is running. With software WebGL (CI and headless) the first frames can hold the page
        // for 5-13 s, so wait for the render loop (data-dist is written every 250 ms) before timing the flight
        await page.waitForFunction(() => !!document.querySelector("#view3d [data-dist]"), null, { timeout: 60_000 }).catch(() => {});
        check(await near(5), `${vp.name}: 3D opens close on the selected wonder (${await dist()} km, #31)`);
        // 3D drapes only the routes ticked in Layers: by default rail alone (#72) ...
        const routes3d = () => page.evaluate(() => document.querySelector("#view3d [data-transport]")?.getAttribute("data-transport") ?? "").then((s) => s.split(","));
        const tr0 = await routes3d();
        check(tr0.includes("rail") && !tr0.some((n) => /Highways|expressways/.test(n)), `${vp.name}: 3D draws only the routes ticked in Layers, rail by default (${tr0.join(", ")}, #72)`);
        // ... and ticking highways and expressways while in 3D adds them: national highways and expressways (#47)
        await page.evaluate(() => { for (const k of ["roads", "expressway"]) { const i = document.querySelector(`input[data-layer=${k}]`); i.checked = true; i.dispatchEvent(new Event("change", { bubbles: true })); } });
        await page.waitForFunction(() => /nationalHighways/.test(document.querySelector("#view3d [data-transport]")?.getAttribute("data-transport") ?? ""), null, { timeout: 30_000 }).catch(() => {});
        const tr = await routes3d();
        check(["rail", "nationalHighways", "expressways"].every((n) => tr.includes(n)), `${vp.name}: ticking Roads and Expressways in 3D draws national highways and expressways (${tr.join(", ")}, #47, #72)`);
        check(!tr.includes("stateHighways"), `${vp.name}: phones leave State Highways out of 3D (#47)`);
        await page.evaluate(() => { const i = document.querySelector("input[data-layer=roads]"); i.checked = false; i.dispatchEvent(new Event("change", { bubbles: true })); });
        await page.waitForTimeout(300);
        const tr2 = await routes3d();
        check(!tr2.includes("nationalHighways") && tr2.includes("expressways"), `${vp.name}: unticking Roads in 3D hides the highways (${tr2.join(", ")}, #72)`);
        await pick("Taj", "Taj Mahal");
        await page.waitForTimeout(500);
        check(await page.evaluate(() => document.body.classList.contains("v3d")), `${vp.name}: picking a search result in 3D stays in 3D (#32)`);
        const tajLbl = await page.waitForFunction(() => [...document.querySelectorAll("#view3d .v3d-wonder")].some((e) => e.style.display !== "none" && /Taj Mahal/.test(e.textContent)), null, { timeout: 15_000 }).then(() => true, () => false);
        check(tajLbl && await near(5), `${vp.name}: 3D flies close to the Taj Mahal and names it (${await dist()} km, #31, #32)`);
        await pick("Pune Airport", "Pune Airport");
        const apLbl = await page.waitForFunction(() => [...document.querySelectorAll("#view3d .v3d-lbl")].some((e) => e.style.display !== "none" && /Pune Airport/.test(e.textContent)), null, { timeout: 15_000 }).then(() => true, () => false);
        check(apLbl, `${vp.name}: an airport has its name in 3D (#33)`);
        // tapping the airport's label must not break (it is not a city)
        const lb = await page.locator("#view3d .v3d-infra", { hasText: "Pune Airport" }).first().boundingBox().catch(() => null);
        if (lb) { await page.touchscreen.tap(lb.x + lb.width / 2, lb.y + lb.height / 2); await page.waitForTimeout(500); }
        // a place without its own 3D label gets the selected-name label, which goes when the selection is closed
        await pick("Shaniwar Wada", "Shaniwar Wada");
        const selShown = () => page.evaluate(() => { const e = document.querySelector("#view3d .v3d-sel"); return !!e && e.style.display !== "none"; });
        const selOn = await page.waitForFunction(() => { const e = document.querySelector("#view3d .v3d-sel"); return !!e && e.style.display !== "none" && /Shaniwar Wada/.test(e.textContent); }, null, { timeout: 15_000 }).then(() => true, () => false);
        await page.tap("#panel .close").catch(() => {}); await page.waitForTimeout(400);
        check(selOn && !(await selShown()), `${vp.name}: a selected place is named in 3D, and the name goes with the selection`);
      }
    }
    // visit counts (#94): the page view is sent at once; features opened so far go when the tab is hidden, each once
    await page.evaluate(() => dispatchEvent(new Event("pagehide")));
    for (let k = 0; k < 60 && !counted().some((e) => e === "time" || e === "time:loading"); k++) await page.waitForTimeout(50);
    const evs = counted();
    check(evs[0] === "view:home" && evs.includes("explore") && evs.includes("time") && counts[0]?.dev === (vp.isMobile ? "phone" : "desktop") && /^[a-z0-9]{8,32}$/.test(counts[0]?.visit ?? ""),
      `${vp.name}: visit counted (view, Explore, time on page; ${evs.join(", ")}; dev ${counts[0]?.dev})`);
    check(new Set(evs).size === evs.length, `${vp.name}: each event counted once per page load`);
    check(["chip:gold", "open:gdp", "search"].every((k) => evs.includes(k)), `${vp.name}: Gold chip, GDP dialog and a search pick (Enter) are counted (${evs.filter((k) => /chip:gold|open:gdp|search/.test(k)).join(", ")})`);
    const sentText = JSON.stringify(counts).toLowerCase();
    check(!/mumbai|pune|shaniwar/.test(sentText), `${vp.name}: nothing typed into search is sent with the counts`);
    if (!vp.isMobile) {
      // #count=off: that browser sends no counts at all (the owner's own visits)
      const quiet = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const qp = await quiet.newPage(); let sent = 0;
      await quiet.route("**/e", (r) => { sent++; return r.fulfill({ status: 204 }); });
      await quiet.route("**/log", (r) => r.fulfill({ status: 204 }));
      await qp.goto(url + "#count=off", { waitUntil: "load" });
      await qp.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
      await qp.evaluate(() => dispatchEvent(new Event("pagehide"))); await qp.waitForTimeout(300);
      await qp.goto(url, { waitUntil: "load" }); await qp.waitForTimeout(500);
      check(sent === 0, `${vp.name}: #count=off stops this browser sending counts, also on later visits (${sent} sent)`);
      await quiet.close();
    }
    if (!vp.isMobile) {
      // failure reporting (#37): a normal visit sends nothing; an uncaught error is sent to /log once, with no query string
      check(reports.length === 0, `${vp.name}: a normal visit sends no failure reports (${reports.length} sent)`);
      await page.evaluate((m) => { const boom = () => { throw new Error(m); }; setTimeout(boom); setTimeout(boom); }, FORCED); // same failure twice
      for (let k = 0; k < 40 && !reports.some((r) => r?.message?.includes(FORCED)); k++) await page.waitForTimeout(50);
      await page.waitForTimeout(200); // room for a wrongly repeated report to arrive
      const got = reports.filter((r) => r?.message?.includes(FORCED));
      check(got.length === 1 && got[0].kind === "error" && got[0].path === "/" && typeof got[0].stack === "string",
        `${vp.name}: an uncaught error is reported to /log once (${JSON.stringify(got[0] ?? null).slice(0, 120)})`);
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
      // desktop 3D draws State Highways too, when Roads is ticked in Layers (#47, #72)
      await page.goto("about:blank"); await page.goto(url + "#x=-330&y=-690&z=0.6", { waitUntil: "load" });
      await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
      await page.evaluate(() => { for (const k of ["roads", "expressway"]) { const i = document.querySelector(`input[data-layer=${k}]`); i.checked = true; i.dispatchEvent(new Event("change", { bubbles: true })); } });
      await page.click("#btn3d").catch(() => {});
      const d3 = await page.waitForFunction(() => document.body.classList.contains("v3d") && !!document.querySelector("#view3d [data-transport]"), null, { timeout: 30_000 }).then(() => true, () => false);
      if (!d3) console.log("SKIP desktop 3D check: the 3D view did not start in this browser (no WebGL)");
      else {
        const dtr = (await page.evaluate(() => document.querySelector("#view3d [data-transport]")?.getAttribute("data-transport") ?? "")).split(",");
        check(["rail", "nationalHighways", "stateHighways", "expressways"].every((n) => dtr.includes(n)), `${vp.name}: 3D draws rail, national and state highways and expressways (${dtr.join(", ")}, #47)`);
      }
    }
    await ctx.close();
  }
  // Roads arrive after the map appears (#49). Hold the road network back to check the paths that handle a late arrival:
  // Roads ticked before it arrives are drawn when it does, 3D opened before it arrives waits and drapes the highways,
  // and if it fails the map and 3D still work without roads.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.route("**/log", (r) => r.fulfill({ status: 204 }));
    const ROADS = /\/roadnet-[\w-]+\.json$/;
    const open = async (onRoads) => {
      const page = await ctx.newPage();
      page.on("pageerror", (e) => errors.push(`[late roads] ${e.message}`));
      await page.route(ROADS, onRoads);
      await page.goto(url + "#x=-955&y=405&z=3", { waitUntil: "load" });
      await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 });
      await page.mouse.move(4, 25); // keep hex tooltips out of the frame
      return page;
    };
    const tickRoads = (page) => page.evaluate(() => { const i = document.querySelector("input[data-layer=roads]"); i.checked = true; i.dispatchEvent(new Event("change", { bubbles: true })); });
    const transport = (page) => page.evaluate(() => document.querySelector("#view3d [data-transport]")?.getAttribute("data-transport") ?? "");

    let h = held(); let page = await open(h.handler);
    // tick Roads while the data is held, and wait until the map settles (terrain fills in for a moment after the
    // loading screen goes, and changing layers redraws city borders); nothing more may change until the data arrives
    await tickRoads(page);
    let still = await frame(page);
    for (let i = 0; i < 20; i++) { await page.waitForTimeout(250); const f = await frame(page); if (!changed(still, f)) break; still = f; }
    await page.waitForTimeout(800);
    const before = changed(still, await frame(page));
    h.release(); await page.waitForTimeout(1500);
    const after = changed(still, await frame(page));
    check(before === 0 && after > 0, `late roads: Roads ticked before the data arrives are drawn when it does (${before} then ${after} pixels changed)`);
    await page.close();

    h = held(); page = await open(h.handler);
    await tickRoads(page); // 3D drapes highways only when Roads is ticked (#72)
    await page.click("#btn3d");
    await page.waitForTimeout(800);
    h.release();
    await page.waitForFunction(() => !!document.querySelector("#view3d [data-transport]"), null, { timeout: 60_000 }).catch(() => {});
    const tr3 = await transport(page);
    check(tr3.split(",").includes("nationalHighways"), `late roads: 3D opened before the data arrives drapes the highways (${tr3 || "3D did not open"})`);
    await page.close();

    page = await open((r) => r.fulfill({ status: 500 }));
    await tickRoads(page);
    await page.click("#btn3d");
    await page.waitForFunction(() => !!document.querySelector("#view3d [data-transport]"), null, { timeout: 60_000 }).catch(() => {});
    const trF = await transport(page);
    check(trF.split(",").includes("rail") && !trF.includes("Highways"), `late roads: if roads fail to load, 3D still opens with rail (${trF || "3D did not open"})`);
    await page.close();
    await ctx.close();
  }
  // District and city details arrive after the map appears (#74). Hold them back to check that a place and a district
  // lens picked before they arrive open whole once they do, that a shared link naming a place has them on its first
  // paint, and that if they fail to load the map and panels still work.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.route("**/log", (r) => r.fulfill({ status: 204 }));
    const open = async (hash, onDetail) => {
      const page = await ctx.newPage();
      page.on("pageerror", (e) => errors.push(`[late details] ${e.message}`));
      page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(`[late details] console: ${m.text()}`); }); // the 500 below is logged by the browser
      await page.route(DETAIL, onDetail);
      await page.goto(url + hash, { waitUntil: "load" });
      await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 });
      return page;
    };
    const search = async (page, q) => { await page.fill("#search", q); await page.waitForSelector("#results .res[data-i]", { timeout: 10_000 }); await page.press("#search", "Enter"); };
    const panelText = (page) => page.evaluate(() => { const p = document.getElementById("panel"); return p && !p.hidden ? p.innerText : ""; });
    const legendText = (page) => page.evaluate(() => document.getElementById("legend")?.innerText ?? "");

    const h = held(); let page = await open("#x=-955&y=405&z=3", h.handler);
    await search(page, "Pune district");
    await page.waitForTimeout(800);
    const pBefore = await panelText(page);
    await search(page, "Literacy by district");
    await page.waitForTimeout(800);
    const lBefore = await legendText(page);
    h.release();
    await page.waitForFunction(() => /Literacy by district/i.test(document.getElementById("legend")?.innerText ?? ""), null, { timeout: 10_000 }).catch(() => {});
    const lAfter = await legendText(page), pAfter = await panelText(page);
    check(!pBefore && /Census 2011[\s\S]*Literacy/i.test(pAfter), `late details: a district picked before its details arrive opens with them when they do (${pBefore ? "opened early" : "waited"}, then ${/Census 2011/i.test(pAfter) ? "census shown" : "no census"})`);
    check(!/Literacy by district/i.test(lBefore) && /Literacy by district/i.test(lAfter), `late details: a district lens picked before the details arrive switches on when they do (${lBefore.split("\n")[0]} -> ${lAfter.split("\n")[0]})`);
    await page.close();

    // an election lens and a state's election history read values that arrive with the details (#75): both picked
    // while the details are held open with them when they arrive, and hovering the map then names constituencies
    const h2 = held(); page = await open("#x=-955&y=405&z=3", h2.handler);
    await search(page, "Lok Sabha 2024: winning party");
    await search(page, "Maharashtra");
    await page.waitForTimeout(800);
    const eBefore = await legendText(page), sBefore = await panelText(page);
    h2.release();
    await page.waitForFunction(() => /Lok Sabha 2024/.test(document.getElementById("legend")?.innerText ?? "") && /assembly ·/.test(document.getElementById("panel")?.innerText ?? ""), null, { timeout: 10_000 }).catch(() => {});
    const eAfter = await legendText(page);
    check(!/Lok Sabha 2024/.test(eBefore) && /Lok Sabha 2024/.test(eAfter), `late details: the Lok Sabha 2024 lens picked before its results arrive switches on with them (${eBefore.split("\n")[0]} -> ${eAfter.split("\n")[0]})`);
    const hist = /(\d+) assembly · (\d+) Lok Sabha/.exec(await panelText(page));
    check(!sBefore && !!hist && +hist[1] > 0 && +hist[2] > 0, `late details: a state panel picked before the details arrive opens with its election history (${sBefore ? "opened early" : "waited"}, ${hist ? hist[0] : "none"}, #75)`);
    let tip = "";
    for (let k = 0; k < 24 && !/margin [\d,]+ votes/.test(tip); k++) {
      await page.mouse.move(250 + (k % 6) * 60, 300 + Math.floor(k / 6) * 60); await page.waitForTimeout(80);
      tip = await page.evaluate(() => { const t = document.getElementById("hoverTag"); return t && !t.hidden ? t.innerText : ""; });
    }
    check(/margin [\d,]+ votes/.test(tip), `late details: hovering the Lok Sabha 2024 lens names the constituency and its result (${tip.replace(/\n/g, " ").slice(0, 90) || "no tag"})`);
    await page.close();

    // the A shortcut before the details arrive: the advisors open once they have, with their NFHS-5 measures
    const h3 = held(); page = await open("#x=-955&y=405&z=3", h3.handler);
    await page.mouse.click(700, 450); await page.keyboard.press("a");
    await page.waitForTimeout(800);
    h3.release();
    await page.waitForFunction(() => /Council|Explorer|Treasury/.test(document.body.innerText), null, { timeout: 15_000 }).catch(() => {});
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("open-advisor", { detail: "prosperity" })));
    const advOk = await page.waitForFunction(() => /Stunted under-5s/.test(document.body.innerText), null, { timeout: 15_000 }).then(() => true, () => false);
    check(advOk, "late details: Advisors opened with the A key before the details arrive still list the NFHS-5 measures");
    await page.close();

    // a link pasted into the tab while the details load, then a pan that rewrites the address: the link still opens
    const h4 = held(); page = await open("#x=-955&y=405&z=3", h4.handler);
    await page.evaluate(() => { location.hash = "#sel=city:mumbai"; });
    await page.mouse.move(700, 450); await page.mouse.down(); await page.mouse.move(600, 400, { steps: 5 }); await page.mouse.up();
    await page.waitForTimeout(800);
    h4.release();
    await page.waitForFunction(() => /Mumbai/.test(document.getElementById("panel")?.innerText ?? ""), null, { timeout: 10_000 }).catch(() => {});
    check(/Most similar cities/i.test(await panelText(page)), "late details: a link pasted while the details load opens its place when they arrive, even after a pan");
    await page.close();

    page = await open("#sel=district:mh-pune", (r) => r.continue());
    const pLink = await panelText(page);
    const early = await page.evaluate(() => { const ds = performance.getEntriesByType("resource").filter((r) => /\.d-[\w-]+\.json$/.test(r.name)); return ds.length; });
    check(early === DETAIL_COUNT && /Census 2011[\s\S]*Literacy/i.test(pLink), `late details: a shared link to a district shows its census as the map appears (${early} detail files fetched at startup)`);
    await page.close();

    page = await open("#x=-955&y=405&z=3", (r) => r.fulfill({ status: 500 }));
    await search(page, "Pune district");
    await page.waitForFunction(() => /Pune/.test(document.getElementById("panel")?.innerText ?? ""), null, { timeout: 10_000 }).catch(() => {});
    const pFail = await panelText(page);
    await search(page, "Mumbai");
    await page.waitForFunction(() => /Mumbai/.test(document.getElementById("panel")?.innerText ?? ""), null, { timeout: 10_000 }).catch(() => {});
    const cFail = await panelText(page);
    check(/Pune/.test(pFail) && /Mumbai/.test(cFail), `late details: if the details fail to load, district and city panels still open`);
    await page.close();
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
    const a = await frame(page); await page.waitForTimeout(1000); const b = await frame(page);
    const diff = changed(a, b);
    check(diff > 0, `reduced motion: ticked units move (${diff} pixels changed in 1 s)`);
    await page.click("#btnLayers");
    await page.locator("input[data-layer=grid]").check();
    await page.click("#layersReset");
    check((await layerState()) === defaults, "Reset to default restores the opening layers");
    await ctx.close();
  }
  // Keyboard and screen readers (#56): panel rows, dialogs, search results and the timeline work without a mouse
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.route("**/log", (r) => r.fulfill({ status: 204 }));
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[keyboard] ${e.message}`));
    await page.goto(url + "#x=-330&y=-690&z=0.6&sel=state:MH", { waitUntil: "load" });
    await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
    await page.waitForSelector("#panel .list .link[data-sel]", { timeout: 15_000 }).catch(() => {});
    const rows = await page.$$eval("#panel [data-sel]", (els) => ({ n: els.length, ok: els.filter((e) => e.tabIndex >= 0 && (e.tagName === "BUTTON" || e.getAttribute("role") === "button")).length, inLi: els.filter((e) => e.matches(".list .link")).every((e) => e.tagName === "BUTTON" && e.parentElement.tagName === "LI") }));
    check(rows.n > 0 && rows.ok === rows.n && rows.inLi, `keyboard: every info-panel row and link can take focus, rows are buttons inside list items (${rows.ok} of ${rows.n}, #56)`);
    const row = page.locator("#panel .list .link[data-sel^='city:']").first();
    const rowName = await row.evaluate((e) => e.firstChild?.textContent?.replace("★", "").trim() ?? "").catch(() => "");
    await row.focus().catch(() => {});
    await page.keyboard.press("Enter");
    await page.waitForFunction((n) => !!n && (document.querySelector("#panel h2")?.textContent ?? "").includes(n), rowName, { timeout: 10_000 }).catch(() => {});
    const h2 = await page.$eval("#panel h2", (e) => e.textContent).catch(() => "");
    check(!!rowName && h2.includes(rowName), `keyboard: Enter on a focused panel row opens it ("${rowName}" → "${h2}", #56)`);
    check(await page.evaluate(() => document.getElementById("panel").contains(document.activeElement)), "keyboard: focus stays in the panel after opening a row (#56)");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(50);
    const afterClose = await page.evaluate(() => ({ hidden: document.getElementById("panel").hidden, focus: document.activeElement?.id ?? document.activeElement?.tagName }));
    check(afterClose.hidden && afterClose.focus === "search", `keyboard: closing the panel from inside moves focus to search (${JSON.stringify(afterClose)}, #56)`);
    for (const [btn, dlg] of [["btnAlmanac", "almanac"], ["btnRank", "rankings"], ["btnCompare", "compare"], ["btnShare", "share"]]) {
      await page.focus(`#${btn}`);
      await page.keyboard.press("Enter");
      await page.waitForFunction((d) => !document.getElementById(d).hidden, dlg, { timeout: 5_000 }).catch(() => {});
      await page.waitForTimeout(50);
      const inside = () => page.evaluate((d) => document.getElementById(d).contains(document.activeElement), dlg);
      const got = { focus: await inside(), dialog: await page.evaluate((d) => !!document.getElementById(d).querySelector("[role=dialog]"), dlg) };
      await page.keyboard.press("Shift+Tab"); got.shiftTab = await inside();
      await page.keyboard.press("Tab"); got.tab = await inside();
      await page.keyboard.press("Escape");
      await page.waitForTimeout(50);
      const back = await page.evaluate(() => document.activeElement?.id ?? "");
      check(got.focus && got.dialog && got.shiftTab && got.tab && back === btn, `keyboard: ${dlg} is a dialog that takes focus on open, keeps Tab inside and gives focus back to #${btn} on close (${JSON.stringify({ ...got, back })}, #56)`);
    }
    // Rankings with Enter only: each press acts once (#56 review)
    const rk = () => page.evaluate(() => ({ hidden: document.getElementById("rankings").hidden, focus: document.activeElement?.id || document.activeElement?.className || "" }));
    await page.focus("#btnRank"); await page.keyboard.press("Enter"); await page.waitForTimeout(50);
    await page.keyboard.press("Enter"); await page.waitForTimeout(100); // focus starts on Close
    const rClose = await rk();
    check(rClose.hidden && rClose.focus === "btnRank", `keyboard: Enter on Rankings' Close closes it and returns focus to #btnRank (${JSON.stringify(rClose)}, #56)`);
    await page.keyboard.press("Enter"); await page.waitForTimeout(50);
    await page.focus("#rankings [data-tab=cities]"); await page.keyboard.press("Enter"); await page.waitForTimeout(50);
    const ord = page.locator("#rankings [data-order]");
    const o1 = (await ord.textContent().catch(() => "")).trim();
    await ord.focus().catch(() => {}); await page.keyboard.press("Enter"); await page.waitForTimeout(100);
    const o2 = (await ord.textContent().catch(() => "")).trim();
    check(/Highest first/.test(o1) && /Lowest first/.test(o2) && await page.evaluate(() => document.activeElement?.dataset.order === "1"), `keyboard: Enter on Rankings' order button flips it once and keeps focus ("${o1}" → "${o2}", #56)`);
    const brow = page.locator("#rankings .brow[data-id]").first();
    const bName = (await brow.locator(".nm").evaluate((e) => e.firstChild?.textContent ?? "").catch(() => "")).trim();
    await brow.focus().catch(() => {}); await page.keyboard.press("Enter"); await page.waitForTimeout(400);
    const rRow = { ...(await rk()), panel: await page.$eval("#panel h2", (e) => e.textContent).catch(() => "") };
    check(rRow.hidden && !!bName && rRow.panel.includes(bName), `keyboard: Enter on a Rankings row closes Rankings and opens the panel ("${bName}" → ${JSON.stringify(rRow)}, #56)`);
    await page.keyboard.press("Escape");
    const unnamed = await page.evaluate(() => { document.getElementById("btnCompare").click(); const n = [...document.querySelectorAll("#compare select")].filter((e) => !e.getAttribute("aria-label")).length; document.getElementById("compare").hidden = true; return n; });
    check(unnamed === 0, `keyboard: Compare's selects have names (${unnamed} unnamed, #56)`);
    // a new search typed straight after picking a result keeps its list open (the pick's blur used to close it 150 ms later)
    await page.fill("#search", "Nagpur"); await page.waitForSelector("#results .res[data-i]", { timeout: 10_000 }).catch(() => {});
    // pick with Enter, then focus the field and type again in the same task, well inside the 150 ms the blur's close waits
    await page.evaluate(() => { const inp = document.getElementById("search"); inp.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); inp.focus(); inp.value = "Mumbai"; inp.dispatchEvent(new Event("input", { bubbles: true })); });
    await page.waitForTimeout(400);
    const again = await page.evaluate(() => ({ picked: (document.querySelector("#panel h2")?.textContent ?? "").includes("Nagpur"), open: document.getElementById("results").classList.contains("open"), rows: document.querySelectorAll("#results .res[data-i]").length }));
    check(again.picked && again.open && again.rows > 0, `search: a new search right after a pick keeps its results open (${JSON.stringify(again)})`);
    await page.press("#search", "Escape");
    await page.fill("#search", "Pune");
    await page.waitForSelector("#results .res[data-i]", { timeout: 10_000 }).catch(() => {});
    await page.press("#search", "ArrowDown");
    const sr = await page.evaluate(() => {
      const inp = document.getElementById("search"), opts = [...document.querySelectorAll("#results .res[data-i]")];
      const act = inp.getAttribute("aria-activedescendant"), el = act ? document.getElementById(act) : null;
      return { options: opts.length, allOptions: opts.every((o) => o.getAttribute("role") === "option"), expanded: inp.getAttribute("aria-expanded"), act, selected: el?.getAttribute("aria-selected") ?? null };
    });
    check(sr.options > 1 && sr.allOptions && sr.expanded === "true" && sr.act === "res-1" && sr.selected === "true", `keyboard: search results are options and the arrow keys move the announced one (${JSON.stringify(sr)}, #56)`);
    await page.press("#search", "Escape");
    check(await page.$eval("#search", (e) => e.getAttribute("aria-expanded")) === "false", "keyboard: closing search marks the list collapsed (#56)");
    // history: the timeline speaks the year, and Chronicle events open from the keyboard
    await page.goto("about:blank"); await page.goto(url + "#mode=history&year=1600", { waitUntil: "load" });
    await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
    await page.waitForSelector("#timeline:not([hidden])", { timeout: 10_000 }).catch(() => {});
    const tl = await page.evaluate(() => ({ valuetext: document.getElementById("tlSlider")?.getAttribute("aria-valuetext"), label: document.getElementById("tlYear")?.textContent }));
    check(!!tl.valuetext && tl.valuetext === tl.label, `keyboard: the timeline slider announces the year (${JSON.stringify(tl)}, #56)`);
    const ev = page.locator("#evList .ev[data-i]").nth(3);
    const evYear = await ev.locator(".y").textContent().catch(() => "");
    await ev.focus().catch(() => {});
    await page.keyboard.press("Enter");
    await page.waitForTimeout(200);
    const nowYear = await page.$eval("#tlYear", (e) => e.textContent).catch(() => "");
    check(!!evYear && nowYear === evYear, `keyboard: Enter on a Chronicle event jumps to its year (${evYear} → ${nowYear}, #56)`);
    // a narrow window (phone layout without touch, e.g. a zoomed-in desktop): search is folded behind its button,
    // so closing the panel from the keyboard hands focus to that button
    const narrow = await browser.newPage({ viewport: { width: 360, height: 800 }, reducedMotion: "reduce" });
    await narrow.route("**/log", (r) => r.fulfill({ status: 204 }));
    narrow.on("pageerror", (e) => errors.push(`[keyboard narrow] ${e.message}`));
    await narrow.goto(url + "#x=-330&y=-690&z=0.6&sel=state:MH", { waitUntil: "load" });
    await narrow.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
    await narrow.waitForSelector("#panel .list .link[data-sel]", { timeout: 15_000 }).catch(() => {});
    await narrow.locator("#panel .list .link[data-sel^='city:']").first().focus().catch(() => {});
    await narrow.keyboard.press("Enter"); await narrow.waitForTimeout(300); // opens the city; focus moves to its Close button
    await narrow.keyboard.press("Enter"); await narrow.waitForTimeout(100);
    const nc = await narrow.evaluate(() => ({ phone: document.documentElement.classList.contains("phone"), hidden: document.getElementById("panel").hidden, focus: document.activeElement?.id || document.activeElement?.tagName }));
    check(nc.phone && nc.hidden && nc.focus === "btnSearch", `keyboard: in a narrow window, closing the panel moves focus to the search button (${JSON.stringify(nc)}, #56)`);
    await narrow.close();
    await ctx.close();
  }
  // Hand-edited links: a centre outside India's bounding box opens the home view (which fits all of India), a tiny
  // zoom or an out-of-range year is clamped, and an ordinary link keeps its view.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[links] ${e.message}`));
    const view = async (hash, home = false) => {
      await page.goto("about:blank"); await page.goto(url + hash, { waitUntil: "load" });
      await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
      if (home) { await page.click("#zhome"); await page.waitForTimeout(2500); } // the home view fits all of India
      await page.mouse.move(720, 450); await page.mouse.wheel(0, -1); await page.waitForTimeout(600); // nudge so the address bar is rewritten
      const h = new URLSearchParams((await page.evaluate(() => location.hash)).slice(1));
      return { x: +h.get("x"), y: +h.get("y"), z: +h.get("z"), year: h.get("year") };
    };
    const home = await view("#x=0&y=0&z=1", true);
    check(home.z > 0, `home view has a zoom (${home.z})`);
    const near = (v, w) => Math.abs(v.x - w.x) < 1 && Math.abs(v.y - w.y) < 1;
    for (const link of ["#x=99999999&y=-99999999&z=0.3", "#x=-99999999&y=99999999", "#x=99999999&y=-99999999&z=99999", "#x=99999999&y=99999999&z=99999"]) {
      const v = await view(link);
      check(near(v, home) && Math.abs(v.z - home.z) < home.z * 0.05, `link ${link} opens the home view (${v.x}, ${v.y}, z ${v.z}; home ${home.x}, ${home.y}, z ${home.z})`);
    }
    const bad = await view("#x=abc&y=&z=2");
    check(near(bad, home) && bad.z > home.z, `a link with an unreadable centre keeps the home centre and its zoom (${bad.x}, ${bad.y}, z ${bad.z})`);
    const kept = await view("#x=-985&y=330&z=6");
    check(near(kept, { x: -985, y: 330 }), `an ordinary link keeps its view (${kept.x}, ${kept.y})`);
    const tiny = await view("#z=0.000001");
    check(tiny.z >= home.z * 0.5, `link #z=0.000001 is clamped to a usable zoom (${tiny.z})`);
    check((await view("#mode=history&year=99999")).year === "2024", "link year=99999 is clamped to 2024");
    check((await view("#mode=history&year=-99999")).year === "-2600", "link year=-99999 is clamped to 2600 BCE");
    // an unknown place in a link opens no panel, for states too (#68)
    const panelShown = () => page.evaluate(() => { const p = document.getElementById("panel"); return !p.hidden ? p.querySelector("h2")?.textContent ?? "?" : ""; });
    await page.goto("about:blank"); await page.goto(url + "#x=0.0&y=0.0&z=0.3000&sel=state:ZZ", { waitUntil: "load" });
    await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
    await page.waitForTimeout(600);
    const zzHash = await page.evaluate(() => location.hash);
    check((await panelShown()) === "" && !zzHash.includes("sel="), `link sel=state:ZZ opens no panel and leaves the address ("${await panelShown()}", ${zzHash}, #68)`);
    // another link pasted into the open tab changes only the hash: the map follows it; what the link leaves out goes back
    // to its default (terrain, the map, no panel), the same as opening the link in a new tab (#67).
    // The map is nudged before reading so the address is rewritten from the app's own state.
    const paste = async (hash) => {
      await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(800);
      await page.mouse.move(720, 450); await page.mouse.wheel(0, -1); await page.waitForTimeout(600);
      const h = new URLSearchParams((await page.evaluate(() => location.hash)).slice(1));
      return { panel: await panelShown(), lens: h.get("lens"), mode: h.get("mode") };
    };
    const p1 = await paste("#x=0.0&y=0.0&z=0.3000&lens=population&sel=city:mumbai");
    check(/Mumbai/.test(p1.panel) && p1.lens === "population", `a link pasted into the open tab opens its place and lens (${JSON.stringify(p1)}, #67)`);
    const p2 = await paste("#x=0.0&y=0.0&z=0.3000&mode=history&year=1650");
    check(p2.panel === "" && p2.lens === null && p2.mode === "history", `a pasted link without a place or lens closes the panel and returns to terrain (${JSON.stringify(p2)}, #67)`);
    const p3 = await paste("#x=0.0&y=0.0&z=0.3000");
    check(p3.mode === null, `a pasted link without a mode returns to the map (${JSON.stringify(p3)}, #67)`);
    const advOpen = () => page.evaluate(() => { const a = document.querySelector(".adv"); return !!a && !a.hidden && a.getClientRects().length > 0; });
    await page.evaluate(() => { location.hash = "#x=0.0&y=0.0&z=0.3000&adv=people"; }); await page.waitForTimeout(2500);
    const opened = await advOpen();
    await page.evaluate(() => { location.hash = "#x=0.0&y=0.0&z=0.3000"; }); await page.waitForTimeout(1200);
    check(opened && !(await advOpen()), `a pasted link opens the advisor it names, and one without an advisor closes it (${opened}, #67)`);
    await ctx.close();
  }

  // the intro card's "Start here" tiles each open their view in one click or tap and close the card, and the card works
  // from the keyboard (#95). One context per size; each tile gets a fresh load of the page.
  for (const vp of [{ name: "desktop", width: 1440, height: 900 }, { name: "mobile", width: 390, height: 844, isMobile: true, hasTouch: true }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[${vp.name} intro tiles] ${e.message}`));
    await page.route("**/log", (r) => r.fulfill({ status: 204 }));
    const tileSends = [];
    await page.route("**/e", (r) => { try { tileSends.push(JSON.parse(r.request().postData() || "null")); } catch { tileSends.push(null); } return r.fulfill({ status: 204 }); });
    const fresh = async () => {
      await page.goto("about:blank"); await page.goto(url, { waitUntil: "load" });
      const up = await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).then(() => true, () => false);
      check(up, `${vp.name}: the loading screen clears under the intro card`);
      await page.waitForSelector("#intro [data-start]", { state: "visible", timeout: 10_000 });
    };
    const introGone = () => page.evaluate(() => { const i = document.getElementById("intro"); return !i || i.classList.contains("gone"); });
    const webgl = await page.evaluate(() => { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); });
    const opened = {
      history: () => !document.getElementById("timeline").hidden && document.getElementById("tlPlay").getAttribute("aria-label") === "Pause",
      ls2024: () => location.hash.includes("lens=ls2024"),
      taj3d: () => document.body.classList.contains("v3d") && location.hash.includes("sel=wonder%3Ataj-mahal"),
      gdp: () => !document.getElementById("gdp").hidden,
      find: () => document.activeElement?.id === "htInput" && !document.getElementById("hometown").hidden, // "Where are you from?" (#96)
    };
    for (const [tile, fn] of Object.entries(opened)) {
      if (tile === "taj3d" && !webgl) { console.log(`SKIP ${vp.name} Taj tile: this browser has no WebGL`); continue; }
      await fresh();
      const sel = `#intro [data-start=${tile}]`;
      await (vp.hasTouch ? page.tap(sel) : page.click(sel));
      // history plays from the first year: read the year as soon as it starts
      const year = tile === "history" ? await page.waitForFunction(() => /BCE/.test(document.getElementById("tlYear").textContent) && document.getElementById("tlYear").textContent, null, { timeout: 5_000 }).then((h) => h.jsonValue(), () => "") : "";
      const ok = await page.waitForFunction(fn, null, { timeout: tile === "taj3d" ? 30_000 : 10_000, polling: 100 }).then(() => true, () => false);
      check(ok && await introGone() && (tile !== "history" || parseInt(year, 10) >= 2400), `${vp.name}: the "${tile}" Start-here tile opens its view and closes the intro (${ok}${year ? `, starts at ${year}` : ""}, #95)`);
      if (tile === "gdp") {
        // visit counts (#94): the tile is counted, the Gold chip it clicks for the visitor is not
        tileSends.length = 0; await page.evaluate(() => dispatchEvent(new Event("pagehide")));
        const sentEvs = () => tileSends.flatMap((b) => (b?.ev ?? []).map((e) => e[0] + (e[1] ? ":" + e[1] : "")));
        for (let k = 0; k < 60 && !sentEvs().some((e) => e.startsWith("time")); k++) await page.waitForTimeout(50);
        const tev = sentEvs();
        check(tev.includes("click:start-gdp") && tev.includes("open:gdp") && !tev.includes("chip:gold"), `${vp.name}: the GDP tile counts as the tile and the GDP dialog, not a Gold chip click (${tev.join(", ")}, #94)`);
      }
    }
    if (!vp.hasTouch) {
      // keyboard: the card has focus, the first Tab reaches a tile, and Escape closes it, leaving the map as it was
      await fresh();
      const k1 = await page.evaluate(() => document.activeElement?.classList.contains("card"));
      // the map's shortcuts do nothing behind the card: L (lens), A (Advisors), arrows and + (camera)
      for (const key of ["l", "a", "ArrowLeft", "+"]) await page.keyboard.press(key);
      await page.waitForTimeout(600);
      const k0 = await page.evaluate(() => ({ hash: location.hash, adv: !!document.querySelector(".adv:not([hidden])") }));
      // ... also with focus on the page itself (a click on the loading screen leaves it there)
      await page.evaluate(() => document.activeElement.blur());
      for (const key of ["l", "a", "ArrowLeft", "+"]) await page.keyboard.press(key);
      await page.waitForTimeout(600);
      const kb = await page.evaluate(() => ({ hash: location.hash, adv: !!document.querySelector(".adv:not([hidden])"), intro: !document.getElementById("intro").classList.contains("gone") }));
      await page.evaluate(() => document.querySelector("#intro .card").focus());
      await page.keyboard.press("Tab");
      const k2 = await page.evaluate(() => document.activeElement?.dataset?.start ?? document.activeElement?.id ?? "");
      await page.keyboard.press("Escape"); await page.waitForTimeout(100);
      const k3 = await page.evaluate(() => ({ hash: location.hash, timeline: !document.getElementById("timeline").hidden }));
      check(k1 && k0.hash === "" && !k0.adv && kb.hash === "" && !kb.adv && kb.intro && k2 === "history" && await introGone() && !k3.hash.includes("lens=") && !k3.timeline,
        `keyboard: the intro card takes focus, map shortcuts do nothing behind it, Tab reaches the first tile, Escape closes the card and changes nothing (${JSON.stringify({ k1, k0, kb, k2, ...k3 })}, #95)`);
      // Enter on a focused tile runs that tile only; closing what it opened gives focus to that view's own control
      await fresh();
      await page.focus("#intro [data-start=gdp]"); await page.keyboard.press("Enter");
      const g1 = await page.waitForFunction(() => !document.getElementById("gdp").hidden, null, { timeout: 10_000 }).then(() => true, () => false);
      const g2 = await page.evaluate(() => document.getElementById("timeline").hidden && !location.hash.includes("lens="));
      await page.keyboard.press("Escape"); await page.waitForTimeout(100);
      const g3 = await page.evaluate(() => document.activeElement?.dataset?.stat ?? "");
      check(g1 && g2 && await introGone() && g3 === "gold", `keyboard: Enter on the GDP tile opens GDP growth and nothing else, and Escape gives focus to the Gold chip (${JSON.stringify({ g1, g2, g3 })}, #95)`);
      // visit counts (#94): a chip opened with Enter on a fresh page is counted (hud.ts opens it in keydown, no click)
      await fresh();
      await page.keyboard.press("Escape"); await page.waitForTimeout(100);
      await page.focus("[data-stat=pop]"); await page.keyboard.press("Enter"); await page.waitForTimeout(200);
      await page.keyboard.press("Escape");
      tileSends.length = 0; await page.evaluate(() => dispatchEvent(new Event("pagehide")));
      const kev = () => tileSends.flatMap((b) => (b?.ev ?? []).map((e) => e[0] + (e[1] ? ":" + e[1] : "")));
      for (let k = 0; k < 60 && !kev().some((e) => e.startsWith("time")); k++) await page.waitForTimeout(50);
      check(kev().includes("chip:pop"), `keyboard: a chip opened with Enter is counted (${kev().join(", ")}, #94)`);
      // "/" on the card opens search, as its hint says
      await fresh();
      await page.keyboard.press("/");
      const sl = await page.waitForFunction(() => document.activeElement?.id === "search", null, { timeout: 3_000 }).then(() => true, () => false);
      check(sl && await introGone(), `keyboard: "/" on the intro card closes it and focuses search (${sl}, #95)`);
    }
    await ctx.close();
  }

  // sharing (#97): a panel's Share button opens the dialog for that place; WhatsApp, X and LinkedIn links carry the view
  // and their own utm_source; the copied link drops the visitor's own tag; a picture of a narrow window still fits its caption
  for (const vp of [{ name: "desktop", width: 1440, height: 900 }, { name: "mobile", width: 390, height: 844, isMobile: true, hasTouch: true }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
    await ctx.route("**/e", (r) => r.fulfill({ status: 204 })); await ctx.route("**/log", (r) => r.fulfill({ status: 204 }));
    // a stand-in share sheet records what it was given; window.__shareError makes it fail with that error name
    await ctx.addInitScript(() => {
      window.__shared = null;
      navigator.share = async (d) => {
        window.__shared = { url: d.url, text: d.text, files: d.files?.length ?? 0, types: (d.files ?? []).map((f) => f.type) };
        if (window.__shareError) { const e = new Error("stub"); e.name = window.__shareError; throw e; }
      };
      navigator.canShare = (d) => !d?.files || d.files.every((f) => f.type === "image/png");
    });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[${vp.name} share] ${e.message}`));
    await page.goto(url + "?utm_source=linkedin#sel=city:mumbai", { waitUntil: "load" });
    await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
    await page.waitForSelector("#panel:not([hidden]) .pshare", { timeout: 30_000 });
    await (vp.hasTouch ? page.tap("#panel .pshare") : page.click("#panel .pshare"));
    await page.waitForSelector("#share:not([hidden]) .sh-apps a", { timeout: 5_000 }).catch(() => {});
    const sh = await page.evaluate(() => ({
      apps: Object.fromEntries([...document.querySelectorAll("#share .sh-apps a")].map((a) => [a.id, decodeURIComponent(a.getAttribute("href"))])),
      blank: [...document.querySelectorAll("#share .sh-apps a")].every((a) => a.target === "_blank" && /noopener/.test(a.rel)),
      link: document.getElementById("shareUrl")?.value ?? "",
      ink: getComputedStyle(document.getElementById("shareUrl")).color,
    }));
    // the link's text must be dark ink on the cream field, not the dialog's light text (#111)
    const lum = (c) => { const [r, g, b] = (c.match(/\d+/g) ?? []).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
    check(lum(sh.ink) < 0.3, `${vp.name}: the share link field's text is dark and readable (${sh.ink}, #111)`);
    // keyboard focus: a dark ring on the cream body, the gold ring in the navy header (#113)
    await page.focus("#shareUrl"); await page.keyboard.press("Tab");
    const ringBody = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return { id: document.activeElement.id, c: s.outlineColor, w: s.outlineWidth, st: s.outlineStyle }; });
    await page.focus("#share .mh .x"); await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Tab");
    const ringHead = await page.evaluate(() => { const a = document.activeElement; return { x: a.matches("#share .mh .x"), c: getComputedStyle(a).outlineColor }; });
    check(ringBody.id === "shCopy" && ringBody.st === "solid" && ringBody.w === "2px" && lum(ringBody.c) < 0.3 && ringHead.x && lum(ringHead.c) > 0.7,
      `${vp.name}: the keyboard focus ring is dark on the cream dialog and gold in its navy header (${JSON.stringify({ ringBody, ringHead })}, #113)`);
    const tagged = (id, src) => (sh.apps[id] ?? "").includes(`utm_source=${src}#`) && (sh.apps[id] ?? "").includes("sel=city%3Amumbai");
    check(tagged("sh-whatsapp", "whatsapp") && /^https:\/\/wa\.me\/\?text=Mumbai on indiaciv/.test(sh.apps["sh-whatsapp"]) && tagged("sh-x", "x") && tagged("sh-linkedin", "linkedin") && sh.blank,
      `${vp.name}: a panel's Share opens WhatsApp, X and LinkedIn links to that place, each with its own tag (${JSON.stringify(sh.apps).slice(0, 220)}, #97)`);
    check(!sh.link.includes("utm_source") && sh.link.includes("sel=city%3Amumbai"), `${vp.name}: the copied link names the place and drops the visitor's own tag (${sh.link}, #97)`);
    const lq = (h) => { try { const u = new URL(h); return u.searchParams.get("sel") + "|" + u.hash.includes("sel=city%3Amumbai"); } catch { return ""; } };
    const waUrl = (sh.apps["sh-whatsapp"] ?? "").split("\n")[1] ?? "";
    check(lq(sh.link) === "city:mumbai|true" && lq(waUrl) === "city:mumbai|true",
      `${vp.name}: shared links name the place in the query too, for its own preview card (${sh.link}, #99)`);
    await page.click("#shSnap");
    await page.waitForSelector("#share .sh-img", { timeout: 10_000 }).catch(() => {});
    const pic = await page.evaluate(async () => {
      const img = document.querySelector("#share .sh-img"); if (!img) return null;
      await img.decode().catch(() => {});
      const map = document.getElementById("map");
      return { extra: img.naturalHeight - map.height, w: img.naturalWidth, mapW: map.width, dpr: devicePixelRatio };
    });
    // the caption bar is one line (34 px) when it fits and two (54 px) on a narrow phone picture, so the address never overlaps the credits
    const want = vp.isMobile ? 54 : 34;
    check(!!pic && pic.w === pic.mapW && Math.abs(pic.extra - want * pic.dpr) <= 1, `${vp.name}: the picture has a ${want} px caption bar with the address (${JSON.stringify(pic)}, #97)`);
    if (!vp.isMobile) {
      // the stubbed share sheet: Share… sends the tagged link, Share picture sends one PNG, cancelling shows no message
      const shared = async (sel) => {
        await page.evaluate(() => { window.__shared = null; const t = document.getElementById("toast"); t.hidden = true; t.textContent = ""; });
        await page.click(sel);
        await page.waitForFunction(() => window.__shared !== null, null, { timeout: 3_000 }).catch(() => {});
        return page.evaluate(() => window.__shared);
      };
      const toastText = () => page.evaluate(() => { const t = document.getElementById("toast"); return t.hidden ? "" : t.textContent; });
      const nat = await shared("#shNative");
      check(!!nat && nat.url.includes("utm_source=share#") && nat.url.includes("sel=city%3Amumbai") && nat.files === 0,
        `desktop: Share… hands the share sheet the place's link tagged utm_source=share (${JSON.stringify(nat)}, #97)`);
      const pi = await shared("#shSharePic");
      check(!!pi && pi.files === 1 && pi.types[0] === "image/png", `desktop: Share picture hands the share sheet one PNG (${JSON.stringify(pi)}, #97)`);
      await page.evaluate(() => { window.__shareError = "AbortError"; });
      await shared("#shNative"); await page.waitForTimeout(200);
      const t1 = await toastText();
      await page.evaluate(() => { window.__shareError = "NotAllowedError"; });
      await shared("#shNative"); await page.waitForTimeout(200);
      const t2 = await toastText();
      check(!/Sharing didn't work/.test(t1) && /Sharing didn't work/.test(t2), `desktop: cancelling the share sheet says nothing, a failure says so ("${t1}" / "${t2}", #97)`);
      // picking another place and sharing at once shares that place, not the one before (the address is written at once)
      await page.click("#share .x");
      await page.click('#panel .ph a[data-sel^="state:"]');
      await page.waitForFunction(() => /Maharashtra/.test(document.querySelector("#panel .ph h2")?.textContent ?? ""), null, { timeout: 5_000 }).catch(() => {});
      await page.click("#panel .pshare");
      const now = await page.evaluate(() => ({ link: document.getElementById("shareUrl")?.value ?? "", wa: decodeURIComponent(document.getElementById("sh-whatsapp")?.getAttribute("href") ?? "") }));
      check(now.link.includes("sel=state%3AMH") && now.wa.includes("sel=state%3AMH") && /Maharashtra on indiaciv/.test(now.wa),
        `desktop: sharing right after picking another place shares that place (${now.link}, #97)`);
    }
    await ctx.close();
  }

  // a shared link's query (#99): a link with only the query opens that place, and the address keeps no stale place
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await ctx.route("**/e", (r) => r.fulfill({ status: 204 })); await ctx.route("**/log", (r) => r.fulfill({ status: 204 }));
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[query link] ${e.message}`));
    await page.goto(url + "?sel=state%3AKL&lens=literacy&utm_source=test", { waitUntil: "load" });
    await page.waitForFunction(() => /Kerala/.test(document.querySelector("#panel:not([hidden]) .ph h2")?.textContent ?? ""), null, { timeout: 30_000 }).catch(() => {});
    const a = await page.evaluate(() => ({ h2: document.querySelector("#panel:not([hidden]) .ph h2")?.textContent?.trim(), search: location.search, lens: document.querySelector("#quickbar .qbtn.on")?.dataset.lens ?? "", hash: location.hash }));
    check(a.h2 === "Kerala" && a.search === "?utm_source=test" && a.hash.includes("sel=state%3AKL") && a.hash.includes("lens=literacy"),
      `a link with the place in its query opens it, and the address keeps only the tag (${JSON.stringify(a)}, #99)`);
    // the hash wins over the query when both are there (an old address with a newer view)
    await page.goto(url + "?sel=state%3AKL#sel=city%3Amumbai", { waitUntil: "load" });
    await page.waitForFunction(() => !!document.querySelector("#panel:not([hidden]) .ph h2"), null, { timeout: 30_000 }).catch(() => {});
    const b = await page.evaluate(() => ({ h2: document.querySelector("#panel:not([hidden]) .ph h2")?.textContent?.trim(), search: location.search }));
    check(b.h2 === "Mumbai" && b.search === "", `with both, the hash's place opens and the query is dropped (${JSON.stringify(b)}, #99)`);
    // a history view shares as history, not as the lens left set behind it
    await page.goto(url + "#lens=literacy&mode=history&year=1650", { waitUntil: "load" });
    await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
    await page.evaluate(() => document.getElementById("intro")?.remove());
    await page.click("#btnShare").catch(() => {});
    const hl = await page.evaluate(() => document.getElementById("shareUrl")?.value ?? "");
    const hq = (() => { try { return new URL(hl).search; } catch { return ""; } })();
    check(hq === "?mode=history", `a history view's link names history, not the lens behind it (${hl}, #99)`);
    // every lens on the map has a preview card with its name and description: scripts/og/lenses.json must match the lens
    // picker. Indicator and monsoon lenses change with the monthly data refresh, and scripts/og/views.mjs names them from
    // the data files at build time, so only their ids are compared (a data refresh never fails here).
    await page.keyboard.press("Escape");
    await page.click("#btnLenses").catch(() => {});
    await page.waitForSelector("#lensPicker .lcard[data-lens]", { timeout: 5_000 }).catch(() => {});
    const onMap = await page.$$eval("#lensPicker .lcard[data-lens]", (cs) => cs.filter((c) => !c.dataset.lens.startsWith("mode:")).map((c) => {
      const name = c.querySelector(".lname")?.textContent?.trim() ?? "", t = c.getAttribute("title") ?? "";
      return { id: c.dataset.lens, name, desc: t && t !== name ? t : undefined };
    }));
    const listed = new Map(JSON.parse(readFileSync("scripts/og/lenses.json", "utf8")).map((l) => [l.id, l]));
    const fromData = (id) => id.startsWith("ind:") || id.startsWith("monsoon");
    const stale = onMap.filter((l) => { const x = listed.get(l.id); return !x || (!fromData(l.id) && (x.name !== l.name || x.desc !== l.desc)); }).map((l) => l.id);
    const gone = [...listed.keys()].filter((id) => !fromData(id) && !onMap.some((l) => l.id === id));
    check(onMap.length > 100 && !stale.length && !gone.length,
      `every lens has a preview card with its current name and description (new or changed: ${stale.join(", ") || "none"}; gone: ${gone.join(", ") || "none"}; to fix run npm run build && node scripts/og/make.mjs --lenses, #99)`);
    await ctx.close();
  }

  // the single-file build inside a sandboxed srcdoc frame (as in a chat): its address can't be rewritten, yet Share opens
  // and gives a view code built from the map's own state (#97)
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await ctx.newPage();
    const frameErrors = [];
    page.on("pageerror", (e) => frameErrors.push(e.message));
    await page.setContent(`<iframe id="f" sandbox="allow-scripts" style="width:1260px;height:840px;border:0"></iframe>`);
    await page.evaluate((html) => { document.getElementById("f").srcdoc = html; }, readFileSync("dist/index.html", "utf8"));
    const fr = page.frameLocator("#f");
    await fr.locator("#btnExplore").click({ timeout: 60_000 }).catch((e) => frameErrors.push("explore: " + e.message));
    await fr.locator("#btnShare").click({ timeout: 10_000 }).catch((e) => frameErrors.push("share: " + e.message));
    const st = await fr.locator("#share").evaluate((m) => ({ hidden: m.hidden, code: document.getElementById("shareUrl")?.value ?? "" }), null, { timeout: 5_000 }).catch(() => null);
    check(!!st && !st.hidden && /^#x=-?\d/.test(st.code) && frameErrors.length === 0,
      `single file in a sandboxed frame: Share opens with a view code and no errors (${JSON.stringify(st)} ${frameErrors.join(" | ").slice(0, 200)}, #97)`);
    // a place picked in the frame stays in the code (the frame has no address to read it from), and there are no app buttons
    await fr.locator("#share .x").click({ timeout: 5_000 }).catch(() => {});
    await fr.locator("#search").fill("Mumbai").catch(() => {});
    await fr.locator("#results .res[data-i]").first().waitFor({ timeout: 10_000 }).catch(() => {});
    await fr.locator("#search").press("Enter").catch(() => {});
    await fr.locator("#panel:not([hidden]) .pshare").click({ timeout: 10_000 }).catch((e) => frameErrors.push("pshare: " + e.message));
    const ps = await fr.locator("#share").evaluate((m) => ({ hidden: m.hidden, code: document.getElementById("shareUrl")?.value ?? "", apps: !!m.querySelector(".sh-apps") }), null, { timeout: 5_000 }).catch(() => null);
    check(!!ps && !ps.hidden && ps.code.includes("sel=city%3Amumbai") && !ps.apps && frameErrors.length === 0,
      `single file in a sandboxed frame: a panel's Share gives a code naming the place, with no app buttons (${JSON.stringify(ps)} ${frameErrors.join(" | ").slice(0, 200)}, #97)`);
    await ctx.close();
  }

  // search-friendly pages (#101): built with the site, listed in sitemap.xml, plain text facts with sources, and a link
  // that opens the same place on the map; robots.txt allows crawling and points to the sitemap, and the home page keeps
  // Google Search Console's verification tag (#115)
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    // the map link opens the map, which sends a page view (#94) and could send a failure report: the preview server has neither endpoint
    const sends = [];
    await ctx.route("**/e", (r) => { try { sends.push(JSON.parse(r.request().postData() || "null")); } catch { sends.push(null); } return r.fulfill({ status: 204 }); });
    await ctx.route("**/log", (r) => r.fulfill({ status: 204 }));
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[pages] ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`[pages] console: ${m.text()}`); });
    const get = async (p) => { const r = await page.request.get(url + p); return { status: r.status(), text: await r.text() }; };
    const robots = await get("robots.txt"), sm = await get("sitemap.xml");
    const locs = [...sm.text.matchAll(/<loc>https:\/\/indiaciv\.3yp\.workers\.dev(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
    const home = await get("");
    check(home.status === 200 && /<meta name="google-site-verification" content="[^"]+"/.test(home.text), `pages: the built home page has Google Search Console's verification tag (#115)`);
    check(robots.status === 200 && /Allow: \/\n/.test(robots.text) && /Sitemap: https:\/\/indiaciv\.3yp\.workers\.dev\/sitemap\.xml/.test(robots.text), `pages: robots.txt allows crawling and points to the sitemap (#101, #115)`);
    check(sm.status === 200 && locs.includes("/india/maharashtra/") && locs.includes("/india/city/mumbai/") && locs.length >= 80, `pages: sitemap.xml lists the state and city pages (${locs.length} addresses, #101)`);
    // every address in the sitemap is a page that exists
    const missing = [];
    for (const l of locs) { const r = await page.request.get(url + l.slice(1)); if (r.status() !== 200) missing.push(`${l} ${r.status()}`); }
    check(missing.length === 0, `pages: every sitemap address answers 200 (${missing.slice(0, 5).join(", ") || "all"}, #101)`);
    await page.goto(url + "india/maharashtra/", { waitUntil: "load" });
    const st = await page.evaluate(() => ({ h1: document.querySelector("h1")?.textContent, canon: document.querySelector("link[rel=canonical]")?.href, svg: document.querySelectorAll("svg.shape rect").length,
      rows: document.querySelectorAll("table tbody tr").length, src: [...document.querySelectorAll("td.s")].every((td) => /\d{4}/.test(td.textContent)), cta: document.querySelector("a.cta")?.getAttribute("href") }));
    check(st.h1 === "Maharashtra" && st.canon === "https://indiaciv.3yp.workers.dev/india/maharashtra/" && st.svg > 20 && st.rows >= 20 && st.src && st.cta === "/#sel=state:MH",
      `pages: the Maharashtra page has its facts with a source and year on every row, its shape and a map link (${JSON.stringify(st)}, #101)`);
    await page.click("a.cta");
    await page.waitForFunction(() => /Maharashtra/.test(document.querySelector("#panel:not([hidden]) h2")?.textContent ?? ""), null, { timeout: 30_000 }).catch(() => {});
    const opened = await page.evaluate(() => ({ panel: document.querySelector("#panel:not([hidden]) h2")?.textContent ?? "", intro: !!document.querySelector("#intro .card") && !document.getElementById("intro").classList.contains("gone") }));
    check(/Maharashtra/.test(opened.panel) && !opened.intro, `pages: "Open on the map" opens Maharashtra's panel on the map (${JSON.stringify(opened)}, #101)`);
    const fromPages = sends.find((b) => b?.ev?.some((e) => e[0] === "view"));
    check(fromPages?.ref === "site-pages" && fromPages.ev.some((e) => e[0] === "view" && e[1] === "link"),
      `pages: the map opened from a state page counts as a link view from site-pages (${JSON.stringify(fromPages ? { ref: fromPages.ref, ev: fromPages.ev } : null)}, #94)`);
    await page.goto(url + "india/city/mumbai/", { waitUntil: "load" });
    const ct = await page.evaluate(() => ({ h1: document.querySelector("h1")?.textContent, rows: document.querySelectorAll("table tbody tr").length, state: document.querySelector(".key a")?.getAttribute("href"), cta: document.querySelector("a.cta")?.getAttribute("href") }));
    check(ct.h1 === "Mumbai" && ct.rows >= 3 && ct.state === "/india/maharashtra/" && ct.cta === "/#sel=city:mumbai", `pages: the Mumbai page has its sectors and links to its state and the map (${JSON.stringify(ct)}, #101)`);
    await ctx.close();
  }
  // the top bar's buttons show their labels at laptop widths without overlapping (#98)
  for (const width of [1024, 1280, 1366]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 } });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[labels ${width}] ${e.message}`));
    await page.goto(url + "#x=0&y=-50&z=0.32", { waitUntil: "load" });
    await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
    const lb = await page.evaluate(() => {
      const bs = [...document.querySelectorAll("#topbar .brand, #stats .stat, #topbar button, #topbar .search")].filter((b) => b.getClientRects().length && !b.closest("#results")).map((b) => ({ id: b.id || b.dataset.stat || b.className, r: b.getBoundingClientRect(), tl: b.querySelector(".tl") }));
      const tbBottom = document.getElementById("topbar").getBoundingClientRect().bottom;
      const acts = bs.filter((b) => b.r.left > 0 && b.tl);
      const unlabelled = acts.filter((b) => { const t = b.tl.getBoundingClientRect(); return !b.tl.getClientRects().length || t.width < 10 || t.right > b.r.right + 1 || t.bottom > Math.min(b.r.bottom, tbBottom) + 0.5; }).map((b) => b.id);
      const sorted = bs.sort((a, b) => a.r.left - b.r.left), overlaps = [];
      for (let i = 1; i < sorted.length; i++) if (sorted[i].r.left < sorted[i - 1].r.right - 0.5) overlaps.push(`${sorted[i - 1].id}/${sorted[i].id}`);
      return { labelled: acts.map((b) => b.id).sort().join(","), unlabelled, overlaps, offscreen: bs.filter((b) => b.r.right > innerWidth).map((b) => b.id) };
    });
    check(lb.labelled === "btnAdvisors,btnAlmanac,btnCompare,btnHelp,btnPedia,btnQuiz,btnRank,btnShare" && !lb.unlabelled.length && !lb.overlaps.length && !lb.offscreen.length, `${width} px: every top-bar button shows its label inside the button and the bar, with no overlap between the brand, chips, search and buttons (${JSON.stringify(lb)}, #98)`);
    // the narrower search box still gets a results list whose rows fit their text
    const clipped = [];
    for (const q of ["pune", "thiruvananthapuram", "varanasi airport"]) {
      await page.fill("#search", q); await page.waitForSelector("#results.open .res", { timeout: 5_000 }).catch(() => {});
      clipped.push(...await page.evaluate((q) => [...document.querySelectorAll("#results .res")].flatMap((r) => { const rr = r.getBoundingClientRect();
        return [...r.children].filter((c) => { const cr = c.getBoundingClientRect(); return cr.right > rr.right + 0.5 || c.scrollWidth > c.clientWidth + 1; }).map((c) => `${q}: ${c.textContent}`); }), q));
      const box = await page.evaluate(() => { const r = document.getElementById("results").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; });
      if (!box) clipped.push(`${q}: list off screen`);
    }
    await page.fill("#search", "");
    check(!clipped.length, `${width} px: search results fit their rows and the screen with the narrower search box (${clipped.slice(0, 4).join(" | ") || "none clipped"}, #98)`);
    await ctx.close();
  }
  // on a 375 px phone, History and Advisors are one tap away in the header (#98)
  {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[phone header] ${e.message}`));
    await page.goto(url, { waitUntil: "load" });
    await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
    await page.tap("#btnExplore");
    await page.waitForFunction(() => getComputedStyle(document.getElementById("intro")).display === "none", null, { timeout: 5_000 }).catch(() => {});
    const glow = await page.evaluate(() => [getComputedStyle(document.getElementById("btnHistM")).animationName, getComputedStyle(document.querySelector('#quickbar [data-lens="mode:history"]')).animationName].join(","));
    await page.tap('#quickbar [data-lens="gdp"]'); await page.waitForTimeout(400); // a lens of the visitor's own, kept after history
    const vis = await page.evaluate(() => ["btnHistM", "btnAdvM"].map((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && r.right <= innerWidth; }));
    await page.tap("#btnHistM");
    const h1 = await page.waitForFunction(() => !document.getElementById("timeline").hidden && document.getElementById("btnHistM").getAttribute("aria-pressed") === "true", null, { timeout: 5_000 }).then(() => true, () => false);
    const glowOff = await page.evaluate(() => !document.documentElement.classList.contains("hist-hint"));
    await page.tap("#btnHistM");
    const h2 = await page.waitForFunction(() => document.getElementById("timeline").hidden && document.getElementById("btnHistM").getAttribute("aria-pressed") === "false" && location.hash.includes("lens=gdp"), null, { timeout: 5_000 }).then(() => true, () => false);
    check(vis.every(Boolean) && h1 && h2, `phone: History and Advisors are header buttons, and History opens history mode in one tap and closes it back to the visitor's lens (${JSON.stringify({ vis, h1, h2 })}, #98)`);
    check(glow === "histglow,histglow" && glowOff, `phone: History (header and quick bar) glows on a first visit until it is opened (${glow}, ${glowOff}, #98)`);
    await page.tap("#btnAdvM");
    const adv = await page.waitForFunction(() => { const a = document.querySelector(".adv"); return !!a && !a.hidden && a.getClientRects().length > 0; }, null, { timeout: 10_000 }).then(() => true, () => false);
    check(adv, `phone: the Advisors header button opens the advisors in one tap (#98)`);
    // the Advisors drawer is parchment too: in the Economy briefing, keyboard focus gets the dark ring on a Map button and on a Map button in a small-multiples card (#113)
    await page.tap(".adv .adv-card");
    const brief = await page.waitForSelector(".adv .mcell .mh .lensbtn", { timeout: 10_000 }).then(() => true, () => false);
    await page.keyboard.press("Shift");
    const advRing = await page.evaluate(() => [".adv .lensbtn:not(.mcell .lensbtn)", ".adv .mcell .mh .lensbtn"].map((q) => {
      const a = document.querySelector(q); if (!a) return { q, missing: true };
      a.scrollIntoView({ block: "center" }); a.focus();
      const c = getComputedStyle(a); const [r, g, b] = (c.outlineColor.match(/\d+/g) ?? []).map(Number);
      return { q, fv: a.matches(":focus-visible"), st: c.outlineStyle, lum: Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) / 2.55) / 100 };
    }));
    check(brief && advRing.every((x) => x.fv && x.st === "solid" && x.lum < 0.3), `phone: focused controls in an advisor's briefing get the dark focus ring (${JSON.stringify(advRing)}, #113)`);
    await ctx.close();
    // under reduced motion the glow is a still outline
    const rctx = await browser.newContext({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    const rp = await rctx.newPage();
    await rp.goto(url, { waitUntil: "load" }); await rp.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
    await rp.tap("#btnExplore"); await rp.waitForTimeout(700);
    const still = await rp.evaluate(() => { const c = getComputedStyle(document.getElementById("btnHistM")); return { anim: c.animationName, shadow: c.boxShadow }; });
    check(still.anim === "none" && still.shadow !== "none", `phone, reduced motion: History has a still outline instead of the glow (${JSON.stringify(still)}, #98)`);
    // History from 3D leaves 3D first, so the timeline never covers the 3D controls
    const webgl = await rp.evaluate(() => { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); });
    if (!webgl) console.log("SKIP phone History from 3D: this browser has no WebGL");
    else {
      await rp.evaluate(() => document.getElementById("z3d").click());
      const in3d = await rp.waitForFunction(() => document.body.classList.contains("v3d"), null, { timeout: 30_000 }).then(() => true, () => false);
      await rp.tap("#btnHistM");
      const out = await rp.waitForFunction(() => !document.body.classList.contains("v3d") && !document.getElementById("timeline").hidden, null, { timeout: 10_000 }).then(() => true, () => false);
      check(in3d && out, `phone: History in 3D leaves 3D and opens history mode (${in3d}, ${out}, #98)`);
    }
    await rctx.close();
  }
  // "Where are you from?" (#96): shown after Explore, finds a city or district and flies there with its panel open; put
  // away by ✕ or a tap on the map, and not shown after Escape
  for (const vp of [{ name: "desktop", width: 1440, height: 900 }, { name: "mobile", width: 390, height: 844, isMobile: true, hasTouch: true }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[${vp.name} hometown] ${e.message}`));
    await page.route("**/log", (r) => r.fulfill({ status: 204 }));
    // visit counts (#94): what this page load sent, once the tab is hidden
    const sends = [];
    await page.route("**/e", (r) => { try { sends.push(JSON.parse(r.request().postData() || "null")); } catch { sends.push(null); } return r.fulfill({ status: 204 }); });
    const sent = async () => {
      const evs = () => sends.flatMap((b) => (b?.ev ?? []).map((e) => e[0] + (e[1] ? ":" + e[1] : "")));
      await page.evaluate(() => dispatchEvent(new Event("pagehide")));
      for (let k = 0; k < 60 && !evs().some((e) => e.startsWith("time")); k++) await page.waitForTimeout(50);
      return evs();
    };
    const tap = (s) => (vp.hasTouch ? page.tap(s) : page.click(s));
    const fresh = async () => { sends.length = 0; await page.goto("about:blank"); await page.goto(url, { waitUntil: "load" }); await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {}); await page.waitForSelector("#btnExplore", { state: "visible", timeout: 10_000 }); };
    const shown = () => page.evaluate(() => !document.getElementById("hometown").hidden);
    await fresh(); await tap("#btnExplore");
    const s1 = await shown() && await page.evaluate(() => document.activeElement?.id !== "htInput"); // a click or tap leaves it unfocused
    await tap("#htInput"); await page.keyboard.type("pune dis");
    await page.waitForSelector("#htList .res[data-i]", { timeout: 5_000 }).catch(() => {});
    const first = await page.evaluate(() => document.querySelector("#htList .res[data-i] .nm")?.textContent ?? "");
    await tap("#htList .res[data-i]");
    const pick = await page.waitForFunction(() => /Pune/.test(document.querySelector("#panel:not([hidden]) h2")?.textContent ?? "") && location.hash.includes("sel=district"), null, { timeout: 10_000 }).then(() => true, () => false);
    check(s1 && first === "Pune district" && pick && !(await shown()), `${vp.name}: "Where are you from?" shows after Explore, finds Pune district and opens it on the map (${JSON.stringify({ s1, first, pick })}, #96)`);
    const ev1 = await sent();
    check(ev1.includes("click:hometown-pick") && !ev1.includes("search"), `${vp.name}: a pick from the prompt counts as hometown-pick, not as a search (${ev1.join(", ")}, #94, #96)`);
    await fresh(); await tap("#btnExplore"); await tap("#htClose");
    const c1 = !(await shown()) && await page.evaluate(() => !["search", "btnSearch"].includes(document.activeElement?.id)); // ✕ by pointer moves no focus
    const ev2 = await sent();
    check(ev2.includes("click:hometown-close"), `${vp.name}: ✕ on the prompt counts as hometown-close (${ev2.join(", ")}, #94, #96)`);
    await fresh(); await tap("#btnExplore");
    const box = await page.locator("#map").boundingBox();
    await (vp.hasTouch ? page.touchscreen.tap(box.x + box.width - 60, box.y + box.height / 2) : page.mouse.click(box.x + box.width - 120, box.y + box.height / 2));
    const c2 = !(await shown());
    await fresh(); await page.keyboard.press("Escape"); await page.waitForTimeout(100);
    const c3 = !(await shown());
    check(c1 && c2 && c3, `${vp.name}: the prompt goes with ✕ or a tap on the map, and is not shown after Escape (${JSON.stringify({ c1, c2, c3 })}, #96)`);
    if (!vp.hasTouch) {
      // keyboard: Enter on the card is Explore; arrows and Enter pick a place; Escape puts the prompt away and moves to search
      await fresh(); await page.keyboard.press("Enter"); await page.waitForTimeout(100);
      const k0 = await page.evaluate(() => document.activeElement?.id);
      await page.keyboard.type("jaipur"); await page.keyboard.press("Enter");
      const k1 = await page.waitForFunction(() => /Jaipur/.test(document.querySelector("#panel:not([hidden]) h2")?.textContent ?? ""), null, { timeout: 10_000 }).then(() => true, () => false);
      const kev = await sent();
      check(kev.includes("click:hometown-pick") && !kev.includes("search"), `keyboard: a pick with Enter counts as hometown-pick too (${kev.join(", ")}, #94, #96)`);
      await fresh(); await page.keyboard.press("Enter"); await page.waitForTimeout(100);
      await page.keyboard.press("Escape");
      const k2 = await page.evaluate(() => ({ gone: document.getElementById("hometown").hidden, focus: document.activeElement?.id, panel: !document.getElementById("panel").hidden }));
      check(k0 === "htInput" && k1 && k2.gone && k2.focus === "search" && !k2.panel, `keyboard: Enter on the intro card puts focus in the prompt, Enter picks a place, Escape puts it away and focuses search (${JSON.stringify({ k0, k1, ...k2 })}, #96)`);
      // anything else the visitor turns to puts it away: Escape with focus on the page, search, the History lens, a chip
      const after = async (act) => { await fresh(); await page.click("#btnExplore"); const s0 = await shown(); await act(); await page.waitForTimeout(150); return s0 && !(await shown()); };
      const o = {
        escape: await after(() => page.keyboard.press("Escape")),
        search: await after(() => page.click("#search")),
        history: await after(() => page.click('#quickbar [data-lens="mode:history"]')),
        chip: await after(async () => { await page.click("[data-stat=gold]"); await page.keyboard.press("Escape"); }),
      };
      check(Object.values(o).every(Boolean), `desktop: Escape on the page, search, History and a top-bar chip each put the prompt away (${JSON.stringify(o)}, #96)`);
      // a dialog opened while the intro card was up (a /#quiz link pasted into the tab): Explore does not put the prompt over it
      await fresh(); await page.evaluate(() => { location.hash = "#quiz"; });
      await page.waitForSelector("#quiz:not([hidden])", { timeout: 15_000 }).catch(() => {});
      await page.keyboard.press("Enter"); await page.waitForTimeout(200);
      const q = await page.evaluate(() => ({ quiz: !document.getElementById("quiz").hidden, prompt: !document.getElementById("hometown").hidden, focus: document.activeElement?.id }));
      check(q.quiz && !q.prompt && q.focus === "quizIn", `desktop: Explore does not show the prompt over an open dialog, which gets the focus (${JSON.stringify(q)}, #96)`);
      // the same for a place's panel or the Advisors drawer that a pasted link opened under the card
      for (const [hash, sel] of [["#x=0&y=0&z=2&sel=city:mumbai", "#panel"], ["#adv=economy", "aside.adv"]]) {
        await fresh(); await page.evaluate((h) => { location.hash = h; }, hash);
        await page.waitForSelector(`${sel}:not([hidden])`, { timeout: 15_000 }).catch(() => {});
        await page.keyboard.press("Enter"); await page.waitForTimeout(200);
        const v = await page.evaluate((sel) => ({ view: !!document.querySelector(`${sel}:not([hidden])`), prompt: !document.getElementById("hometown").hidden, focusIn: !!document.activeElement?.closest(sel) }), sel);
        check(v.view && !v.prompt && v.focusIn, `desktop: Explore over a view a pasted ${hash} link opened leaves the prompt hidden and focuses that view (${JSON.stringify(v)}, #96)`);
      }
      // the "Find your district" tile over a pasted /#quiz: the quiz keeps the focus, the prompt stays hidden
      await fresh(); await page.evaluate(() => { location.hash = "#quiz"; });
      await page.waitForSelector("#quiz:not([hidden])", { timeout: 15_000 }).catch(() => {});
      await page.click('[data-start="find"]'); await page.waitForTimeout(200);
      const fq = await page.evaluate(() => ({ quiz: !document.getElementById("quiz").hidden, prompt: !document.getElementById("hometown").hidden, focusIn: !!document.activeElement?.closest("#quiz") }));
      check(fq.quiz && !fq.prompt && fq.focusIn, `desktop: the Find tile over an open dialog leaves the prompt hidden and focuses the dialog (${JSON.stringify(fq)}, #96)`);
      // the Find tile with a place's panel open (a pasted sel= link): the prompt sits beside the side panel, never over it
      const beside = {};
      for (const w of [920, 1024, 1440]) {
        await page.setViewportSize({ width: w, height: 800 });
        await fresh(); await page.evaluate(() => { location.hash = "#x=0&y=0&z=2&sel=city:mumbai"; });
        await page.waitForSelector("#panel:not([hidden])", { timeout: 15_000 }).catch(() => {});
        await page.click('[data-start="find"]'); await page.waitForTimeout(200);
        beside[w] = await page.evaluate(() => { const a = document.getElementById("hometown").getBoundingClientRect(), b = document.getElementById("panel").getBoundingClientRect();
          return !document.getElementById("hometown").hidden && !document.getElementById("panel").hidden && a.right <= b.left && a.right <= document.getElementById("layersWrap").getBoundingClientRect().left && a.left >= 0 && document.activeElement?.id === "htInput"; });
      }
      await page.setViewportSize({ width: vp.width, height: vp.height });
      check(beside[920] && beside[1024] && beside[1440], `desktop: the Find tile with a place's panel open puts the prompt beside the panel and the Layers button, not over them (${JSON.stringify(beside)}, #96)`);
      // Tab order follows the screen: the prompt sits between the top bar and the lens bar
      await fresh(); await page.keyboard.press("Enter"); await page.waitForTimeout(100);
      await page.keyboard.press("Shift+Tab");
      const back = await page.evaluate(() => !!document.activeElement?.closest("#topbar"));
      await page.focus("#htClose"); await page.keyboard.press("Tab");
      const fwd = await page.evaluate(() => !!document.activeElement?.closest("#quickbar"));
      check(back && fwd, `keyboard: Shift+Tab from the prompt goes to the top bar, Tab from its ✕ to the lens bar (${JSON.stringify({ back, fwd })}, #96)`);
    } else {
      // a tap on Explore over a pasted /#quiz dialog does not focus its text field (no phone keyboard pops up)
      await fresh(); await page.evaluate(() => { location.hash = "#quiz"; });
      await page.waitForSelector("#quiz:not([hidden])", { timeout: 15_000 }).catch(() => {});
      await tap("#btnExplore"); await page.waitForTimeout(200);
      const q = await page.evaluate(() => ({ quiz: !document.getElementById("quiz").hidden, prompt: !document.getElementById("hometown").hidden, focus: document.activeElement?.tagName + "#" + document.activeElement?.id }));
      check(q.quiz && !q.prompt && q.focus !== "INPUT#quizIn", `mobile: a tap on Explore over an open dialog keeps the prompt hidden and does not focus its text field (${JSON.stringify(q)}, #96)`);
    }
    await ctx.close();
  }

  // daily "Guess the district" quiz (#100): nothing of it loads before it is opened; a wrong guess shows its distance and
  // direction and adds a clue; the right one ends the game with a spoiler-free result to share; the result stays after a
  // reload; "Show on the map" opens the district; a /#quiz link opens it straight away. ?debug exposes today's answer.
  for (const vp of [{ name: "desktop", width: 1280, height: 900 }, { name: "mobile", width: 390, height: 844, isMobile: true, hasTouch: true }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: url.replace(/\/$/, "") }).catch(() => {});
    await ctx.route("**/e", (r) => r.fulfill({ status: 204 })); // visit counts (#94) have no endpoint on the local server
    await ctx.route("**/log", (r) => r.fulfill({ status: 204 }));
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[quiz ${vp.name}] ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`[quiz ${vp.name}] console: ${m.text()}`); });
    const quizFiles = () => page.evaluate(() => performance.getEntriesByType("resource").filter((r) => /\/quiz-[\w-]+\.(js|css)$/.test(r.name)).length);
    const start = async () => {
      await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
      await page.evaluate(() => document.querySelector("#intro .go")?.click()); await page.waitForTimeout(400);
      if (vp.isMobile) { await page.tap("#btnMenu"); await page.waitForTimeout(200); }
      await page.evaluate(() => document.getElementById("btnQuiz").scrollIntoView());
      await (vp.hasTouch ? page.tap("#btnQuiz") : page.click("#btnQuiz"));
    };
    await page.goto(url + "?debug", { waitUntil: "load" });
    await page.waitForSelector("#loading", { state: "detached", timeout: 30_000 }).catch(() => {});
    check((await quizFiles()) === 0, `quiz ${vp.name}: no quiz code is loaded before it is opened (#100)`);
    await start();
    await page.waitForSelector("#quizIn", { timeout: 15_000 }).catch(() => {});
    const q = await page.evaluate(() => window.__quiz ?? null);
    const first = await page.evaluate(() => ({ clues: document.querySelectorAll(".qclues li:not(.lock)").length, shape: document.getElementById("quizShape")?.width ?? 0, map: document.getElementById("quizMap")?.height ?? 0 }));
    check(!!q && (await quizFiles()) >= 1 && first.clues === 1 && first.shape > 0 && first.map > 0, `quiz ${vp.name}: the button opens today's puzzle with its shape, one clue and the map (${JSON.stringify({ q, ...first })}, #100)`);
    const wrong = q?.answer === "ar-tawang" ? "Kutch" : "Tawang";
    await page.fill("#quizIn", wrong); await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter"); await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelectorAll(".qguesses li").length === 1, null, { timeout: 5_000 }).catch(() => {});
    const g1 = await page.evaluate(() => ({ row: document.querySelector(".qguesses li")?.textContent ?? "", clues: document.querySelectorAll(".qclues li:not(.lock)").length }));
    check(new RegExp(wrong).test(g1.row) && /[\d,]+ km/.test(g1.row) && /to the (north|south|east|west)/.test(g1.row) && g1.clues === 2, `quiz ${vp.name}: a wrong guess shows its distance and direction and adds a clue (${JSON.stringify(g1)}, #100)`);
    // the right guess: type its name and pick it from the suggestions (several districts can share a name)
    const realName = q?.name ?? "";
    await page.fill("#quizIn", realName);
    await page.waitForSelector(`#quizSug [data-id="${q?.answer}"]`, { timeout: 5_000 }).catch(() => {});
    await page.click(`#quizSug [data-id="${q?.answer}"]`).catch(() => {});
    await page.click("#quizGo").catch(() => {});
    await page.waitForSelector("#quizShare", { timeout: 5_000 }).catch(() => {});
    const end = await page.evaluate(() => ({ share: document.querySelector(".qshare")?.textContent ?? "", res: document.querySelector(".qres")?.textContent ?? "", stats: document.querySelector(".qstats")?.textContent ?? "", next: /Next district in \d+ h \d+ min/.test(document.querySelector(".qend")?.textContent ?? "") }));
    check(/^indiaciv daily district #\d+: 2\/6\n[🟥🟧🟨]🟩\n/u.test(end.share) && end.share.endsWith("/?quiz#quiz") && !end.share.includes(realName) && /Got it in 2/.test(end.res) && end.next,
      `quiz ${vp.name}: the right guess ends the game with a result to share that does not name the district, and the time to the next one (${JSON.stringify(end)}, #100)`);
    await page.reload({ waitUntil: "load" }); await start();
    await page.waitForSelector("#quizShare", { timeout: 15_000 }).catch(() => {});
    const kept = await page.evaluate(() => ({ done: !!document.getElementById("quizShare"), rows: document.querySelectorAll(".qguesses li").length, stats: document.querySelector(".qstats")?.textContent ?? "" }));
    check(kept.done && kept.rows === 2 && /1\s*played/i.test(kept.stats) && /1\s*streak/i.test(kept.stats), `quiz ${vp.name}: the finished game and the streak stay after a reload (${JSON.stringify(kept)}, #100)`);
    await (vp.hasTouch ? page.tap("#quizShow") : page.click("#quizShow"));
    await page.waitForFunction((n) => (document.querySelector("#panel:not([hidden]) h2")?.textContent ?? "").includes(n), realName, { timeout: 10_000 }).catch(() => {});
    const panel = await page.evaluate(() => ({ quiz: !document.getElementById("quiz").hidden, h2: document.querySelector("#panel:not([hidden]) h2")?.textContent ?? "" }));
    check(!panel.quiz && panel.h2.includes(realName), `quiz ${vp.name}: "Show on the map" closes the quiz and opens the district (${JSON.stringify(panel)}, #100)`);
    if (!vp.isMobile) {
      await page.goto("about:blank"); await page.goto(url + "#quiz", { waitUntil: "load" });
      await page.waitForSelector("#quiz:not([hidden]) .quiz-box", { timeout: 30_000 }).catch(() => {});
      const link = await page.evaluate(() => ({ open: !document.getElementById("quiz").hidden, intro: !!document.querySelector("#intro .card") && !document.getElementById("intro").classList.contains("gone") }));
      check(link.open && !link.intro, `quiz: a /#quiz link opens the quiz without the intro (${JSON.stringify(link)}, #100)`);
      // one Escape closes it, like every other dialog, even with the focus in the guess field
      await page.evaluate(() => localStorage.removeItem("indiaciv.quiz.v1")); await page.reload({ waitUntil: "load" });
      await page.waitForSelector("#quizIn", { timeout: 30_000 }).catch(() => {});
      await page.focus("#quizIn").catch(() => {}); await page.keyboard.press("Escape"); await page.waitForTimeout(150);
      check(await page.evaluate(() => document.getElementById("quiz").hidden), "quiz: one Escape closes it with the focus in the guess field (#100)");
    }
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
