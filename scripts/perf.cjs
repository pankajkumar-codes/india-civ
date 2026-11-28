// Dev helper: measure frame times while panning (headless chromium, software raster).
const { chromium } = require("playwright");
const path = require("path");
const url = "file://" + path.join(__dirname, "../dist/index.html") + "?debug";
(async () => {
  const browser = await chromium.launch();
  for (const [label, hash] of [["india", "#x=0&y=-50&z=0.32"], ["mid", "#x=-400&y=-650&z=1.2"], ["close", "#x=-985&y=330&z=5"]]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await page.goto(url + hash); await page.waitForTimeout(2500);
    await page.evaluate(() => { window.__frames.length = 0; window.__raf = []; let l = performance.now(); const f = (t) => { window.__raf.push(t - l); l = t; if (window.__raf.length < 100000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    await page.mouse.move(700, 450); await page.mouse.down();
    for (let i = 0; i < 120; i++) { await page.mouse.move(700 - i * 4, 450 - i * 1.5); await page.waitForTimeout(16); }
    for (let i = 0; i < 120; i++) { await page.mouse.move(220 + i * 5, 270 + i * 2); await page.waitForTimeout(16); }
    await page.mouse.up(); await page.waitForTimeout(800);
    const r = await page.evaluate(() => {
      const f = window.__frames.slice().sort((a, b) => a - b), q = (p) => f[Math.floor(p * (f.length - 1))];
      const raf = window.__raf.slice(2), slow = raf.filter((x) => x > 25).length;
      const rs = raf.slice().sort((a, b) => a - b); return { rafP50: rs[Math.floor(rs.length / 2)].toFixed(1), rafP90: rs[Math.floor(rs.length * 0.9)].toFixed(1), totalS: (raf.reduce((a, b) => a + b, 0) / 1000).toFixed(1), n: f.length, p50: q(0.5).toFixed(1), p90: q(0.9).toFixed(1), p99: q(0.99).toFixed(1), max: f[f.length - 1].toFixed(1), rafFrames: raf.length, rafOver25ms: slow };
    });
    console.log(label, JSON.stringify(r));
    await page.close();
  }
  await browser.close();
})();
