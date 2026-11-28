// Dev helper: screenshots of dist/index.html via Playwright. Usage: node scripts/shots.cjs [outdir] [names...]
const { chromium } = require("playwright");
const path = require("path");
const out = process.argv[2] || path.join(__dirname, "../docs/screens");
const only = process.argv.slice(3);
const url = "file://" + path.join(__dirname, "../dist/index.html");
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
  { name: "13-compare", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#btnCompare"); } },
  { name: "14-language", hash: "#x=0&y=-50&z=0.32&lens=language" },
  { name: "15-search", hash: "#x=0&y=-50&z=0.32", act: async (p) => { await p.click("#search"); await p.keyboard.type("var"); } },
  { name: "16-history-mughal", hash: "#x=-200&y=-300&z=0.35&mode=history&year=1650" },
  { name: "17-mobile-india", hash: "" },
  { name: "18-state-culture", hash: "#x=-300&y=1000&z=0.6&lens=political&sel=state:KL", act: async (p) => { await p.click("[data-tab=culture]"); } },
  { name: "19-state-people", hash: "#x=-300&y=1000&z=0.6&lens=political&sel=state:KL", act: async (p) => { await p.click("[data-tab=people]"); } },
  { name: "20-hex-tooltip", hash: "#x=-380&y=-900&z=4", act: async (p) => { await p.mouse.click(900, 300); } },
];
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const v of views) {
    if (only.length && !only.some((o) => v.name.includes(o))) continue;
    const mobile = v.name.includes("mobile");
    const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 800 } : { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(`${v.name}: ${m.text()}`); });
    page.on("pageerror", (e) => errors.push(`${v.name}: PAGEERROR ${e.message}`));
    await page.goto(url + v.hash);
    if (!v.hash && !v.noclick) { await page.waitForTimeout(300); await page.click("#btnExplore"); }
    await page.waitForTimeout(2500);
    if (v.act) { await v.act(page); await page.waitForTimeout(700); }
    await page.screenshot({ path: path.join(out, v.name + ".png") });
    await page.close();
  }
  console.log(errors.length ? errors.join("\n") : "no console errors");
  await browser.close();
})();
