// 2D <-> 3D switching. The three.js diorama (src/view3d) is loaded lazily on first use.
import { app, emit, on } from "../state";
import { districtIdOf, districtIdx, idx, stateIdx, isWater, terrain } from "../core/world";
import { lensById } from "../render/lens";
import type { View3DHandle, Focus3D } from "../view3d/index";
import { $ } from "./hud";
import { minScale, maxScale } from "../view";
import { panelInsets } from "./mobile";
import { loadRoads } from "../core/data";
import { report } from "../core/report";

let handle: View3DHandle | null = null, loading = false;
let saved: { cx: number; cy: number; s: number } | null = null;
// where the 3D camera was when 3D was closed, and the 2D view it handed back; reused if the 2D map was not moved since
let last3D: { cam: import("../view3d/index").View3DCamera; cx: number; cy: number; s: number } | null = null;
let colorsOf: (() => { css: string[] }) | null = null;
let selectFn: ((sel: { kind: string; id: string } | null) => void) | null = null;
let focusFn: (() => Focus3D | null) | null = null;
const AREA = new Set(["state", "district", "empire", "city"]);

export function init3D(opts: { colors: () => { css: string[] }; select: (sel: { kind: string; id: string } | null) => void; focus?: () => Focus3D | null }) {
  colorsOf = opts.colors; selectFn = opts.select; focusFn = opts.focus ?? null;
  $("btn3d").addEventListener("click", () => (app.view3d ? exit3D() : enter3D()));
  document.getElementById("z3d")?.addEventListener("click", () => { if (!app.view3d) void enter3D(); });
  on("lens", () => applyLens()); on("legendRange", () => applyLens()); on("elYear", () => applyLens());
  window.addEventListener("resize", () => { handle?.resize(); syncCenter(); });
  on("select", () => { syncCenter(); if (!app.selection) handle?.clearFocus(); });
  on("layers", () => applyTransport());
}
/** the route types ticked in the 2D Layers panel: 3D drapes these and no others (#72) */
const routesOn = () => ({ rail: !!app.layers.rail, roads: !!app.layers.roads, expressway: !!app.layers.expressway });
/** a route layer changed while in 3D: show or hide it there too (highways wait for the road network if it is still loading) */
function applyTransport() {
  if (!handle) return;
  const on = routesOn(), h = handle;
  h.setTransport(on);
  if (on.roads) void loadRoads().then(() => { if (handle === h) h.setTransport(routesOn()); });
}
/** keep the 3D camera's target in the part of the screen the info panel / bottom sheet leaves visible */
function syncCenter() {
  if (!handle) return;
  const o = app.selection ? panelInsets() : { offX: 0, offY: 0 };
  handle.setCenterOffset(o.offX, o.offY);
}
/** fly the 3D camera (if active) to world km x,y */
export function fly3D(x: number, y: number, dist?: number) { if (handle) handle.flyTo(x, y, dist); }

function applyLens() {
  if (!handle?.setLens) return;
  const L = lensById(app.lens);
  if (L.base === "terrain" || L.base === "elevation") { handle.setLens(null); return; }
  const css = colorsOf?.().css; if (!css) return;
  handle.setLens((i) => (stateIdx[i] && !isWater(terrain[i]) ? css[i] : null));
}

export async function enter3D() {
  if (app.view3d || loading) return;
  loading = true; const btn = $("btn3d"); btn.classList.add("busy"); btn.textContent = "3D…";
  try {
    // 3D drapes the routes ticked in Layers (#72). Highways only when Roads is on: then they normally arrived long ago,
    // and otherwise load alongside the 3D code (#49); with Roads off, opening 3D neither waits for them nor builds them
    const [mod] = await Promise.all([import("../view3d/index"), app.layers.roads ? loadRoads() : Promise.resolve()]);
    saved = { cx: app.cx, cy: app.cy, s: app.s };
    if (app.mode !== "map") { app.mode = "map"; emit("mode"); }
    const box = $("view3d"); box.hidden = false;
    const restoreView = last3D && Math.hypot(last3D.cx - app.cx, last3D.cy - app.cy) < 0.5 && Math.abs(last3D.s / app.s - 1) < 0.01 ? last3D.cam : undefined;
    // a selected point (wonder, airport, site...) is flown to close up and named; areas and cities keep the city dive;
    // coming back to an unmoved map restores the 3D camera as the user left it (the point is only named)
    const fp = focusFn?.() ?? null;
    handle = mod.mount3D(box, {
      initialFocus: { x: app.cx, y: app.cy, zoom: app.s },
      focusCity: app.selection?.kind === "city" ? app.selection.id : undefined,
      focusPlace: fp && !AREA.has(fp.kind) ? fp : undefined,
      restoreView,
      transport: routesOn(),
      onSelectCity: (id) => selectFn?.({ kind: "city", id }),
      onSelectHex: (c, r) => { const i = idx(c, r); const d = districtIdOf(districtIdx[i]); if (d) selectFn?.({ kind: "district", id: d }); },
      onExit: () => exit3D(),
    });
    app.view3d = true; document.body.classList.add("v3d");
    document.getElementById("loading")?.remove(); document.getElementById("intro")?.remove();
    btn.title = "Back to the 2D map"; btn.setAttribute("aria-label", "Back to the 2D map");
    applyLens(); syncCenter();
    applyTransport(); // Roads ticked while 3D was opening, or the road network still on its way: drape it when it arrives
    emit("view3d");
  } catch (e) {
    console.error("3D view failed", e);
    report("3d", e);
    // a failed download of the 3D code (no connection, or a page left open across a new deploy) is not a missing WebGL (#70)
    const notLoaded = !navigator.onLine || /dynamically imported module|Failed to fetch|Importing a module script failed|error loading/i.test(String((e as Error)?.message ?? e));
    toast(notLoaded ? "The 3D view could not be downloaded. Check your connection, or reload the page." : "The 3D view could not start on this device (WebGL unavailable?).");
    $("view3d").hidden = true;
  } finally { loading = false; btn.classList.remove("busy"); btn.textContent = app.view3d ? "2D" : "3D"; }
}
export function exit3D() {
  if (!app.view3d) return;
  // hand the 3D view back to the 2D map: same centre, same zoom (as close as the 2D map allows)
  let v: ReturnType<View3DHandle["getView"]> | null = null;
  try { v = handle?.getView() ?? null; } catch { v = null; }
  handle?.dispose(); handle = null; app.view3d = false;
  const box = $("view3d"); box.hidden = true; box.innerHTML = "";
  document.body.classList.remove("v3d");
  const btn = $("btn3d"); btn.textContent = "3D"; btn.title = "Switch to the 3D diorama view"; btn.setAttribute("aria-label", "Switch to 3D view");
  if (v && isFinite(v.x) && isFinite(v.y) && isFinite(v.s)) {
    app.s = Math.max(minScale(), Math.min(maxScale(), v.s)); saved = null;
    // the 3D target sat in the middle of the area the panel leaves visible: keep it there in 2D (same rule as select())
    const o = app.selection ? panelInsets() : { offX: 0, offY: 0 };
    app.cx = v.x + o.offX / app.s; app.cy = v.y + o.offY / app.s;
    last3D = { cam: { x: v.x, y: v.y, dist: v.dist, polar: v.polar, azim: v.azim }, cx: app.cx, cy: app.cy, s: app.s };
    emit("camera");
  } else if (saved) { app.cx = saved.cx; app.cy = saved.cy; app.s = saved.s; saved = null; emit("camera"); }
  app.dirty = true; emit("view3d");
}
/** called by select(): keep the 3D camera following selections, close enough to see the place */
export function follow3D(p: Focus3D) { if (app.view3d && handle) handle.focusOn(p); }

let toastT = 0;
export function toast(msg: string) {
  const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = window.setTimeout(() => (t.hidden = true), 3200);
}
