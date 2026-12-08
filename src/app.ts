import { app, emit, on } from "./state";
import { TerrainLayer } from "./render/terrain";
import { drawScene, hitTest, uiRects } from "./render/scene";
import { drawFog } from "./render/fog";
import { drawAnim, animActive, buildLanes } from "./render/anim";
import { attachInput, stepCamera, homeView, zoomBy, screenToWorld, flyTo } from "./view";
import { cellAt, inGrid, COLS, idx, districtIdx, districtIdOf, stateIdx, stateIdOf, HW } from "./core/world";
import { lensById } from "./render/lens";
import { projectLonLat } from "./core/geo";
import { initHud, setLens } from "./ui/hud";
import { initPanel, select, selectHex, hoverInfo, selFocus } from "./ui/panel";
import { initSearch, warmSearchIcons } from "./ui/search";
import { initMinimap, drawMinimap } from "./ui/minimap";
import { initHistory } from "./ui/history";
import { initCompare } from "./ui/compare";
import { initIntro } from "./ui/intro";
import { initHometown } from "./ui/hometown";
import { initPedia } from "./ui/pedia";
import { initRankings } from "./ui/rankings";
import { readHash, writeHashSoon, applyHashAdvisor } from "./ui/hash";
import { initAlmanac, warmAlmanac } from "./ui/almanac";
import { initShare } from "./ui/share";
import { init3D, fly3D, toast } from "./ui/view3dctl";
import { initMobile } from "./ui/mobile";
import { isSmall } from "./ui/device";
import { lastPointerType } from "./view";
import type { Selection, HighlightKind } from "./state";
import { loadRoads, loadDetails, whenDetails } from "./core/data";
import { report } from "./core/report";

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
    // the map is up: fetch the panels' detail fields (#74) and the road network (#49) now. Starting them earlier took
    // bandwidth from the startup files on slow phone networks; from here roads arrive within about 0.5 s (fast 4G) to
    // 2 s (slow 4G), the smaller details sooner.
    void loadDetails();
    void loadRoads();
    warmAlmanac(); // the Almanac's source-proof list (#74)
    warmSearchIcons(); // in idle time, so the first search lists its icons as fast as before
    setTimeout(() => { buildLanes(); app.dirty = true; }, 400);
  }
}

let last = performance.now(), lastAnim = 0, smallScreen = isSmall();
window.addEventListener("resize", () => (smallScreen = isSmall()));
function frame(now: number) {
  const dt = Math.min(64, now - last); last = now;
  if (app.view3d || document.hidden) { if (app.view3d) updateLoading(); requestAnimationFrame(frame); return; }
  const moved = stepCamera(dt, now);
  const key = `${app.cx}|${app.cy}|${app.s}|${base.width}|${base.height}|${app.mode}|${terrainLayer.version}|${terrainLayer.colors.lens}`;
  // animation frames: ~30 fps, ~20 fps on small (phone) screens to save battery
  const anim = animActive() && now - lastAnim > (moved ? 0 : smallScreen ? 48 : 30);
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
  }
  // checked every frame, not only after a repaint: a still map (reduced motion, no animated layer) may paint its last
  // frame before the 350 ms minimum is up, and the loading screen must still clear
  updateLoading();
  requestAnimationFrame(frame);
}

attachInput(cv, (x, y) => {
  hideHint();
  const sel = hitTest(x, y, lastPointerType === "mouse" ? 0 : 12);
  if (sel) { select(sel); return; }
  const [wx, wy] = screenToWorld(x, y); const [c, r] = cellAt(wx, wy);
  if (!inGrid(c, r)) return;
  selectHex(idx(c, r));
}, (x, y) => {
  if (x < 0) { if (app.hoverCell !== -1) { app.hoverCell = -1; app.dirty = true; } return; }
  const sel = hitTest(x, y); cv.style.cursor = sel ? "pointer" : "";
  const [wx, wy] = screenToWorld(x, y); const [c, r] = cellAt(wx, wy);
  const hc = inGrid(c, r) ? r * COLS + c : -1;
  if (hc !== app.hoverCell) { app.hoverCell = hc; app.dirty = true; }
  // hover tag + advisor hover subscribers
  const tag = hoverTag;
  const info = !sel && hc >= 0 && app.W > 640 ? hoverInfo(hc) : "";
  if (info) { if (tag.innerHTML !== info) tag.innerHTML = info; tag.hidden = false; tag.style.transform = `translate(${Math.min(app.W - tag.offsetWidth - 8, x + 16)}px, ${Math.min(app.H - 60, y + 18)}px)`; } else tag.hidden = true;
  let hit: HoverHit = null;
  if (sel && sel.kind === "city") hit = { kind: "city", id: sel.id };
  else if (hc >= 0 && stateIdx[hc]) {
    // district when districts are visible (district lens, or admin layer at district-border zoom), else state
    const L = lensById(app.lens);
    const showD = app.mode === "map" && (L.level === "district" || (app.layers.admin && HW * app.s >= 3 && L.level !== "state"));
    const d = showD ? districtIdOf(districtIdx[hc]) : null;
    hit = d ? { kind: "district", id: d } : { kind: "state", id: stateIdOf(stateIdx[hc]) };
  }
  notifyHover(hit);
});
const hoverTag = document.getElementById("hoverTag")!;
cv.addEventListener("pointerleave", () => { hoverTag.hidden = true; notifyHover(null); });

// ---- advisors integration (src/ui/advisors builds the drawer; we provide the map hooks) ----
type HoverHit = { kind: "state" | "district" | "city"; id: string } | null;
const hoverSubs = new Set<(h: HoverHit) => void>(); let lastHover = "";
function notifyHover(h: HoverHit) { const k = h ? h.kind + ":" + h.id : ""; if (k === lastHover) return; lastHover = k; for (const f of hoverSubs) try { f(h); } catch (e) { console.error(e); } }
let hlVersion = 0;
export const advisorHooks = {
  highlight(kind: HighlightKind, ids: string[] | null) { app.highlight = ids && ids.length ? { kind, ids: new Set(ids), v: ++hlVersion } : null; app.dirty = true; },
  select(kind: string, id: string) { if (app.mode !== "map" && kind !== "empire" && kind !== "site") { app.mode = "map"; emit("mode"); } select({ kind, id } as Selection); },
  flyTo(lon: number, lat: number, zoomKm?: number) {
    const [x, y] = projectLonLat(lon, lat);
    if (app.view3d) { fly3D(x, y, zoomKm); return; }
    flyTo(x, y, zoomKm ? Math.max(0.08, Math.min(12, Math.min(app.W, app.H) / zoomKm)) : undefined);
  },
  setLens(lensId: string) { setLens(lensId); },
  onHoverMap(cb: (hit: HoverHit) => void) { hoverSubs.add(cb); return () => { hoverSubs.delete(cb); }; },
};
// the advisors read detail fields when their module first runs (NFHS-5 keys, #74), so every way in loads those first
const loadAdvisors = () => loadDetails().then(() => import("./ui/advisors/index"));
async function openAdvisorsPanel(advisorId?: string) {
  try { const m = await loadAdvisors(); m.openAdvisors(advisorHooks, advisorId || undefined); }
  catch (e) { console.error("advisors failed", e); report("advisors", e); toast("Advisors could not be opened."); }
}
document.getElementById("btnAdvisors")?.addEventListener("click", () => void openAdvisorsPanel());
// daily district quiz (#100): its code, CSS and the detail fields it needs load on the first open; a link to /#quiz opens it
const openQuiz = () => import("./ui/quiz").then((m) => m.openQuiz()).catch((e) => { console.error("quiz failed", e); report("data", e, { file: "quiz" }); toast("The quiz could not be opened. Check your connection, or reload the page."); });
document.getElementById("btnQuiz")?.addEventListener("click", () => void openQuiz());
// the open advisor rides along in the URL hash (#…&adv=economy) so a shared link reopens it
window.addEventListener("open-advisor", (e) => void openAdvisorsPanel((e as CustomEvent<string>).detail));
// only sent while an advisor is open (app.advisor), so the advisors' code is never downloaded just to close nothing
window.addEventListener("close-advisor", () => void loadAdvisors().then((m) => m.closeAdvisors()).catch(() => {}));
window.addEventListener("advisor-change", (e) => { app.advisor = (e as CustomEvent<string | null>).detail; writeHashSoon(); setTimeout(measureUi, 260); });
if (app.debug) Object.assign(window as unknown as Record<string, unknown>, { __hooks: advisorHooks });

// ---- HUD chrome rects: labels avoid the top bar, quick bar, legend and minimap ----
function measureUi() {
  uiRects.length = 0;
  for (const id of ["topbar", "quickbar", "legend", "minimapWrap", "zoomctl", "asof", "layersWrap", "timeline", "events"]) {
    const el = document.getElementById(id); if (!el || el.hidden || el.offsetParent === null) continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    uiRects.push({ x0: r.left - 2, y0: r.top - 2, x1: r.right + 2, y1: r.bottom + 2 });
  }
  const tb = document.getElementById("topbar"); if (tb) document.documentElement.style.setProperty("--adv-top", Math.round(tb.getBoundingClientRect().bottom + 6) + "px");
  app.dirty = true;
}
const uiRO = new ResizeObserver(() => measureUi());
for (const id of ["topbar", "quickbar", "legend", "minimapWrap", "asof", "timeline", "events"]) { const el = document.getElementById(id); if (el) uiRO.observe(el); }
window.addEventListener("resize", measureUi); on("mode", () => setTimeout(measureUi, 50)); on("lens", () => setTimeout(measureUi, 50)); on("select", () => setTimeout(measureUi, 50)); on("view3d", () => setTimeout(measureUi, 50));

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

on("lens", () => terrainLayer.setLens(app.lens, app.previewRange ?? app.legendRange));
on("elYear", () => { terrainLayer.refresh(); app.dirty = true; });
on("legendRange", () => { terrainLayer.setLens(app.lens, app.previewRange ?? app.legendRange); app.dirty = true; });
on("layers", () => {
  app.dirty = true;
  const f = terrainLayer.flags, L = app.layers;
  if (f.rivers !== L.rivers || f.grid !== L.grid || f.territory !== L.territory || f.districts !== L.admin) terrainLayer.setFlags({ rivers: L.rivers, grid: L.grid, territory: L.territory, districts: L.admin });
});
on("camera", writeHashSoon); on("lens", writeHashSoon); on("select", writeHashSoon); on("mode", writeHashSoon); on("year", writeHashSoon); on("elYear", writeHashSoon);
document.addEventListener("visibilitychange", () => (app.dirty = true));

initHud({ zoomIn: () => zoomBy(1.8), zoomOut: () => zoomBy(1 / 1.8), home: () => { const s0 = app.s; homeView(); const t = { x: app.cx, y: app.cy, s: app.s }; app.s = s0; flyTo(t.x, t.y, t.s); } });
initPanel();
initSearch();
initHometown();
initMinimap(terrainLayer);
initHistory();
initCompare();
initPedia();
initRankings();
initAlmanac();
initShare();
initMobile();
init3D({ colors: () => terrainLayer.colors, select: (sel) => select(sel as Selection), focus: () => selFocus(app.selection) });
const hadHash = readHash();
applyHashAdvisor();
// another indiaciv link pasted into this tab, or followed from a page, changes only the part after "#": the browser does
// not reload, so apply it here (#67). The app itself rewrites the address with replaceState, which fires no hashchange.
// (after the detail fields, which the place, lens or advisor it names may show, #74; the link is kept as it arrived,
// since panning while they load rewrites the address)
window.addEventListener("hashchange", () => {
  const h = location.hash;
  whenDetails(() => { if (location.hash !== h) history.replaceState(null, "", h); if (readHash()) applyHashAdvisor(); });
});
setTimeout(measureUi, 0);
initIntro(!hadHash);
// a visit that starts without a link: once the intro card is gone, the History buttons glow gently until history is
// opened, for up to 45 s (#98)
if (!hadHash) {
  const root = document.documentElement, intro = document.getElementById("intro"), off = () => root.classList.remove("hist-hint");
  root.classList.add("hist-hint"); on("mode", off);
  const timer = () => setTimeout(off, 45_000);
  if (!intro || intro.classList.contains("gone")) timer();
  else { const mo = new MutationObserver(() => { if (intro.classList.contains("gone")) { mo.disconnect(); timer(); } }); mo.observe(intro, { attributes: true, attributeFilter: ["class"] }); }
}
if (/^#quiz\b/.test(location.hash)) void openQuiz();
window.addEventListener("hashchange", () => { if (/^#quiz\b/.test(location.hash)) void openQuiz(); });
let prevLens = "terrain";
window.addEventListener("keydown", (e) => {
  const tgt = e.target as HTMLElement;
  if (e.key === "Escape") {
    const open = Array.from(document.querySelectorAll<HTMLElement>(".modal")).filter((m) => !m.hidden);
    if (open.length) open.forEach((m) => (m.hidden = true)); else select(null);
    (document.activeElement as HTMLElement)?.blur?.();
  }
  const typing = tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA" || tgt.tagName === "SELECT" || tgt.isContentEditable;
  if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "a" || e.key === "A")) {
    e.preventDefault();
    loadAdvisors().then((m) => { if (m.isAdvisorsOpen()) m.closeAdvisors(); else void openAdvisorsPanel(); })
      .catch((err) => { console.error("advisors failed", err); report("advisors", err); toast("Advisors could not be opened."); });
  }
  // usaciv-style shortcuts: L cycles the quick-bar lenses (Shift+L backwards), R toggles the resources map
  if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "l" || e.key === "L")) {
    const ids = Array.from(document.querySelectorAll<HTMLElement>("#quickbar [data-lens]")).map((b) => b.dataset.lens!).filter((x) => x && !x.startsWith("mode:"));
    if (ids.length) { const k = ids.indexOf(app.lens), n = ids.length; setLens(ids[(k < 0 ? 0 : k + (e.shiftKey ? n - 1 : 1)) % n]); }
  }
  if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "r" || e.key === "R")) {
    if (app.lens === "resources") setLens(prevLens && prevLens !== "resources" ? prevLens : "terrain"); else { prevLens = app.lens; setLens("resources"); }
  }
  if (e.key === "/" && tgt.tagName !== "INPUT") { e.preventDefault(); (document.getElementById("search") as HTMLInputElement).focus(); }
});
requestAnimationFrame(frame);
