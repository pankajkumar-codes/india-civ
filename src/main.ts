import "./style.css";
import { app, emit, on } from "./state";
import { TerrainLayer } from "./render/terrain";
import { drawScene, hitTest } from "./render/scene";
import { attachInput, stepCamera, homeView, zoomBy, screenToWorld, flyTo } from "./view";
import { cellAt, inGrid, COLS, idx, MAP_X0, MAP_Y0, MAP_W, MAP_H } from "./core/world";
import { initHud } from "./ui/hud";
import { initPanel, select, showTooltip, hideTooltip } from "./ui/panel";
import { initSearch } from "./ui/search";
import { initMinimap, drawMinimap } from "./ui/minimap";
import { initHistory } from "./ui/history";
import { initCompare } from "./ui/compare";
import { initIntro } from "./ui/intro";
import { readHash, writeHashSoon } from "./ui/hash";

const cv = document.getElementById("map") as HTMLCanvasElement;
const ctx = cv.getContext("2d", { alpha: false })!;
export const terrainLayer = new TerrainLayer(app.lens);
(window as unknown as { __app: typeof app; __terrain: TerrainLayer }).__app = app;
(window as unknown as { __terrain: TerrainLayer }).__terrain = terrainLayer;

function resize() {
  app.dpr = Math.min(2, window.devicePixelRatio || 1);
  app.W = cv.clientWidth; app.H = cv.clientHeight;
  cv.width = Math.round(app.W * app.dpr); cv.height = Math.round(app.H * app.dpr);
  app.dirty = true;
}
window.addEventListener("resize", () => { resize(); emit("resize"); });
resize();
homeView();

let vignette: HTMLCanvasElement | null = null;
function getVignette() {
  if (vignette && vignette.width === cv.width && vignette.height === cv.height) return vignette;
  vignette = document.createElement("canvas"); vignette.width = cv.width; vignette.height = cv.height;
  const g = vignette.getContext("2d")!; const w = cv.width, h = cv.height;
  const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.6);
  gr.addColorStop(0, "rgba(40,25,10,0)"); gr.addColorStop(1, "rgba(30,18,6,0.42)"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  return vignette;
}

function edgeFade() {
  // soften the hard edge of the gridded area
  const s = app.s * app.dpr, W = cv.width, H = cv.height;
  const x0 = (MAP_X0 - app.cx) * s + W / 2, y0 = (MAP_Y0 - app.cy) * s + H / 2, x1 = x0 + MAP_W * s, y1 = y0 + MAP_H * s;
  const f = Math.min(80 * app.dpr, 60 * s + 10), bg = "rgba(14,42,74,", sides: [number, number, number, number, number, number, number, number][] = [
    [x0, 0, x0 + f, 0, x0 - 1, y0 - f, f + 1, y1 - y0 + 2 * f], [x1, 0, x1 - f, 0, x1 - f, y0 - f, f + 1, y1 - y0 + 2 * f],
    [0, y0, 0, y0 + f, x0 - f, y0 - 1, x1 - x0 + 2 * f, f + 1], [0, y1, 0, y1 - f, x0 - f, y1 - f, x1 - x0 + 2 * f, f + 1]];
  ctx.fillStyle = "#0e2a4a";
  if (x0 > 0) ctx.fillRect(0, 0, x0, H); if (x1 < W) ctx.fillRect(x1, 0, W - x1, H);
  if (y0 > 0) ctx.fillRect(0, 0, W, y0); if (y1 < H) ctx.fillRect(0, y1, W, H - y1);
  for (const [ax, ay, bx, by, rx, ry, rw, rh] of sides) {
    const g = ctx.createLinearGradient(ax, ay, bx, by); g.addColorStop(0, bg + "1)"); g.addColorStop(1, bg + "0)");
    ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
  }
}

let last = performance.now();
const frameTimes: number[] = [];
(window as unknown as { __frames: number[] }).__frames = frameTimes;
function frame(now: number) {
  const dt = Math.min(64, now - last); last = now;
  const moved = stepCamera(dt, now);
  if (app.dirty || moved) {
    app.dirty = false;
    const t0 = performance.now();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#123456"; ctx.fillStyle = "#0e2a4a"; ctx.fillRect(0, 0, cv.width, cv.height);
    const more = terrainLayer.draw(ctx, app.cx, app.cy, app.s * app.dpr, cv.width, cv.height, moved ? 6 : 12);
    if (more) app.dirty = true;
    edgeFade();
    ctx.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
    if (app.mode === "history") { ctx.fillStyle = "rgba(120,85,40,0.22)"; ctx.fillRect(0, 0, app.W, app.H); }
    drawScene(ctx, now);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(getVignette(), 0, 0);
    drawMinimap();
    frameTimes.push(performance.now() - t0); if (frameTimes.length > 600) frameTimes.shift();
  }
  requestAnimationFrame(frame);
}

attachInput(cv, (x, y) => {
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

on("lens", () => terrainLayer.setLens(app.lens));
on("layers", () => {
  const f = terrainLayer.flags;
  if (f.rivers !== app.layers.rivers || f.grid !== app.layers.grid) terrainLayer.setFlags({ rivers: app.layers.rivers, grid: app.layers.grid });
});
on("camera", writeHashSoon); on("lens", writeHashSoon); on("select", writeHashSoon); on("mode", writeHashSoon); on("year", writeHashSoon);

initHud({ zoomIn: () => zoomBy(1.8), zoomOut: () => zoomBy(1 / 1.8), home: () => { const s0 = app.s; homeView(); const t = { x: app.cx, y: app.cy, s: app.s }; app.s = s0; flyTo(t.x, t.y, t.s); } });
initPanel();
initSearch();
initMinimap(terrainLayer);
initHistory();
initCompare();
const hadHash = readHash();
initIntro(!hadHash);
window.addEventListener("keydown", (e) => {
  const tgt = e.target as HTMLElement;
  if (e.key === "Escape") { select(null); hideTooltip(); (document.activeElement as HTMLElement)?.blur?.(); document.querySelectorAll<HTMLElement>(".modal").forEach((m) => (m.hidden = true)); }
  if (e.key === "/" && tgt.tagName !== "INPUT") { e.preventDefault(); (document.getElementById("search") as HTMLInputElement).focus(); }
});
requestAnimationFrame(frame);
