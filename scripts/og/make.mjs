// Makes the preview pictures for shared links (#99): a 1200 x 630 JPEG for every state and union territory (the state
// outlined and filling the picture) and for the key views (the main lenses, the history map, the quiz), each with a
// caption band. Also writes scripts/og/lenses.json (every lens's id and name, read from the map's own Almanac) for
// scripts/og/views.mjs. Pictures go to public/og/ and are committed: re-run this after a change to the map's look or
// to the states. It drives the single-file build, so build that first.
// Usage: npm run build && node scripts/og/make.mjs [names...]   (names filter, e.g. state-KL lens-literacy)
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { people } from "./views.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const out = join(root, "public", "og");
const only = process.argv.slice(2);
const W = 1200, H = 630, BAND = 112;
const url = pathToFileURL(join(root, "dist", "index.html")).toString();
const json = (f) => JSON.parse(readFileSync(join(root, "data", f), "utf8"));

// the grid's cell centres in map space (km), the same maths as src/core/world.ts
const world = json("world.json");
const { hexR: R, cols: COLS, rows: ROWS, originX: OX, originY: OY } = world.meta;
const HW = Math.sqrt(3) * R, RS = 1.5 * R;
const cells = new Uint8Array(Buffer.from(world.state, "base64")).subarray(0, COLS * ROWS);
/** a camera that fits a state (k = its number in the grid; 0 = all of India) above the caption band */
function frame(k, fill = 0.78) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (k ? cells[r * COLS + c] !== k : !cells[r * COLS + c]) continue;
    const x = OX + HW * (c + 0.5 * (r & 1)), y = OY + RS * r;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const w = x1 - x0 + 4 * HW, h = y1 - y0 + 4 * RS;
  const s = Math.max(0.1, Math.min(4, (W * fill) / w, ((H - BAND) * fill) / h));
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 + BAND / 2 / s, z: s };
}
const fi = frame(0, 1.1), INDIA = `x=${fi.x.toFixed(1)}&y=${(fi.y - 40).toFixed(1)}&z=${fi.z.toFixed(4)}`; // India from Ladakh down, its southern tip and the islands under the band
const KEY_LENSES = ["political", "resources", "population", "gdp", "literacy", "ls2024", "language", "elevation", "rainfall", "d:literacy", "monsoon"];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
async function shoot(page, name, hash, title, sub) {
  if (only.length && !only.some((o) => name.includes(o))) return;
  await page.goto("about:blank");
  await page.goto(url + "#" + hash, { waitUntil: "load" });
  await page.waitForSelector("#loading", { state: "detached", timeout: 60_000 }).catch(() => {});
  await page.evaluate(({ title, sub, BAND }) => {
    document.getElementById("intro")?.remove();
    const st = document.createElement("style");
    st.textContent = `#app > :not(#map):not(#vignette), #hint, #toast, #loading { display: none !important }
      .ogband { position: fixed; left: 0; right: 0; bottom: 0; height: ${BAND}px; z-index: 99; box-sizing: border-box; padding: 18px 40px;
        background: linear-gradient(180deg, rgba(14,27,52,.94), #0e1b34); border-top: 3px solid #c9a24a; display: flex; align-items: center; gap: 26px; }
      .ogband img { width: 70px; height: 70px } .ogband .t { font: 600 40px/1.1 Georgia, serif; color: #f3dfa6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
      .ogband .s { font: 20px/1.3 system-ui, sans-serif; color: #c9d3e6; margin-top: 6px } .ogband .b { margin-left: auto; text-align: right; font: 600 26px/1 Georgia, serif; color: #e8c36a }
      .ogband .b small { display: block; font: 16px/1.4 system-ui, sans-serif; color: #9fb0cc; margin-top: 6px }`;
    document.head.appendChild(st);
    const b = document.createElement("div"); b.className = "ogband";
    const icon = document.querySelector('link[rel="icon"]')?.getAttribute("href") ?? "";
    b.innerHTML = `${icon ? `<img src="${icon}" alt="">` : ""}<div style="min-width:0"><div class="t"></div><div class="s"></div></div><div class="b">indiaciv<small>India as a strategy map, from real data</small></div>`;
    b.querySelector(".t").textContent = title; b.querySelector(".s").textContent = sub;
    document.body.appendChild(b);
    window.dispatchEvent(new Event("resize"));
  }, { title, sub, BAND });
  await page.waitForTimeout(2500); // labels settle and late layers draw
  await page.screenshot({ path: join(out, name + ".jpg"), type: "jpeg", quality: 80 });
  console.log(name);
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.error("page error:", e.message));

// every lens's id and name, from the Almanac's list
await page.goto(url + "#" + INDIA, { waitUntil: "load" });
await page.waitForSelector("#loading", { state: "detached", timeout: 60_000 }).catch(() => {});
await page.evaluate(() => document.getElementById("intro")?.remove());
await page.click("#btnAlmanac");
await page.waitForSelector("#almanac", { state: "visible", timeout: 15_000 });
await page.evaluate(() => { for (const t of document.querySelectorAll("#almanac [role=tab], #almanac .tab, #almanac button")) if (/lens/i.test(t.textContent ?? "")) { t.click(); break; } });
await page.waitForSelector("#almanac a[data-lens]", { state: "attached", timeout: 15_000 });
const lenses = await page.$$eval("#almanac a[data-lens]", (as) => as.map((a) => ({ id: a.dataset.lens, name: a.textContent.trim() })));
if (!only.length) writeFileSync(join(root, "scripts", "og", "lenses.json"), JSON.stringify(lenses, null, 1) + "\n");
console.log(`${lenses.length} lenses`);

const states = json("states.json");
const kOf = new Map(world.states.map((s, i) => [s.id, i + 1]));
for (const s of states) {
  const f = frame(kOf.get(s.id));
  const sub = [s.capital && `Capital ${s.capital}`, s.population && `${people(s.population)} people (2011)`, s.literacy && `literacy ${s.literacy}%`].filter(Boolean).join(" · ");
  await shoot(page, `state-${s.id}`, `x=${f.x.toFixed(1)}&y=${f.y.toFixed(1)}&z=${f.z.toFixed(4)}&lens=political&sel=state:${s.id}`, s.name, sub);
}
for (const id of KEY_LENSES) {
  const l = lenses.find((x) => x.id === id); if (!l) { console.error(`no lens ${id}`); continue; }
  await shoot(page, `lens-${id.replace(/[^a-z0-9-]/gi, "_")}`, `${INDIA}&lens=${encodeURIComponent(id)}`, `India: ${l.name}`, "Every state and district on one map, from official data");
}
await shoot(page, "history", `${INDIA}&mode=history&year=1650`, "4,600 years of India on one map", "Empires year by year, from 2600 BCE to today");
await shoot(page, "quiz", INDIA, "Guess the district", "A daily India map quiz: one district a day, six guesses");
await browser.close();
