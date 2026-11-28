import "./style.css";
import { app, emit, on } from "./state";
import { TerrainLayer } from "./render/terrain";
import { drawScene, hitTest } from "./render/scene";
import { drawFog } from "./render/fog";
import { drawAnim, animActive, buildLanes } from "./render/anim";
import { attachInput, stepCamera, homeView, zoomBy, screenToWorld, flyTo } from "./view";
import { cellAt, inGrid, COLS, idx } from "./core/world";
import { initHud } from "./ui/hud";
import { initPanel, select, showTooltip, hideTooltip } from "./ui/panel";
import { initSearch } from "./ui/search";
import { initMinimap, drawMinimap } from "./ui/minimap";
import { initHistory } from "./ui/history";
import { initCompare } from "./ui/compare";
import { initIntro } from "./ui/intro";
import { initPedia } from "./ui/pedia";
import { initRankings } from "./ui/rankings";
import { readHash, writeHashSoon } from "./ui/hash";

const cv = document.getElementById("map") as HTMLCanvasElement;
const ctx = cv.getContext("2d", { alpha: false })!;
export const terrainLayer = new TerrainLayer(app.lens);
const frameTimes: number[] = [];
if (app.debug) Object.assign(window as unknown as Record<string, unknown>, { __app: app, __terrain: terrainLayer, __frames: frameTimes });

// base = terrain + fog + history tint; re-rendered only when the camera/terrain changes
const base = document.createElement("canvas");
const bctx = base.getContext("2d", { alpha: false })!;
let baseKey = "", prevKey = "", drawnKey = "", lastMoveT = 0, basePending = true;

function resize() {
  app.dpr = Math.min(2, window.devicePixelRatio || 1);
  app.W = cv.clientWidth; app.H = cv.clientHeight;
  cv.width = base.width = Math.round(app.W * app.dpr); cv.height = base.height = Math.round(app.H * app.dpr);
  app.dirty = true; baseKey = ""; drawnKey = "";
}
window.addEventListener("resize", () => { resize(); emit("resize"); });
resize();
homeView();

function renderBase(g: CanvasRenderingContext2D, moved: boolean) {
  const W = g.canvas.width, H = g.canvas.height;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#22344f"; g.fillRect(0, 0, W, H);
  basePending = terrainLayer.draw(g, app.cx, app.cy, app.s * app.dpr, W, H, moved ? 6 : 12);
  drawFog(g, app.cx, app.cy, app.s * app.dpr, W, H);
  if (app.mode === "history") { g.fillStyle = "rgba(120,85,40,0.22)"; g.fillRect(0, 0, W, H); }
}

// ---- loading screen while the first view's chunks warm up ----
const loading = document.getElementById("loading")!;
const loadStart = performance.now();
let loaded = false;
function updateLoading() {
  if (loaded) return;
  const st = terrainLayer.stats; const p = Math.max(0, Math.min(1, 1 - st.missing / Math.max(1, st.total)));
  (loading.querySelector(".lbar i") as HTMLElement).style.width = Math.round(p * 100) + "%";
  if ((!basePending && performance.now() - loadStart > 350) || performance.now() - loadStart > 6000) {
    loaded = true; loading.classList.add("gone"); setTimeout(() => loading.remove(), 600);
    setTimeout(() => { buildLanes(); app.dirty = true; }, 400);
  }
}

let last = performance.now(), lastAnim = 0;
function frame(now: number) {
  const dt = Math.min(64, now - last); last = now;
  const moved = stepCamera(dt, now);
  const key = `${app.cx}|${app.cy}|${app.s}|${base.width}|${base.height}|${app.mode}|${terrainLayer.version}|${terrainLayer.colors.lens}`;
  const anim = animActive() && now - lastAnim > (moved ? 0 : 30);
  if (key !== prevKey || moved) lastMoveT = now; prevKey = key;
  if (key !== drawnKey || basePending || app.dirty || moved || anim) {
    const t0 = performance.now();
    // While the camera moves, paint terrain straight onto the screen (no extra full-screen copy).
    // Once it has settled, cache terrain+fog in `base` so animation/hover frames only redraw the overlay.
    const useBase = key === drawnKey && !basePending && now - lastMoveT > 150;
    if (useBase) { if (baseKey !== key) { baseKey = key; renderBase(bctx, false); } ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(base, 0, 0); }
    else renderBase(ctx, moved);
    drawnKey = key;
    app.dirty = false; if (anim) lastAnim = now;
    ctx.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
    drawScene(ctx, now, () => drawAnim(ctx, now));
    drawMinimap();
    frameTimes.push(performance.now() - t0); if (frameTimes.length > 600) frameTimes.shift();
    updateLoading();
  }
  requestAnimationFrame(frame);
}

attachInput(cv, (x, y) => {
  hideHint();
  const sel = hitTest(x, y);
  if (sel) { hideTooltip(); select(sel); return; }
  const [wx, wy] = screenToWorld(x, y); const [c, r] = cellAt(wx, wy);
  if (!inGrid(c, r)) { hideTooltip(); return; }
  showTooltip(x, y, idx(c, r));
}, (x, y) => {
  if (x < 0) { if (app.hoverCell !== -1) { app.hoverCell = -1; app.dirty = true; } return; }
  const sel = hitTest(x, y); cv.style.cursor = sel ? "pointer" : "";
  const [wx, wy] = screenToWorld(x, y); const [c, r] = cellAt(wx, wy);
  const hc = inGrid(c, r) ? r * COLS + c : -1;
  if (hc !== app.hoverCell) { app.hoverCell = hc; app.dirty = true; }
});

// keep the lens bar just under the (wrapping) top bar on narrow screens
const topbar = document.getElementById("topbar");
if (topbar) new ResizeObserver(() => document.documentElement.style.setProperty("--tb-h", topbar.offsetHeight + "px")).observe(topbar);

// onboarding hint row
const hint = document.getElementById("hint")!;
function hideHint() { hint.classList.add("gone"); }
cv.addEventListener("pointerdown", () => setTimeout(hideHint, 1500), { once: true });
cv.addEventListener("wheel", () => setTimeout(hideHint, 1500), { once: true });
setTimeout(hideHint, 20000);
on("mode", hideHint);

on("lens", () => terrainLayer.setLens(app.lens));
on("layers", () => {
  app.dirty = true;
  const f = terrainLayer.flags, L = app.layers;
  if (f.rivers !== L.rivers || f.grid !== L.grid || f.territory !== L.territory) terrainLayer.setFlags({ rivers: L.rivers, grid: L.grid, territory: L.territory });
});
on("camera", writeHashSoon); on("lens", writeHashSoon); on("select", writeHashSoon); on("mode", writeHashSoon); on("year", writeHashSoon);
document.addEventListener("visibilitychange", () => (app.dirty = true));

initHud({ zoomIn: () => zoomBy(1.8), zoomOut: () => zoomBy(1 / 1.8), home: () => { const s0 = app.s; homeView(); const t = { x: app.cx, y: app.cy, s: app.s }; app.s = s0; flyTo(t.x, t.y, t.s); } });
initPanel();
initSearch();
initMinimap(terrainLayer);
initHistory();
initCompare();
initPedia();
initRankings();
const hadHash = readHash();
initIntro(!hadHash);
window.addEventListener("keydown", (e) => {
  const tgt = e.target as HTMLElement;
  if (e.key === "Escape") {
    const open = Array.from(document.querySelectorAll<HTMLElement>(".modal")).filter((m) => !m.hidden);
    if (open.length) open.forEach((m) => (m.hidden = true)); else { select(null); hideTooltip(); }
    (document.activeElement as HTMLElement)?.blur?.();
  }
  if (e.key === "/" && tgt.tagName !== "INPUT") { e.preventDefault(); (document.getElementById("search") as HTMLInputElement).focus(); }
});
requestAnimationFrame(frame);
