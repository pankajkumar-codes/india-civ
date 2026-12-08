// Dev helper: screenshots of dist/index.html via Playwright. Usage: node scripts/shots.cjs [outdir] [names...]
const { chromium } = require("playwright");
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
const views = [
  { name: "01-india-terrain", hash: "" },
  { name: "02-mid-north", hash: "#x=-400&y=-650&z=1.2" },
  { name: "03-close-mumbai", hash: "#x=-985&y=330&z=6&sel=city:mumbai" },
  { name: "04-himalaya-close", hash: "#x=-380&y=-900&z=4" },
  { name: "05-political", hash: "#x=0&y=-50&z=0.32&lens=political" },
  { name: "06-gdp", hash: "#x=0&y=-50&z=0.32&lens=gdp" },
  { name: "07-history", hash: "#x=-200&y=-300&z=0.35&mode=history&year=-250" },
  { name: "08-state-panel", hash: "#x=-300&y=300&z=0.6&lens=political&sel=state:MH" },
  { name: "09-elevation", hash: "#x=0&y=-50&z=0.32&lens=elevation" },
  { name: "10-close-delhi", hash: "#x=-542&y=-731&z=9" },
  { name: "11-mobile-city", hash: "#x=-440&y=900&z=2.5&sel=city:bengaluru" },
  { name: "12-intro", hash: "", noclick: true },
  { name: "93-hometown", hash: "", hometown: true, act: async (p) => { await p.click("#htInput"); await p.keyboard.type("pune"); await p.waitForTimeout(300); } }, // #96
  { name: "13-compare", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnCompare"); } },
  { name: "14-language", hash: "#x=0&y=-50&z=0.32&lens=language" },
  { name: "15-search", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#search"); await p.keyboard.type("var"); } },
  { name: "16-history-mughal", hash: "#x=-200&y=-300&z=0.35&mode=history&year=1650" },
  { name: "17-mobile-india", hash: "" },
  { name: "18-state-culture", hash: "#x=-300&y=1000&z=0.6&lens=political&sel=state:KL", act: async (p) => { await p.click("[data-tab=culture]"); } },
  { name: "19-state-people", hash: "#x=-300&y=1000&z=0.6&lens=political&sel=state:KL", act: async (p) => { await p.click("[data-tab=people]"); } },
  { name: "20-hex-tooltip", hash: "#x=-380&y=-900&z=4", act: async (p) => { await p.mouse.click(900, 300); } },
  { name: "21-pedia-states", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnPedia"); } },
  { name: "22-pedia-wonders", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnPedia"); await p.click("[data-cat=wonders]"); await p.click("th[data-sort]:nth-of-type(3)"); } },
  { name: "23-rankings-india", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnRank"); } },
  { name: "24-rankings-cities", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnRank"); await p.click("#rankings [data-tab=cities]"); await p.click("[data-metric=gdp]"); } },
  { name: "25-territory-mid", hash: "#x=-542&y=-731&z=2.2", act: async (p) => { await p.click("#btnLayers"); await p.click("[data-layer=territory]"); await p.click("#btnLayers"); } },
  { name: "26-yields-close", hash: "#x=-985&y=330&z=9", act: async (p) => { await p.click("#btnLayers"); await p.click("[data-layer=yields]"); await p.click("#btnLayers"); } },
  { name: "27-fog-edge", hash: "#x=0&y=-50&z=0.2" },
  { name: "28-loading", hash: "#x=0&y=-50&z=0.32", early: true },
  { name: "29-units-air", hash: "#x=-300&y=-200&z=0.6", act: async (p) => { await p.click("#btnLayers"); await p.click("[data-layer=air]"); await p.click("#btnLayers"); } },
  { name: "30-history-1000", hash: "#x=-200&y=-300&z=0.35&mode=history&year=1000" },
  { name: "31-resource-panel", hash: "#x=-300&y=1000&z=0.6&sel=resource:spices-malabar-pepper" },
  { name: "32-mobile-pedia", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnMenu"); await p.click("#btnPedia"); } }, // phones keep the tools in the menu sheet
  { name: "33-districts-close", hash: "#x=-900&y=280&z=3&lens=d:density" },
  { name: "34-district-panel", hash: "#x=-880&y=380&z=2.5&sel=district:mh-pune" },
  { name: "35-lens-picker", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnLenses"); } },
  { name: "36-almanac-sources", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#asof"); } },
  { name: "37-3d-toggle", hash: "#x=-380&y=-900&z=1.5", act: async (p) => { await p.click("#btn3d"); await p.waitForTimeout(4000); } },
  { name: "38-hazards-lens", hash: "#x=0&y=-50&z=0.32&lens=hz:all" },
  { name: "39-defence-lens", hash: "#x=0&y=-50&z=0.32&lens=military" },
  { name: "40-district-literacy", hash: "#x=0&y=-50&z=0.32&lens=d:literacy" },
  { name: "41-nfhs-stunting", hash: "#x=0&y=-50&z=0.32&lens=nf:stunted_u5_pct" },
  { name: "42-state-districts-tab", hash: "#x=-300&y=1000&z=0.6&lens=political&sel=state:KL", act: async (p) => { await p.click("[data-tab=districts]"); } },
  { name: "43-pedia-districts", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnPedia"); await p.click("[data-cat=districts]"); } },
  { name: "44-rankings-districts", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnRank"); await p.click("#rankings [data-tab=districts]"); } },
  { name: "45-share", hash: "#x=-542&y=-731&z=2.2", act: async (p) => { await p.click("#btnShare"); await p.click("#shSnap"); await p.waitForTimeout(800); } },
  { name: "46-advisors", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnAdvisors"); await p.waitForTimeout(1200); } },
  { name: "47-mobile-district", hash: "#x=-880&y=380&z=2.5&sel=district:mh-pune" },
  { name: "48-mobile-lenses", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnLenses"); } },
  { name: "65-lok-sabha-1977", hash: "#x=0&y=-50&z=0.32&lens=elhist:ls&ey=1977" },
  { name: "66-lok-sabha-2014-seats", hash: "#x=0&y=-50&z=0.32&lens=elhist:ls&ey=2014" },
  { name: "67-assemblies-1990", hash: "#x=0&y=-50&z=0.32&lens=elhist:ae&ey=1990" },
  { name: "68-state-election-history", hash: "#x=-300&y=-350&z=0.6&lens=elhist:ae&sel=state:UP", act: async (p) => { await p.evaluate(() => { const d = document.querySelector(".ehist"); d.open = true; d.scrollIntoView(); }); } },
  { name: "69-mobile-election-picker", hash: "#x=0&y=-50&z=0.2&lens=elhist:ls&ey=1984", act: async (p) => { await p.click("#legend"); } },
  // animated units: a fake clock freezes the trains at a known moment so the shot is repeatable
  { name: "70-train-close", hash: "#x=-955&y=405&z=6", clock: 62000 },
  { name: "71-layers-panel", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnLayers"); } },
  // phone search and 3D close-ups (owner's 30 Nov phone recording, #29-#34)
  { name: "72-mobile-search-wonder", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await phoneSearch(p, "Statue of Unity"); await p.waitForTimeout(2500); } },
  { name: "73-mobile-search-pune", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await phoneSearch(p, "Pune", false); } },
  { name: "74-mobile-3d-wonder-closeup", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await phoneSearch(p, "Statue of Unity"); await open3D(p); await phoneSearch(p, "Taj Mahal"); await p.waitForTimeout(6000); } },
  { name: "75-mobile-3d-airport-label", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await phoneSearch(p, "Pune Airport"); await open3D(p); } },
  { name: "49-indicator-lens", hash: "#x=0&y=-50&z=0.32&lens=ind:nsdp_per_capita" },
  { name: "51-rail-network", hash: "#x=-760&y=-230&z=0.55" }, // rail is on by default: purple lines with a gold core = Dedicated Freight Corridors (#25)
  { name: "76-roads-delhi", hash: "#x=-542&y=-731&z=2.2", act: async (p) => { await p.click("#btnLayers"); await p.click("[data-layer=roads]"); await p.click("#btnLayers"); } },
  { name: "77-roads-india", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnLayers"); await p.click("[data-layer=roads]"); await p.click("#btnLayers"); } },
  { name: "78-groundwater-lens", hash: "#x=0&y=-50&z=0.32&lens=groundwater" },
  { name: "79-migration-lens", hash: "#x=0&y=-50&z=0.32&lens=migration:inter" },
  { name: "80-district-panel-puducherry", hash: "#x=-230&y=1110&z=3&sel=district:py-puducherry" },
  { name: "81-search-india-gate", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#search"); await p.keyboard.type("india gate"); } },
  { name: "82-3d-roads-rail-north", hash: "#x=-330&y=-690&z=0.6", act: async (p) => { await tickRoutes(p); await open3D(p); await p.waitForTimeout(4000); } }, // national + state highways, rail, expressways (#47), ticked in Layers (#72)
  { name: "83-gdp-growth", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("[data-stat=gold]"); await p.waitForSelector("#gdp .gcards"); } }, // Gold chip: GDP growth since 1950-51 (#80)
  { name: "84-compare-cities", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnCompare"); await p.click("#compare [data-kind=city]"); } }, // city scores out of 30 (#81)
  { name: "85-population-history", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.evaluate(() => document.querySelector("[data-stat=pop]").click()); await p.waitForSelector("#chipHist .gcards"); } }, // top-bar chip history (#87)
  { name: "86-farm-output-history", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.evaluate(() => document.querySelector("[data-stat=food]").click()); await p.waitForSelector("#chipHist .gcards"); } }, // top-bar chip history (#87)
  { name: "87-iits-iims-history", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.evaluate(() => document.querySelector("[data-stat=sci]").click()); await p.waitForSelector("#chipHist .gcards"); } }, // top-bar chip history (#87)
  { name: "88-heritage-sites-history", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.evaluate(() => document.querySelector("[data-stat=cult]").click()); await p.waitForSelector("#chipHist .gcards"); } }, // top-bar chip history (#87)
  { name: "89-sacred-sites-eras", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.evaluate(() => document.querySelector("[data-stat=faith]").click()); await p.waitForSelector("#chipHist .gcards"); } }, // top-bar chip history (#87)
  // daily quiz (#100): puzzle #1 (?quiz=1) so the shots do not change from day to day; a fresh record each time; ?debug names
  // the answer so the result shot can finish the game
  { name: "90-quiz-start", hash: "#x=0&y=-50&z=0.32", query: "?quiz=1", act: async (p) => { await quizGuesses(p, ["Tawang"]); } },
  { name: "91-quiz-result", hash: "#x=0&y=-50&z=0.32", query: "?quiz=1&debug", act: async (p) => { await quizGuesses(p, ["Tawang", "Patna", null]); } },
  { name: "92-mobile-quiz", hash: "#x=0&y=-50&z=0.32", query: "?quiz=1", act: async (p) => { await quizGuesses(p, ["Tawang", "Patna"]); } },
];
// phone search: open the field, type, and (pick) take the first result with Enter
async function phoneSearch(p, q, pick = true) {
  if (await p.locator("#btnSearch").isVisible()) await p.click("#btnSearch");
  await p.fill("#search", q); await p.waitForSelector("#results .res[data-i]");
  if (pick) await p.press("#search", "Enter");
}
// daily quiz: clear any saved game, open it (from the ☰ menu on phones) and make these guesses
async function quizGuesses(p, names) {
  await p.evaluate(() => localStorage.removeItem("indiaciv.quiz.v1"));
  if (await p.locator("#btnMenu").isVisible()) await p.click("#btnMenu");
  await p.click("#btnQuiz"); await p.waitForSelector("#quizIn");
  for (const g of names) {
    const n = g ?? await p.evaluate(() => window.__quiz.name); // null: the answer
    await p.fill("#quizIn", n); await p.waitForSelector("#quizSug [role=option]");
    const id = g ? null : await p.evaluate(() => window.__quiz.answer);
    if (id) await p.click(`#quizSug [data-id="${id}"]`); else await p.press("#quizIn", "ArrowDown");
    await p.press("#quizIn", "Enter"); if (!id) await p.press("#quizIn", "Enter"); await p.waitForTimeout(150);
  }
}
// 3D drapes only the routes ticked in Layers (#72)
async function tickRoutes(p) {
  await p.evaluate(() => { for (const k of ["roads", "expressway"]) { const i = document.querySelector(`input[data-layer=${k}]`); i.checked = true; i.dispatchEvent(new Event("change", { bubbles: true })); } });
}
async function open3D(p) {
  await p.evaluate(() => { const z = document.getElementById("z3d"); (z && z.offsetParent ? z : document.getElementById("btn3d")).click(); });
  await p.waitForFunction(() => document.body.classList.contains("v3d"), null, { timeout: 30000 }); await p.waitForTimeout(8000);
}
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const v of views) {
    if (only.length && !only.some((o) => v.name.includes(o))) continue;
    const mobile = v.name.includes("mobile");
    const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 800 } : { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    if (url.startsWith("http")) await serveLocal(page);
    page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !GPU_NOISE.test(m.text())) errors.push(`${v.name}: ${m.text()}`); });
    page.on("pageerror", (e) => errors.push(`${v.name}: PAGEERROR ${e.message}`));
    if (v.clock) {
      await page.clock.install({ time: new Date("2026-11-29T00:00:00Z") });
      await page.goto(url + v.hash);
      for (let i = 0; i < 40; i++) { await page.clock.runFor(100); await page.waitForTimeout(25); } // let the app boot on fake time
      const up = await page.waitForSelector("#loading", { state: "detached", timeout: 10000 }).then(() => true, () => false);
      // keep the committed file rather than overwrite it with the wrong state
      if (!up) { errors.push(`${v.name}: SKIPPED loading screen still up`); await page.close(); continue; }
      await page.clock.runFor(v.clock); await page.waitForTimeout(400);
      // park the pointer on the top bar's left edge (off the map canvas) so no hex tooltip shows
      const tb = await page.locator("#topbar").boundingBox(); await page.mouse.move(tb.x + 4, tb.y + tb.height / 2); await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(out, v.name + ".png") }); await page.close(); continue;
    }
    await page.goto(url + (v.query ?? "") + v.hash);
    if (v.early) { await page.waitForTimeout(60); await page.screenshot({ path: path.join(out, v.name + ".png") }); await page.close(); continue; }
    try {
      if (!v.hash && !v.noclick) {
        await page.waitForTimeout(1200); await page.click("#btnExplore", { timeout: 10000 });
        // "Where are you from?" (#96) shows after Explore and has its own shot; every other view closes it
        await page.waitForSelector("#hometown:not([hidden])", { timeout: 5000 }).catch(() => { throw new Error("the Where are you from? prompt did not show after Explore"); });
        if (!v.hometown) await page.click("#htClose");
      }
      await page.waitForTimeout(2500);
      await page.waitForSelector("#loading", { state: "detached", timeout: 10000 }).catch(() => { throw new Error("loading screen still up"); });
      await page.waitForTimeout(300);
      if (v.act) { await v.act(page); await page.waitForTimeout(700); }
    } catch (e) {
      // keep the committed file rather than overwrite it with the wrong state
      errors.push(`${v.name}: SKIPPED ${e.message.split("\n")[0]}`); await page.close(); continue;
    }
    await page.screenshot({ path: path.join(out, v.name + ".png") });
    await page.close();
  }
  console.log(errors.length ? errors.join("\n") : "no console errors");
  if (errors.length) process.exitCode = 1;
  await browser.close();
})();
