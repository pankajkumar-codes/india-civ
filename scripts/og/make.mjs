// Makes the preview pictures for shared links (#99): a 1200 x 630 JPEG for every state and union territory (the state
// outlined and filling the picture) and for the key views (the main lenses, the history map, the quiz, a district
// outlined). Each has a caption: a band along the bottom, or a panel on the left for all-India views and states much
// taller than wide. Also writes scripts/og/lenses.json (every lens's id, name and description, read from the map's own
// lens picker) for scripts/og/views.mjs. Pictures go to public/og/ and are committed: re-run this after a change to the
// map's look or to the states. It drives the single-file build, so build that first.
// Usage: npm run build && node scripts/og/make.mjs [names...]   (names filter, e.g. state-KL lens-literacy;
//        --lenses rewrites only scripts/og/lenses.json, after a lens is added or renamed; ui-smoke fails until it is)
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
/** a camera that fits a state (k = its number in the grid; 0 = all of India) in the part of the picture the caption
 *  leaves free: above a bottom band, or right of a side panel */
function frame(k, { fill = 0.78, left = 0, bottom = 0 } = {}) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (k ? cells[r * COLS + c] !== k : !cells[r * COLS + c]) continue;
    const x = OX + HW * (c + 0.5 * (r & 1)), y = OY + RS * r;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const aw = W - left, ah = H - bottom, w = x1 - x0 + 4 * HW, h = y1 - y0 + 4 * RS;
  const z = Math.max(0.1, Math.min(6, (aw * fill) / w, (ah * fill) / h));
  return { x: (x0 + x1) / 2 - (left + aw / 2 - W / 2) / z, y: (y0 + y1) / 2 + bottom / 2 / z, z };
}
const cam = (f) => `x=${f.x.toFixed(1)}&y=${f.y.toFixed(1)}&z=${f.z.toFixed(4)}`;
const SIDE = 430; // all-India pictures: the caption is a panel on the left and India, which is taller than wide, fills the rest
const INDIA = cam(frame(0, { fill: 0.97, left: SIDE }));
const QUIZ_DISTRICT = "rj-jaisalmer";
const KEY_LENSES = ["political", "resources", "population", "gdp", "literacy", "ls2024", "language", "elevation", "rainfall", "d:literacy", "monsoon"];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
async function shoot(page, name, hash, title, sub, side = false) {
  if (only.length && !only.some((o) => name.includes(o))) return;
  await page.goto("about:blank");
  await page.goto(url + "#" + hash, { waitUntil: "load" });
  await page.waitForSelector("#loading", { state: "detached", timeout: 60_000 }).catch(() => {});
  await page.evaluate(({ title, sub, BAND, SIDE, side }) => {
    document.getElementById("intro")?.remove();
    const st = document.createElement("style");
    st.textContent = `#app > :not(#map), #hint, #toast, #loading { display: none !important }
      .ogband { position: fixed; left: 0; right: 0; bottom: 0; height: ${BAND}px; z-index: 99; box-sizing: border-box; padding: 18px 40px;
        background: linear-gradient(180deg, rgba(14,27,52,.94), #0e1b34); border-top: 3px solid #c9a24a; display: flex; align-items: center; gap: 26px; }
      .ogband img { width: 70px; height: 70px } .ogband .t { font: 600 40px/1.1 Georgia, serif; color: #f3dfa6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
      .ogband .s { font: 20px/1.3 system-ui, sans-serif; color: #c9d3e6; margin-top: 6px } .ogband .b { margin-left: auto; text-align: right; font: 600 26px/1 Georgia, serif; color: #e8c36a }
      .ogband .b small { display: block; font: 16px/1.4 system-ui, sans-serif; color: #9fb0cc; margin-top: 6px }
      .ogband.side { right: auto; top: 0; height: auto; width: ${SIDE}px; flex-direction: column; align-items: flex-start; justify-content: center; gap: 22px;
        padding: 40px 38px; border-top: 0; border-right: 3px solid #c9a24a; background: #0e1b34 }
      .ogband.side .t { white-space: normal; font-size: 44px } .ogband.side .s { font-size: 22px; margin-top: 14px }
      .ogband.side .b { margin: 18px 0 0; text-align: left }`;
    document.head.appendChild(st);
    const b = document.createElement("div"); b.className = side ? "ogband side" : "ogband";
    const icon = document.querySelector('link[rel="icon"]')?.getAttribute("href") ?? "";
    b.innerHTML = `${icon ? `<img src="${icon}" alt="">` : ""}<div style="min-width:0"><div class="t"></div><div class="s"></div></div><div class="b">indiaciv<small>India as a strategy map, from real data</small></div>`;
    b.querySelector(".t").textContent = title; b.querySelector(".s").textContent = sub;
    document.body.appendChild(b);
    window.dispatchEvent(new Event("resize"));
  }, { title, sub, BAND, SIDE, side });
  await page.waitForTimeout(2500); // labels settle and late layers draw
  await page.screenshot({ path: join(out, name + ".jpg"), type: "jpeg", quality: 80 });
  console.log(name);
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.error("page error:", e.message));

// every lens's id, name and one-line description, from the map's own lens picker
await page.goto(url + "#" + INDIA, { waitUntil: "load" });
await page.waitForSelector("#loading", { state: "detached", timeout: 60_000 }).catch(() => {});
await page.evaluate(() => document.getElementById("intro")?.remove());
await page.click("#btnLenses");
await page.waitForSelector("#lensPicker .lcard[data-lens]", { timeout: 15_000 });
const lenses = await page.$$eval("#lensPicker .lcard[data-lens]", (cs) => cs.filter((c) => !c.dataset.lens.startsWith("mode:")).map((c) => {
  const name = c.querySelector(".lname")?.textContent?.trim() ?? "", t = c.getAttribute("title") ?? "";
  return t && t !== name ? { id: c.dataset.lens, name, desc: t } : { id: c.dataset.lens, name };
}));
if (!only.length || only.includes("--lenses")) writeFileSync(join(root, "scripts", "og", "lenses.json"), JSON.stringify(lenses, null, 1) + "\n");
console.log(`${lenses.length} lenses`);
if (only.includes("--lenses")) { await browser.close(); process.exit(0); }

const states = json("states.json");
const kOf = new Map(world.states.map((s, i) => [s.id, i + 1]));

// states much taller than wide; a bottom band would leave them a thin strip
const SIDE_STATES = new Set(world.states.map((s) => s.id).filter((id) => { const k = kOf.get(id); let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (cells[r * COLS + c] === k) { const x = OX + HW * (c + 0.5 * (r & 1)), y = OY + RS * r; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return (y1 - y0) > 1.3 * (x1 - x0); }));
const districtsOf = new Map(); for (const d of json("districts.json")) districtsOf.set(d.state, (districtsOf.get(d.state) ?? 0) + 1);
for (const s of states) {
  // Lakshadweep fills more of the picture, so the sea and Kerala's coast do not crowd it out
  // tall states and island chains (the grid ends just east of the Andamans) take the side layout, so they fill the height
  const side = SIDE_STATES.has(s.id);
  const f = frame(kOf.get(s.id), side ? { fill: 0.94, left: SIDE } : { fill: s.id === "LD" ? 0.97 : 0.8, bottom: BAND });
  // the grid ends just east of the Andamans: put them two thirds of the way across the free part (camera west), so open
  // sea to their west, not the grid's blank edge, fills the rest
  if (s.id === "AN") f.x -= (W - SIDE) / 6 / f.z;
  // Kerala: show Lakshadweep's capital whole rather than half under the caption panel
  if (s.id === "KL") f.x -= 80 / f.z;
  const nd = districtsOf.get(s.id) ?? 0;
  const sub = [s.type === "state" ? "State" : "Union territory", nd && `${nd} district${nd > 1 ? "s" : ""}`, s.population && `${people(s.population)} people (2011)`, s.literacy && `literacy ${s.literacy}%`].filter(Boolean).join(" · ");
  await shoot(page, `state-${s.id}`, `${cam(f)}&lens=political&sel=state:${s.id}`, s.name, sub, side);
}
for (const id of KEY_LENSES) {
  const l = lenses.find((x) => x.id === id); if (!l) { console.error(`no lens ${id}`); continue; }
  // the monsoon lens is named for the season, which the data refresh moves on; the picture's caption leaves the year out
  const title = id === "monsoon" ? "India: Monsoon rainfall vs normal" : `India: ${l.name}`;
  await shoot(page, `lens-${id.replace(/[^a-z0-9-]/gi, "_")}`, `${INDIA}&lens=${encodeURIComponent(id)}`, title, "Every state and district on one map, from official data", true);
}
await shoot(page, "history", `${INDIA}&mode=history&year=1650`, "4,600 years of India on one map", "Empires year by year, from 2600 BCE to today", true);
// the quiz: one district outlined on the whole map, as the puzzle shows a district's shape
await shoot(page, "quiz", `${INDIA}&lens=political&sel=district:${QUIZ_DISTRICT}`, "Guess the district", "A daily India map quiz: one district a day, six guesses, with distance and direction", true);
await browser.close();
