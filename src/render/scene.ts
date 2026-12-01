// Per-frame vector overlays: routes, cities, districts, markers, history, labels, selection.
import { app, type Selection } from "../state";
import { cities, wonders, resources, infra, routes, railnet, roadnet, history, nature, stateById, military, hazards, districtById, commerce, onRoadsLoaded, loadRoads } from "../core/data";
import { projectLonLat } from "../core/geo";
import { COLS, ROWS, stateIdx, cellAt, cellX, cellY, inGrid, idx, terrain, isWater, hexRing, HW, R, CORNER, stateGeo, hash2, neighbor, districtIdx, districtGeo, districtGeoById, pointDistricts, worldStates } from "../core/world";
import { badge, wonderLook, DISTRICT_COLOR, RESOURCE_COLOR, INFRA_COLOR, SITE_COLOR, PARK_COLOR, MIL_COLOR, star } from "./icons";
import { lensById, HAZARD_COLOR, hazardZonePts } from "./lens";
import { hexYields } from "../core/territory";
import { seaLanes } from "./anim";
import type { City } from "../core/types";

export const SERIF = 'Georgia, "Palatino Linotype", "Book Antiqua", Palatino, serif';
export const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
type C = CanvasRenderingContext2D;
export interface Hit { x: number; y: number; r: number; sel: Selection; w?: number; h?: number; pri: number }
export const hits: Hit[] = [];

// ---- precomputed positions ----
export interface CityGeo { c: City; x: number; y: number; col: number; row: number; districts: { col: number; row: number; type: string; name: string }[] }
export const cityGeo: CityGeo[] = [];
{
  const occupied = new Set<number>();
  for (const c of cities) { const [x, y] = projectLonLat(c.lon, c.lat); const [col, row] = cellAt(x, y); cityGeo.push({ c, x, y, col, row, districts: [] }); if (inGrid(col, row)) occupied.add(idx(col, row)); }
  for (const g of cityGeo) {
    if (!g.c.districts.length || !inGrid(g.col, g.row)) continue;
    const cand: [number, number][] = [...hexRing(g.col, g.row, 1), ...hexRing(g.col, g.row, 2)];
    let di = 0;
    for (const [c, r] of cand) {
      if (di >= g.c.districts.length) break;
      if (!inGrid(c, r)) continue; const i = idx(c, r);
      if (occupied.has(i) || isWater(terrain[i])) continue;
      occupied.add(i); const d = g.c.districts[di++]; g.districts.push({ col: c, row: r, type: d.type, name: d.name });
    }
  }
}
export const cityGeoById = new Map(cityGeo.map((g) => [g.c.id, g]));
const P = (lon: number, lat: number) => projectLonLat(lon, lat);
const wonderGeo = wonders.map((w) => ({ w, p: P(w.lon, w.lat) }));
// every point marker sits at its true projected lat/lon (only city "district" badges are placed on neighbouring hexes)
const resGeo = resources.map((r) => ({ r, p: P(r.lon, r.lat) }));
// airports sized by passengers and ports by cargo (commerce.json traffic, matched to the infra point within ~6 km)
const trafficK = (() => {
  const m = new Map<string, number>(), mx: Record<string, number> = {};
  for (const t of commerce.traffic) mx[t.kind] = Math.max(mx[t.kind] ?? 0, t.value);
  for (const f of infra) {
    if (f.kind !== "airport" && f.kind !== "port") continue;
    let best: (typeof commerce.traffic)[number] | null = null, bd = 0.06;
    for (const t of commerce.traffic) { if (t.kind !== f.kind) continue; const d = Math.hypot(t.lat - f.lat, (t.lon - f.lon) * 0.92); if (d < bd) { bd = d; best = t; } }
    if (best && mx[f.kind]) m.set(f.id, 0.78 + 0.55 * Math.sqrt(best.value / mx[f.kind]));
  }
  return m;
})();
const infraGeo = infra.map((f) => ({ f, p: P(f.lon, f.lat), k: trafficK.get(f.id) ?? 1 }));
const parkGeo = nature.parks.map((p) => ({ p, xy: P(p.lon, p.lat) }));
const peakGeo = nature.peaks.map((p) => ({ p, xy: P(p.lon, p.lat), pass: false })).concat(nature.passes.map((p) => ({ p, xy: P(p.lon, p.lat), pass: true })));
const siteGeo = history.sites.map((s) => ({ s, xy: P(s.lon, s.lat) }));
const eraOf = new Map(history.eras.map((e) => [e.id, e]));
const districtGeoByK = new Map(districtGeo.map((g) => [g.k, g]));
export const llOf = (a: [number, number]): [number, number] => (Math.abs(a[0]) > 45 ? [a[0], a[1]] : [a[1], a[0]]); // -> [lon,lat]
function inPoly(x: number, y: number, pts: [number, number][]) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; }
  return c;
}
function segDist(x: number, y: number, pts: [number, number][]) {
  let best = 1e18;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j], [bx, by] = pts[i], dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2);
  }
  return Math.sqrt(best);
}
/** polylabel-style pole of inaccessibility: coarse grid search + 2 refinement passes */
export function poleOf(pts: [number, number][]): [number, number] {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  let best: [number, number] = [(x0 + x1) / 2, (y0 + y1) / 2], bd = -1, step = Math.max(x1 - x0, y1 - y0) / 24;
  let cx0 = x0, cy0 = y0, cx1 = x1, cy1 = y1;
  for (let pass = 0; pass < 3; pass++) {
    for (let x = cx0; x <= cx1; x += step) for (let y = cy0; y <= cy1; y += step) {
      if (!inPoly(x, y, pts)) continue; const d = segDist(x, y, pts); if (d > bd) { bd = d; best = [x, y]; }
    }
    cx0 = best[0] - step * 2; cx1 = best[0] + step * 2; cy0 = best[1] - step * 2; cy1 = best[1] + step * 2; step /= 5;
  }
  return best;
}
const empireGeo = history.empires.map((e) => {
  const pts = e.extent.map((q) => P(q[0], q[1]));
  const [lx, ly] = poleOf(pts);
  const cap = e.capitalLatLon ? P(...llOf(e.capitalLatLon)) : null;
  return { e, pts, lx, ly, cap };
});
export interface RouteGeo { id: string; name: string; kind: string; pts: [number, number][]; trunk: boolean; path: [number, number][]; cum: number[]; len: number; t: number; status: string; real: boolean; src?: string }
const BEND: Record<string, number> = { rail: 0.06, expressway: 0.03, air: 0.18 };
function samplePath(pts: [number, number][], bend: number): [number, number][] {
  const out: [number, number][] = [pts[0]];
  for (let k = 1; k < pts.length; k++) {
    const [ax, ay] = pts[k - 1], [bx, by] = pts[k], mx = (ax + bx) / 2, my = (ay + by) / 2, dx = bx - ax, dy = by - ay, sgn = k % 2 ? 1 : -1;
    const qx = mx - dy * bend * sgn, qy = my + dx * bend * sgn; const n = Math.max(4, Math.ceil(Math.hypot(dx, dy) / 15));
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * ax + 2 * u * t * qx + t * t * bx, u * u * ay + 2 * u * t * qy + t * t * by]); }
  }
  return out;
}
export const routeGeo: RouteGeo[] = routes.map((rt) => {
  const real = Array.isArray(rt.path) && rt.path.length > 1;
  const pts = real ? rt.path!.map(([lon, lat]) => projectLonLat(lon, lat) as [number, number])
    : rt.cities.map((id) => cityGeoById.get(id)).filter((g): g is CityGeo => !!g).map((g) => [g.x, g.y] as [number, number]);
  // real alignments are drawn as traced; air routes (2 airports) get a gentle great-circle-like arc
  const path = pts.length > 1 ? (real && rt.kind !== "air" ? pts : samplePath(pts, BEND[rt.kind] ?? 0.05)) : pts;
  const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  return { id: rt.id, name: rt.name ?? "", kind: rt.kind, pts, trunk: real || rt.kind !== "rail" || pts.length >= 7, path, cum, len: cum[cum.length - 1], t: rt.t ?? 1, status: rt.status ?? "open", real, src: rt.src };
}).filter((r) => r.pts.length > 1);

// ---- road network (data/roadnet.json, OpenStreetMap): one cached world-space Path2D per class (0 NH, 1 SH, 2 MDR) ----
let _road: Path2D[] | null = null;
// the web build loads roads just after the map first appears (#49): repaint once they arrive
onRoadsLoaded(() => { _road = null; app.dirty = true; });
function roadPaths(): Path2D[] {
  if (_road) return _road;
  _road = [0, 1, 2].map(() => new Path2D());
  const q = roadnet.q || 1000;
  for (const l of roadnet.lines) {
    const p = _road[l.c] ?? _road[2];
    let x = l.p[0], y = l.p[1];
    for (let i = 0; i < l.p.length; i += 2) {
      if (i) { x += l.p[i]; y += l.p[i + 1]; }
      const [wx, wy] = projectLonLat(x / q, y / q); i ? p.lineTo(wx, wy) : p.moveTo(wx, wy);
    }
  }
  return _road;
}

// ---- rail network (data/railnet.json), one cached world-space Path2D per traffic class ----
// index 4 = Dedicated Freight Corridors (f); OSM-only track (o) joins the secondary class so it shows at mid zoom
let _rail: Path2D[] | null = null;
function railPaths(): Path2D[] {
  if (_rail) return _rail;
  _rail = [0, 1, 2, 3, 4].map(() => new Path2D());
  for (const l of railnet.lines) {
    const k = l.f ? 4 : l.o ? 1 : l.t >= 60 ? 3 : l.t >= 20 ? 2 : l.t >= 6 ? 1 : 0, p = _rail[k];
    for (let i = 0; i < l.p.length; i += 2) { const [x, y] = projectLonLat(l.p[i], l.p[i + 1]); i ? p.lineTo(x, y) : p.moveTo(x, y); }
  }
  return _rail;
}
const polyline = (ctx: C, pts: [number, number][], tx: (x: number, y: number) => [number, number]) => {
  ctx.beginPath(); pts.forEach(([x, y], k) => { const [a, b] = tx(x, y); k ? ctx.lineTo(a, b) : ctx.moveTo(a, b); });
};

// ---- city glyph cache ----
const cityCache = new Map<string, HTMLCanvasElement>();
function cityGlyph(tier: number, variant: number, size: number, capital: boolean): HTMLCanvasElement {
  const sz = Math.max(10, Math.round(size / 2) * 2);
  const key = `${tier}|${variant}|${sz}|${capital}`;
  let cv = cityCache.get(key); if (cv) return cv;
  cv = document.createElement("canvas"); cv.width = cv.height = sz * 2;
  const ctx = cv.getContext("2d")!; ctx.translate(sz, sz); const u = sz / 2;
  // ground plate
  ctx.beginPath(); ctx.ellipse(0, u * 0.25, u * 0.95, u * 0.62, 0, 0, Math.PI * 2); ctx.fillStyle = "rgba(60,45,30,0.35)"; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, u * 0.15, u * 0.88, u * 0.56, 0, 0, Math.PI * 2); ctx.fillStyle = "#c8b48a"; ctx.fill();
  if (tier <= 2) { // walls
    ctx.beginPath(); ctx.ellipse(0, u * 0.15, u * 0.86, u * 0.54, 0, 0, Math.PI * 2); ctx.strokeStyle = "#7d6a52"; ctx.lineWidth = Math.max(1.5, u * 0.09); ctx.stroke();
    ctx.strokeStyle = "#e9dcc0"; ctx.lineWidth = Math.max(0.6, u * 0.03); ctx.stroke();
  }
  const n = [0, 12, 9, 6, 4][tier];
  const blds: [number, number, number][] = [];
  for (let k = 0; k < n; k++) {
    const a = hash2(variant * 31 + k, 5) * Math.PI * 2, rr = Math.sqrt(hash2(k, variant + 9)) * 0.62;
    blds.push([Math.cos(a) * rr * u, u * 0.15 + Math.sin(a) * rr * u * 0.6, 0.18 + hash2(k + 3, variant) * 0.14 + (rr < 0.25 ? 0.12 : 0)]);
  }
  blds.sort((a, b) => a[1] - b[1]);
  const roofs = ["#b5523a", "#c96a3f", "#8e3b2e", "#e8e0d0", "#d9a441"];
  for (const [bx, by, h] of blds) {
    const w = u * 0.27, hh = u * h * (tier === 1 ? 1.7 : 1.2);
    ctx.fillStyle = "#efe6d2"; ctx.fillRect(bx - w / 2, by - hh, w, hh);
    ctx.fillStyle = "#c9bca0"; ctx.fillRect(bx, by - hh, w / 2, hh);
    ctx.beginPath(); ctx.moveTo(bx - w * 0.6, by - hh); ctx.lineTo(bx, by - hh - w * 0.5); ctx.lineTo(bx + w * 0.6, by - hh); ctx.closePath();
    ctx.fillStyle = roofs[(hash2(bx | 0, by | 0) * roofs.length) | 0]; ctx.fill();
    if (u > 14) { ctx.fillStyle = "rgba(60,50,40,0.5)"; for (let wy = by - hh + w * 0.3; wy < by - w * 0.2; wy += w * 0.45) ctx.fillRect(bx - w * 0.3, wy, w * 0.15, w * 0.18); }
  }
  if (tier <= 2) for (const a of [0.2, 1.2, 2.2, 3.4, 4.4, 5.4]) { // towers
    const tx = Math.cos(a) * u * 0.86, ty = u * 0.15 + Math.sin(a) * u * 0.54;
    ctx.fillStyle = "#8b7558"; ctx.fillRect(tx - u * 0.07, ty - u * 0.22, u * 0.14, u * 0.24);
    ctx.fillStyle = "#6a3a2a"; ctx.beginPath(); ctx.moveTo(tx - u * 0.1, ty - u * 0.22); ctx.lineTo(tx, ty - u * 0.36); ctx.lineTo(tx + u * 0.1, ty - u * 0.22); ctx.fill();
  }
  if (capital) { // flag
    ctx.strokeStyle = "#3a2a1a"; ctx.lineWidth = Math.max(1, u * 0.04); ctx.beginPath(); ctx.moveTo(0, -u * 0.25); ctx.lineTo(0, -u * 0.95); ctx.stroke();
    ctx.fillStyle = "#e8c36a"; ctx.beginPath(); ctx.moveTo(0, -u * 0.95); ctx.lineTo(u * 0.35, -u * 0.83); ctx.lineTo(0, -u * 0.7); ctx.fill();
  }
  cityCache.set(key, cv); return cv;
}

const fmtPop = (p: number) => (p >= 1e6 ? (p / 1e6).toFixed(p >= 1e7 ? 0 : 1) : p >= 1e3 ? Math.round(p / 1e3) + "k" : String(p));
function roundRect(ctx: C, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

interface Box { x0: number; y0: number; x1: number; y1: number }
class Collide {
  boxes: Box[] = [];
  test(b: Box) { for (const o of this.boxes) if (b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0) return false; return true; }
  add(b: Box) { this.boxes.push(b); }
  try(b: Box) { if (!this.test(b)) return false; this.add(b); return true; }
}

function curve(ctx: C, pts: [number, number][], tx: (x: number, y: number) => [number, number], bend: number) {
  ctx.beginPath(); const [sx, sy] = tx(pts[0][0], pts[0][1]); ctx.moveTo(sx, sy);
  for (let k = 1; k < pts.length; k++) {
    const [ax, ay] = tx(pts[k - 1][0], pts[k - 1][1]), [bx, by] = tx(pts[k][0], pts[k][1]);
    const mx = (ax + bx) / 2, my = (ay + by) / 2, dx = bx - ax, dy = by - ay, sgn = k % 2 ? 1 : -1;
    ctx.quadraticCurveTo(mx - dy * bend * sgn, my + dx * bend * sgn, bx, by);
  }
}

// ---- region outlines (states, districts, advisor highlights) in world coordinates, cached ----
interface Region { fill: Path2D; edge: Path2D }
const regionCache = new Map<string, Region>();
function buildRegion(test: (i: number) => boolean, x0: number, y0: number, x1: number, y1: number): Region {
  const fill = new Path2D(), edge = new Path2D();
  const [c0, r0] = cellAt(x0, y0), [c1, r1] = cellAt(x1, y1);
  for (let r = Math.max(0, r0 - 1); r <= Math.min(ROWS - 1, r1 + 1); r++) for (let c = Math.max(0, c0 - 2); c <= Math.min(COLS - 1, c1 + 2); c++) {
    const i = r * COLS + c; if (!test(i)) continue; const x = cellX(c, r), y = cellY(r);
    fill.moveTo(x + CORNER[0][0] * R, y + CORNER[0][1] * R); for (let k = 1; k < 6; k++) fill.lineTo(x + CORNER[k][0] * R, y + CORNER[k][1] * R); fill.closePath();
    for (let k = 0; k < 6; k++) { const [nc, nr] = neighbor(c, r, k); if (inGrid(nc, nr) && test(nr * COLS + nc)) continue; edge.moveTo(x + CORNER[k][0] * R, y + CORNER[k][1] * R); edge.lineTo(x + CORNER[(k + 1) % 6][0] * R, y + CORNER[(k + 1) % 6][1] * R); }
  }
  return { fill, edge };
}
export function stateRegion(id: string): Region | null {
  const g = stateGeo.find((x) => x.id === id); if (!g) return null; const key = "s:" + id;
  let rg = regionCache.get(key); if (!rg) { rg = buildRegion((i) => stateIdx[i] === g.k, g.x0, g.y0, g.x1, g.y1); regionCache.set(key, rg); } return rg;
}
export function districtRegion(id: string): Region | null {
  const g = districtGeoById.get(id); if (!g) return null; const key = "d:" + id;
  let rg = regionCache.get(key); if (!rg) { rg = buildRegion((i) => districtIdx[i] === g.k, g.x0, g.y0, g.x1, g.y1); regionCache.set(key, rg); } return rg;
}
let hlCache: { v: number; rg: Region | null; pts: [number, number][] } = { v: -1, rg: null, pts: [] };
function highlightRegion(): typeof hlCache {
  const h = app.highlight; if (!h) return { v: -1, rg: null, pts: [] };
  if (hlCache.v === h.v) return hlCache;
  let rg: Region | null = null; const pts: [number, number][] = [];
  if (h.kind === "state") {
    const ks = new Set(worldStates.map((w, i) => (h.ids.has(w.id) ? i + 1 : 0)).filter(Boolean));
    const gs = stateGeo.filter((g) => ks.has(g.k));
    if (gs.length) rg = buildRegion((i) => ks.has(stateIdx[i]), Math.min(...gs.map((g) => g.x0)), Math.min(...gs.map((g) => g.y0)), Math.max(...gs.map((g) => g.x1)), Math.max(...gs.map((g) => g.y1)));
  } else if (h.kind === "district") {
    const gs = districtGeo.filter((g) => h.ids.has(g.id)); const ks = new Set(gs.map((g) => g.k));
    if (gs.length) rg = buildRegion((i) => ks.has(districtIdx[i]), Math.min(...gs.map((g) => g.x0)), Math.min(...gs.map((g) => g.y0)), Math.max(...gs.map((g) => g.x1)), Math.max(...gs.map((g) => g.y1)));
    for (const d of pointDistricts) if (h.ids.has(d.id)) pts.push(projectLonLat(d.lon, d.lat));
  } else for (const g of cityGeo) if (h.ids.has(g.c.id)) pts.push([g.x, g.y]);
  hlCache = { v: h.v, rg, pts }; return hlCache;
}
/** screen rects covered by HUD chrome (top bar, quick bar, legend…): labels avoid them */
export const uiRects: { x0: number; y0: number; x1: number; y1: number }[] = [];
const milGeo = () => military.map((m) => ({ m, xy: P(m.lon, m.lat) }));
let _mil: ReturnType<typeof milGeo> | null = null;
const hzEvGeo = () => hazards.events.map((e) => ({ e, xy: P(e.lon, e.lat) }));
let _hz: ReturnType<typeof hzEvGeo> | null = null;
const ptDistGeo = pointDistricts.map((d) => ({ d, xy: P(d.lon, d.lat) }));

const WEBDRIVER = typeof navigator !== "undefined" && navigator.webdriver;
export function drawScene(ctx: C, t: number, afterRoutes?: () => void) {
  hits.length = 0;
  const { s, W, H, cx, cy, layers: L } = app;
  const tx = (x: number, y: number): [number, number] => [(x - cx) * s + W / 2, (y - cy) * s + H / 2];
  const vis = (x: number, y: number, m = 60) => { const sx = (x - cx) * s + W / 2, sy = (y - cy) * s + H / 2; return sx > -m && sx < W + m && sy > -m && sy < H + m; };
  const hexPx = HW * s;
  const col = new Collide();
  const ownLabel = new Set<string>(); // "kind:id" of places whose own name label was drawn this frame
  for (const r of uiRects) col.add(r);
  const hist = app.mode === "history";
  const lensDef = lensById(app.lens);
  const inWorld = (fn: () => void) => { ctx.save(); ctx.translate(W / 2 - cx * s, H / 2 - cy * s); ctx.scale(s, s); fn(); ctx.restore(); };

  // ---- history: empires ----
  if (hist && L.empires) {
    for (const g of empireGeo) {
      const e = g.e; if (app.year < e.start || app.year > e.end) continue;
      const span = Math.max(1, e.end - e.start), edge = Math.min(app.year - e.start, e.end - app.year), fade = Math.min(1, 0.35 + edge / Math.min(60, span / 3));
      ctx.beginPath(); g.pts.forEach(([x, y], k) => { const [a, b] = tx(x, y); k ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.closePath();
      ctx.globalAlpha = 0.28 * fade; ctx.fillStyle = e.color || "#c0392b"; ctx.fill();
      ctx.globalAlpha = 0.9 * fade; ctx.strokeStyle = e.color || "#c0392b"; ctx.lineWidth = 2.5; ctx.setLineDash([8, 5]); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }

  // ---- routes ----
  if (L.roads && !roadnet.lines.length) void loadRoads(); // Roads ticked before the background load finished (#49)
  if (!hist && L.roads && roadnet.lines.length) {
    // National Highways always; State Highways from mid zoom; major district roads when zoomed in
    const maxC = hexPx < 4 ? 0 : hexPx < 9 ? 1 : 2, rd = roadPaths();
    inWorld(() => {
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      for (let c = maxC; c >= 0; c--) {
        const w = [2.2, 1.5, 1.0][c] * Math.min(1.8, Math.max(0.8, hexPx / 12));
        ctx.strokeStyle = ["rgba(120,40,20,0.9)", "rgba(150,90,30,0.8)", "rgba(120,110,95,0.65)"][c]; ctx.lineWidth = w / s; ctx.stroke(rd[c]);
        if (c === 0 && hexPx >= 6) { ctx.strokeStyle = "rgba(255,200,120,0.95)"; ctx.lineWidth = (w * 0.45) / s; ctx.stroke(rd[0]); }
      }
    });
  }
  if (!hist && L.rail && railnet.lines.length) {
    // full passenger network: trunk lines always, secondary and branch lines appear as you zoom in
    const minK = hexPx < 3 ? 2 : hexPx < 7 ? 1 : 0, rp = railPaths();
    inWorld(() => {
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      for (let k = minK; k <= 3; k++) {
        const w = (hexPx < 6 ? [0.9, 1.2, 1.6, 2.2] : [1.6, 2.2, 3, 4])[k] * Math.min(1.6, Math.max(1, hexPx / 14));
        ctx.strokeStyle = k >= 2 ? "rgba(40,28,20,0.88)" : "rgba(55,40,30,0.7)"; ctx.lineWidth = w / s; ctx.stroke(rp[k]);
        if (hexPx >= 6 && k >= 1) { ctx.setLineDash([Math.max(3, hexPx * 0.12) / s, Math.max(3, hexPx * 0.1) / s]); ctx.strokeStyle = "rgba(235,225,200,0.9)"; ctx.lineWidth = (w * 0.42) / s; ctx.stroke(rp[k]); ctx.setLineDash([]); }
      }
      // Dedicated Freight Corridors: a solid purple line with a gold core at every zoom (rivers are blue)
      const fw = (hexPx < 6 ? 2.2 : 4) * Math.min(1.6, Math.max(1, hexPx / 14));
      ctx.strokeStyle = "rgba(78,24,96,0.92)"; ctx.lineWidth = fw / s; ctx.stroke(rp[4]);
      ctx.strokeStyle = "rgba(255,206,84,0.95)"; ctx.lineWidth = (fw * 0.35) / s; ctx.stroke(rp[4]);
    });
  }
  if (!hist && L.sea) {
    const sl = seaLanes();
    if (sl.length) {
      ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash([5, 6]);
      ctx.strokeStyle = "rgba(230,244,255,0.75)"; ctx.lineWidth = Math.max(1.4, Math.min(2.4, hexPx * 0.06));
      for (const l of sl) { polyline(ctx, l.path, tx); ctx.stroke(); }
      ctx.restore();
    }
  }
  if (!hist && L.air) {
    ctx.lineCap = "round";
    for (const r of routeGeo) {
      if (r.kind !== "air") continue;
      const busy = r.t >= 4; if (hexPx < 3 && r.t < 2) continue;
      // curated routes (hand-added since the 2014 OpenFlights snapshot, not verified against a schedule): long amber dashes
      const cur = r.src === "curated";
      polyline(ctx, r.path, tx); ctx.setLineDash(cur ? [6, 4] : busy ? [2, 5] : [1.5, 5]);
      ctx.strokeStyle = cur ? "rgba(255,214,150,0.55)" : busy ? "rgba(230,245,255,0.85)" : "rgba(220,238,255,0.5)"; ctx.lineWidth = busy ? 2 : 1.2; ctx.stroke(); ctx.setLineDash([]);
    }
  }
  if (!hist) for (const r of routeGeo) {
    if (r.kind === "rail" && L.rail && !railnet.lines.length) {
      if (!r.trunk && hexPx < 6) continue;
      curve(ctx, r.pts, tx, 0.06); ctx.strokeStyle = "rgba(40,28,20,0.85)"; ctx.lineWidth = hexPx < 6 ? 2 : Math.max(2.5, Math.min(5, hexPx * 0.12)); ctx.stroke();
      ctx.setLineDash([Math.max(3, hexPx * 0.12), Math.max(3, hexPx * 0.1)]); ctx.strokeStyle = "rgba(235,225,200,0.9)"; ctx.lineWidth = Math.max(1, Math.min(2.5, hexPx * 0.05)); ctx.stroke(); ctx.setLineDash([]);
    } else if (r.kind === "expressway" && L.expressway) {
      const building = /construction/.test(r.status), opening = /opening/.test(r.status);
      if (r.real) polyline(ctx, r.path, tx); else curve(ctx, r.pts, tx, 0.03);
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.globalAlpha = building ? 0.75 : 1;
      ctx.strokeStyle = "rgba(90,40,10,0.8)"; ctx.lineWidth = Math.max(3, Math.min(7, hexPx * 0.16)); if (building) ctx.setLineDash([7, 5]); ctx.stroke();
      ctx.strokeStyle = building ? "#f4c088" : opening ? "#f5a84a" : "#f08a24"; ctx.lineWidth = Math.max(1.6, Math.min(4.5, hexPx * 0.09)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
  }

  afterRoutes?.();

  // ---- hazard zone outlines (hazard lenses) ----
  if (!hist && lensDef.overlay === "hazards") {
    const kind = app.lens.slice(3);
    for (const z of hazards.zones) {
      if (kind !== "all" && z.kind !== kind) continue;
      const pts = hazardZonePts(z); ctx.beginPath(); pts.forEach(([x, y], k) => { const [a, b] = tx(x, y); k ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.closePath();
      ctx.setLineDash([6, 4]); ctx.strokeStyle = HAZARD_COLOR[z.kind] ?? "#7a1f1a"; ctx.globalAlpha = 0.35 + z.severity * 0.1; ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
  }
  // ---- advisor highlight ----
  if (app.highlight) {
    const hl = highlightRegion();
    if (hl.rg) inWorld(() => {
      ctx.fillStyle = "rgba(255,214,90,0.30)"; ctx.fill(hl.rg!.fill);
      ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(60,30,0,0.55)"; ctx.lineWidth = 5 / s; ctx.stroke(hl.rg!.edge);
      ctx.strokeStyle = "#ffd75e"; ctx.lineWidth = 2.2 / s; ctx.stroke(hl.rg!.edge);
    });
    const pulse = 1 + 0.12 * Math.sin(t / 220);
    for (const [x, y] of hl.pts) { if (!vis(x, y)) continue; const [sx, sy] = tx(x, y); ctx.beginPath(); ctx.arc(sx, sy, 13 * pulse, 0, Math.PI * 2); ctx.strokeStyle = "#ffd75e"; ctx.lineWidth = 3; ctx.shadowColor = "rgba(255,200,60,.9)"; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0; }
    if (hl.pts.length) app.dirty = true;
  }

  // ---- per-hex yield pips (closest zoom) ----
  if (L.yields && hexPx >= 56 && !hist) {
    const [c0, r0] = cellAt(cx - W / 2 / s, cy - H / 2 / s), [c1, r1] = cellAt(cx + W / 2 / s, cy + H / 2 / s);
    for (let r = Math.max(0, r0 - 1); r <= Math.min(ROWS - 1, r1 + 1); r++) for (let c = Math.max(0, c0 - 1); c <= Math.min(COLS - 1, c1 + 1); c++) {
      const i = r * COLS + c; if (!stateIdx[i]) continue;
      const y = hexYields(i); if (!y[0] && !y[1] && !y[2]) continue;
      const sp = pipSprite(y[0], y[1], y[2], app.dpr); const [sx, sy] = tx(cellX(c, r), cellY(r));
      ctx.drawImage(sp, sx - sp.width / app.dpr / 2, sy + R * s * 0.48 - sp.height / app.dpr / 2, sp.width / app.dpr, sp.height / app.dpr);
    }
  }

  // ---- districts ----
  const distLabels: [string, number, number][] = [];
  const distBoxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
  if (!hist && L.districts && hexPx >= 30) {
    const sz = Math.min(hexPx * 0.62, 70);
    for (const g of cityGeo) for (const d of g.districts) {
      const x = cellX(d.col, d.row), y = cellY(d.row); if (!vis(x, y)) continue;
      const [sx, sy] = tx(x, y);
      // plate
      ctx.beginPath(); for (let k = 0; k < 6; k++) ctx.lineTo(sx + CORNER[k][0] * R * s * 0.86, sy + CORNER[k][1] * R * s * 0.86); ctx.closePath();
      ctx.fillStyle = "rgba(30,25,20,0.18)"; ctx.fill(); ctx.strokeStyle = "rgba(232,195,106,0.55)"; ctx.lineWidth = 1.5; ctx.stroke();
      const b = badge(d.type, DISTRICT_COLOR[d.type] ?? "#777", sz * app.dpr, "hex");
      ctx.drawImage(b, sx - b.width / 2 / app.dpr, sy - b.height / 2 / app.dpr, b.width / app.dpr, b.height / app.dpr);
      if (hexPx > 90 && L.labels) distLabels.push([d.name, sx, sy + sz * 0.5 + 2]);
      distBoxes.push({ x0: sx - sz / 2, y0: sy - sz / 2, x1: sx + sz / 2, y1: sy + sz / 2 });
      hits.push({ x: sx, y: sy, r: sz / 2, sel: { kind: "city", id: g.c.id }, pri: 2 });
    }
  }

  // ---- label layout: tier-1 banners, then state labels (choropleth lenses), then other banners ----
  const bannerList: { g: CityGeo; x: number; y: number; sel: boolean }[] = [];
  const stateLabels: { sg: (typeof stateGeo)[number]; x: number; y: number; fs: number }[] = [];
  const choro = !hist && !lensDef.terrainLike && L.labels;
  const selId = app.selection?.kind === "city" ? app.selection.id : "";
  const layoutBanners = (pass: number) => {
    if (!(L.cities && L.labels && !hist)) return;
    const showTier = hexPx < 4 ? 1 : hexPx < 7 ? 2 : hexPx < 14 ? 3 : 4;
    for (const g of cityGeo) {
      const sel = g.c.id === selId;
      if (pass === 0 ? !(sel || g.c.tier === 1) : (sel || g.c.tier === 1)) continue;
      if (g.c.tier > showTier && !sel) continue; if (!vis(g.x, g.y)) continue;
      const [sx, sy] = tx(g.x, g.y);
      const off = hexPx < 12 ? 7 : Math.min(150, hexPx) * [0, 1, 0.85, 0.7, 0.58][g.c.tier] * 0.42;
      if (banner(ctx, g.c, sx, sy + off, col, sel, true)) bannerList.push({ g, x: sx, y: sy + off, sel });
      else if (hexPx < 12 && banner(ctx, g.c, sx, sy - off - (g.c.tier === 1 ? 21.5 : 19.5), col, sel, true)) bannerList.push({ g, x: sx, y: sy - off - (g.c.tier === 1 ? 21.5 : 19.5), sel });
    }
  };
  layoutBanners(0);
  if (choro) for (const sg of stateGeo) {
    if (!vis(sg.cx, sg.cy, 200)) continue; const [sx, sy] = tx(sg.cx, sg.cy);
    const fs = Math.max(9, Math.min(22, Math.sqrt(sg.cells) * hexPx * 0.09));
    if (fs < 9.5 && sg.cells < 40) continue;
    ctx.font = `bold ${fs}px ${SERIF}`; const name = (stateById.get(sg.id)?.name ?? sg.name).toUpperCase();
    const w = ctx.measureText(fs > 12 ? name.split("").join("\u2009") : name).width;
    const box = { x0: sx - w / 2, y0: sy - fs * 0.6, x1: sx + w / 2, y1: sy + fs * 1.5 };
    let placed = false;
    for (const dy of [0, -fs * 1.7, fs * 1.9, -fs * 3.2]) {
      const bb = { ...box, y0: box.y0 + dy, y1: box.y1 + dy };
      if (col.test(bb)) { col.add(bb); stateLabels.push({ sg, x: sx, y: sy + dy, fs }); placed = true; break; }
    }
    if (!placed && fs >= 14) { col.add(box); stateLabels.push({ sg, x: sx, y: sy, fs }); }
  }
  layoutBanners(1);

  // reserve city glyphs so badges don't pile on top of them
  if (L.cities && !hist) {
    const showTier = hexPx < 4 ? 1 : hexPx < 7 ? 2 : hexPx < 14 ? 3 : 4;
    for (const g of cityGeo) {
      if (g.c.tier > showTier || !vis(g.x, g.y)) continue; const [sx, sy] = tx(g.x, g.y);
      const rr = hexPx < 12 ? 6 : Math.min(150, hexPx) * [0, 1, 0.85, 0.7, 0.58][g.c.tier] * 0.38;
      col.add({ x0: sx - rr, y0: sy - rr, x1: sx + rr, y1: sy + rr * 0.8 });
    }
  }
  for (const b of distBoxes) col.add(b);
  for (const [nm, lx, ly] of distLabels) labelText(ctx, nm, lx, ly, Math.min(12.5, hexPx * 0.09), "#fff6dc", col, true);

  // ---- markers (badges) ----
  const drawBadge = (name: string, color: string, x: number, y: number, size: number, sel: Selection, shape: "circle" | "hex" | "diamond" = "circle", pri = 1, alpha = 1, collide = false, fg?: string): [number, number] | null => {
    const [sx, sy] = tx(x, y);
    const isSel = !!sel && !!app.selection && app.selection.kind === sel.kind && app.selection.id === sel.id;
    const bx = { x0: sx - size / 2, y0: sy - size / 2, x1: sx + size / 2, y1: sy + size / 2 };
    if (collide && !isSel) { if (!col.test(bx)) return null; col.add(bx); } else if (pri >= 3) col.add(bx);
    const b = badge(name, color, size * app.dpr, shape, fg);
    if (alpha < 1) ctx.globalAlpha = alpha;
    ctx.drawImage(b, sx - b.width / 2 / app.dpr, sy - b.height / 2 / app.dpr, b.width / app.dpr, b.height / app.dpr);
    ctx.globalAlpha = 1;
    hits.push({ x: sx, y: sy, r: size / 2 + 2, sel, pri }); return [sx, sy];
  };
  if (!hist) {
    const resLens = lensDef.overlay === "resources";
    if ((L.resources && hexPx >= 13) || (resLens && hexPx >= 2.5)) { const sz = resLens ? Math.min(30, 15 + hexPx * 0.14) : Math.min(26, 12 + hexPx * 0.12); for (const g of resGeo) if (vis(g.p[0], g.p[1])) drawBadge(g.r.kind, RESOURCE_COLOR[g.r.kind] ?? "#777", g.p[0], g.p[1], sz, { kind: "resource", id: g.r.id }, "circle", 1, 1, true); }
    if (L.infra && hexPx >= 18) { const sz = Math.min(24, 12 + hexPx * 0.1); for (const g of infraGeo) if (vis(g.p[0], g.p[1])) drawBadge(g.f.kind, INFRA_COLOR[g.f.kind] ?? "#556", g.p[0], g.p[1], sz * g.k, { kind: "infra", id: g.f.id }, "diamond", 1, 1, true); }
    if (L.nature) {
      const sz = Math.min(26, 10 + hexPx * 0.14);
      if (hexPx >= 6) for (const g of parkGeo) if (vis(g.xy[0], g.xy[1])) {
        const pos = drawBadge(g.p.kind, PARK_COLOR[g.p.kind] ?? "#2f7a3a", g.xy[0], g.xy[1], sz, { kind: "park", id: g.p.id }, "circle", 1, 1, true);
        if (!pos) continue; const [sx, sy] = pos;
        if (hexPx >= 26 && L.labels) { const lb = labelText(ctx, g.p.name, sx, sy + sz / 2 + 2, 11, "#e8f5e0", col, true); if (lb) hits.push({ x: sx, y: sy + sz / 2 + 8, r: 10, sel: { kind: "park", id: g.p.id }, pri: 1 }); }
      }
    }
  }
  if (L.peaks && hexPx >= 5) for (const g of peakGeo) if (vis(g.xy[0], g.xy[1])) {
    const [sx, sy] = tx(g.xy[0], g.xy[1]);
    ctx.beginPath(); const k = g.pass ? 5 : 6; ctx.moveTo(sx - k, sy + k * 0.7); ctx.lineTo(sx, sy - k * 0.9); ctx.lineTo(sx + k, sy + k * 0.7); ctx.closePath();
    ctx.fillStyle = g.pass ? "#d9c7a0" : "#ffffff"; ctx.fill(); ctx.strokeStyle = "#3a2a1a"; ctx.lineWidth = 1.2; ctx.stroke();
    hits.push({ x: sx, y: sy, r: 8, sel: { kind: "peak", id: g.p.name }, pri: 1 });
    if (L.labels && hexPx >= 14) labelText(ctx, `${g.p.name} ${g.p.elevationM.toLocaleString()} m`, sx, sy + 8, 10.5, g.pass ? "#f3e6c4" : "#ffffff", col, true);
  }
  // wonders sit at their true coordinates, often inside a city's footprint (Taj Mahal, Red Fort), so they are drawn
  // after the city glyphs (see below) to stay visible
  const drawWonders = () => { if (!hist && L.wonders && hexPx >= 4) {
    const sz = Math.min(38, 15 + hexPx * 0.3);
    for (const g of wonderGeo) if (vis(g.p[0], g.p[1])) {
      const lk = wonderLook(g.w.id, g.w.kind);
      const [sx, sy] = drawBadge(lk.glyph, lk.bg, g.p[0], g.p[1], sz, { kind: "wonder", id: g.w.id }, "diamond", 3, 1, false, lk.fg)!;
      if (L.labels && hexPx >= 10 && labelText(ctx, g.w.name, sx, sy + sz / 2 + 1, 11.5, "#ffe9a8", col, true, true)) ownLabel.add("wonder:" + g.w.id);
    }
  } };
  if (!hist && (lensDef.overlay === "military" || L.defence) && hexPx >= 2.5) {
    const sz = Math.min(26, (lensDef.overlay === "military" ? 14 : 11) + hexPx * 0.12);
    for (const g of (_mil ??= milGeo())) if (vis(g.xy[0], g.xy[1])) {
      const pos = drawBadge("military", MIL_COLOR[g.m.branch] ?? "#4b5320", g.xy[0], g.xy[1], sz, { kind: "military", id: g.m.id }, "diamond", 2, 1, true);
      if (pos && L.labels && hexPx >= 24) labelText(ctx, g.m.name, pos[0], pos[1] + sz / 2 + 1, 10.5, "#e6ecf5", col, true);
    }
  }
  if (!hist && (lensDef.overlay === "hazards" || L.hazards)) {
    const kind = lensDef.overlay === "hazards" ? app.lens.slice(3) : "all";
    for (const g of (_hz ??= hzEvGeo())) {
      if (kind !== "all" && g.e.kind !== kind) continue; if (!vis(g.xy[0], g.xy[1])) continue;
      const sz = Math.max(14, Math.min(34, 10 + Math.sqrt(g.e.deaths ?? 100) * 0.12));
      const pos = drawBadge(g.e.kind in HAZARD_COLOR ? g.e.kind : "hazard", HAZARD_COLOR[g.e.kind] ?? "#7a1f1a", g.xy[0], g.xy[1], sz, { kind: "hazard", id: g.e.id }, "circle", 2, 1, hexPx < 6);
      if (pos && L.labels && hexPx >= 10 && labelText(ctx, `${g.e.name} ${g.e.year}`, pos[0], pos[1] + sz / 2 + 1, 10.5, "#ffe2d2", col, true, true)) ownLabel.add("hazard:" + g.e.id);
    }
  }
  if (!hist && L.admin && hexPx >= 5) {
    for (const g of ptDistGeo) if (vis(g.xy[0], g.xy[1])) {
      const pos = drawBadge("district", "#5a4a7a", g.xy[0], g.xy[1], Math.min(20, 10 + hexPx * 0.1), { kind: "district", id: g.d.id }, "diamond", 1, 1, true);
      if (pos && L.labels && hexPx >= 12) labelText(ctx, g.d.name, pos[0], pos[1] + 9, 10.5, "#efe6ff", col, true, true);
    }
  }
  if (hist && L.sites) {
    const sz = Math.min(28, 12 + hexPx * 0.16);
    for (const g of siteGeo) if (vis(g.xy[0], g.xy[1])) {
      const er = eraOf.get(g.s.era); const active = !er || (app.year >= er.start - 50 && app.year <= er.end + 50);
      const pos = drawBadge(g.s.kind, SITE_COLOR[g.s.kind] ?? "#7a5a3a", g.xy[0], g.xy[1], sz, { kind: "site", id: g.s.id }, "circle", 2, active ? 1 : 0.35, !active);
      if (!pos) continue; const [sx, sy] = pos;
      if (active && L.labels && hexPx >= 7) labelText(ctx, g.s.name, sx, sy + sz / 2 + 1, 11, "#ffe9c8", col, true, true);
    }
    // events near the year: pulsing rings
    for (const ev of history.events) {
      if (ev.lat === undefined || ev.lon === undefined) continue; const dy = Math.abs(ev.year - app.year); if (dy > 25) continue;
      const [x, y] = P(ev.lon, ev.lat); if (!vis(x, y)) continue; const [sx, sy] = tx(x, y);
      const ph = (t / 1200) % 1; ctx.beginPath(); ctx.arc(sx, sy, 6 + ph * 18, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,220,120,${(1 - ph) * (1 - dy / 26)})`; ctx.lineWidth = 2.5; ctx.stroke();
      app.dirty = true;
    }
  }

  // ---- state labels (choropleth/political lenses) ----
  const lens = lensDef;
  for (const { sg, x: sx, y: sy, fs } of stateLabels) {
    ctx.font = `bold ${fs}px ${SERIF}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const name = (stateById.get(sg.id)?.name ?? sg.name).toUpperCase();
    const spaced = fs > 12 ? name.split("").join("\u2009") : name;
    ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(20,15,10,0.55)"; ctx.strokeText(spaced, sx, sy); ctx.fillStyle = "rgba(255,250,235,0.95)"; ctx.fillText(spaced, sx, sy);
    if (lens.value && fs >= 10) { ctx.font = `600 ${Math.max(10, fs * 0.65)}px ${SANS}`; const v = (lens.label ?? lens.value)(sg.k); ctx.strokeText(v, sx, sy + fs * 0.95); ctx.fillStyle = "#ffe9a8"; ctx.fillText(v, sx, sy + fs * 0.95); }
    ctx.textBaseline = "alphabetic";
  }
  // ---- district names (admin layer, mid/close zoom) ----
  if (!hist && L.admin && L.labels && hexPx >= 9) {
    const sel = app.selection?.kind === "district" ? app.selection.id : "";
    for (const g of districtGeo) {
      const span = Math.sqrt(g.cells) * hexPx; if (span < 70 && g.id !== sel) continue;
      if (!vis(g.cx, g.cy, 40)) continue; const [sx, sy] = tx(g.cx, g.cy);
      const fs = Math.max(10, Math.min(15, span / 14));
      const nm = (districtById.get(g.id)?.name ?? g.name).toUpperCase();
      labelText(ctx, nm, sx, sy - fs / 2, fs, g.id === sel ? "#ffe08a" : "rgba(255,246,225,0.92)", col, true, true);
    }
  }

  // ---- history labels ----
  if (hist && L.empires) {
    const act = empireGeo.filter((g) => app.year >= g.e.start && app.year <= g.e.end).sort((a, b) => b.pts.length - a.pts.length);
    for (const g of act) if (g.cap && vis(g.cap[0], g.cap[1])) drawBadge("capital", g.e.color || "#7a2f3a", g.cap[0], g.cap[1], 20, { kind: "empire", id: g.e.id }, "circle", 3);
    const bottomLimit = H - (W <= 640 ? 260 : 150), leftLimit = W > 900 ? 310 : 0, topLimit = W <= 640 ? 150 : 104; // keep clear of the HUD
    // empire names are the primary layer in history mode: they collide only with each other (not small badges)
    const placedBoxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const free = (b: { x0: number; y0: number; x1: number; y1: number }) => placedBoxes.every((o) => b.x1 < o.x0 || b.x0 > o.x1 || b.y1 < o.y0 || b.y0 > o.y1);
    for (const g of act) {
      const e = g.e; if (!vis(g.lx, g.ly, 300)) continue;
      const fsz = Math.max(12, Math.min(24, 17 * Math.sqrt(s / 0.3)));
      ctx.font = `bold ${fsz}px ${SERIF}`;
      const nm = e.name.toUpperCase().split("").join("\u2009"); const w = ctx.measureText(nm).width;
      let [sx, sy] = tx(g.lx, g.ly);
      sy = Math.max(topLimit + fsz, Math.min(sy, bottomLimit)); sx = Math.max(sx, leftLimit + w / 2 + 6);
      let placed = false;
      for (const [dx, dy] of [[0, 0], [0, -34], [0, 34], [0, -68], [w * 0.4, 0], [-w * 0.4, 0], [0, 68]]) {
        const bb = { x0: sx + dx - w / 2 - 4, y0: sy + dy - fsz, x1: sx + dx + w / 2 + 4, y1: sy + dy + 20 };
        if (bb.y1 > bottomLimit + 20 || bb.y0 < topLimit) continue;
        if (free(bb)) { placedBoxes.push(bb); col.add(bb); sx += dx; sy += dy; placed = true; break; }
      }
      if (!placed) continue;
      ctx.textAlign = "center";
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(20,10,5,0.7)"; ctx.strokeText(nm, sx, sy); ctx.fillStyle = "#fff4d6"; ctx.fillText(nm, sx, sy);
      ctx.font = `italic 12px ${SERIF}`; const yr = `${fmtYear(e.start)} – ${fmtYear(e.end)}`; ctx.lineWidth = 3; ctx.strokeText(yr, sx, sy + 16); ctx.fillStyle = "#f3d9a0"; ctx.fillText(yr, sx, sy + 16);
      hits.push({ x: sx, y: sy - 6, r: 0, w: w / 2 + 4, h: 14, sel: { kind: "empire", id: e.id }, pri: 1 });
    }
  }

  // ---- cities ----
  if (L.cities && !hist) {
    const showTier = hexPx < 4 ? 1 : hexPx < 7 ? 2 : hexPx < 14 ? 3 : 4;
    // lens extras under city glyphs
    for (const g of cityGeo) {
      if (!vis(g.x, g.y, 100)) continue; const [sx, sy] = tx(g.x, g.y);
      if (app.lens === "population") { const pop = g.c.population; const rr = Math.max(3, Math.sqrt(pop / 1e6) * 7 * Math.sqrt(s / 0.3)); ctx.beginPath(); ctx.arc(sx, sy, rr, 0, Math.PI * 2); ctx.fillStyle = "rgba(190,40,40,0.35)"; ctx.fill(); ctx.strokeStyle = "rgba(255,230,220,0.8)"; ctx.lineWidth = 1; ctx.stroke(); }
      if (app.lens === "gdp" && g.c.tier <= showTier) { const n = Math.max(1, Math.min(10, Math.round(g.c.yields.gold / 3))); coins(ctx, sx + 12, sy + 4, n, Math.max(4, Math.min(9, hexPx * 0.14))); }
    }
    for (const g of cityGeo) {
      if (g.c.tier > showTier && !(app.selection?.kind === "city" && app.selection.id === g.c.id)) continue;
      if (!vis(g.x, g.y)) continue;
      const [sx, sy] = tx(g.x, g.y);
      const tf = [0, 1, 0.85, 0.7, 0.58][g.c.tier];
      const cap = g.c.capital === "national" || g.c.capital === "state";
      if (hexPx < 12) {
        const rr = [0, 5, 4, 3.2, 2.6][g.c.tier];
        ctx.beginPath(); ctx.arc(sx, sy, rr + 1.5, 0, Math.PI * 2); ctx.fillStyle = "#1a1410"; ctx.fill();
        ctx.beginPath(); ctx.arc(sx, sy, rr, 0, Math.PI * 2); ctx.fillStyle = g.c.capital === "national" ? "#ffd75e" : "#f2ead8"; ctx.fill();
        hits.push({ x: sx, y: sy, r: rr + 5, sel: { kind: "city", id: g.c.id }, pri: 4 });
      } else {
        const size = Math.min(150, hexPx * 1.0) * tf;
        const gl = cityGlyph(g.c.tier, (hash2(g.col, g.row) * 4) | 0, size * app.dpr, cap);
        const dw = gl.width / app.dpr;
        ctx.drawImage(gl, sx - dw / 2, sy - dw / 2 - size * 0.08, dw, dw);
        hits.push({ x: sx, y: sy, r: size * 0.5, sel: { kind: "city", id: g.c.id }, pri: 4 });
      }
    }
    drawWonders();
    // banners (labels) with collision, by priority (sorted tier then pop)
    for (const b of bannerList) if (banner(ctx, b.g.c, b.x, b.y, col, b.sel, false)) ownLabel.add("city:" + b.g.c.id);
  } else drawWonders();

  // ---- selection highlight ----
  const sel = app.selection;
  if (sel) {
    let p: [number, number] | null = null;
    // the selected place's name, drawn by the highlight at any zoom: a searched place must be findable on the map
    let selName: string | undefined;
    if (sel.kind === "city") { const g = cityGeoById.get(sel.id); if (g) { p = [g.x, g.y]; selName = g.c.name; } }
    else if (sel.kind === "wonder") { const g = wonderGeo.find((g) => g.w.id === sel.id); p = g?.p ?? null; selName = g?.w.name; }
    else if (sel.kind === "site") { const g = siteGeo.find((g) => g.s.id === sel.id); p = g?.xy ?? null; selName = g?.s.name; }
    else if (sel.kind === "park") { const g = parkGeo.find((g) => g.p.id === sel.id); p = g?.xy ?? null; selName = g?.p.name; }
    else if (sel.kind === "infra") { const g = infraGeo.find((g) => g.f.id === sel.id); p = g?.p ?? null; selName = g?.f.name; }
    else if (sel.kind === "peak") { const g = peakGeo.find((g) => g.p.name === sel.id); p = g?.xy ?? null; selName = g?.p.name; }
    else if (sel.kind === "resource") { const g = resGeo.find((g) => g.r.id === sel.id); p = g?.p ?? null; selName = g?.r.label ?? undefined; }
    else if (sel.kind === "military") { const g = (_mil ??= milGeo()).find((g) => g.m.id === sel.id); p = g?.xy ?? null; selName = g?.m.name; }
    else if (sel.kind === "hazard") {
      const hg = (_hz ??= hzEvGeo()).find((g) => g.e.id === sel.id); p = hg?.xy ?? null; selName = hg ? `${hg.e.name} ${hg.e.year}` : undefined;
      const z = p ? undefined : hazards.zones.find((q) => q.id === sel.id);
      if (z) {
        const pts = hazardZonePts(z); ctx.beginPath(); pts.forEach(([x, y], k) => { const [a, b] = tx(x, y); k ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.closePath();
        ctx.fillStyle = (HAZARD_COLOR[z.kind] ?? "#b8492e") + "33"; ctx.fill();
        ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(20,10,0,0.55)"; ctx.lineWidth = 5; ctx.stroke();
        ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = 2.4; ctx.shadowColor = "rgba(255,210,90,0.9)"; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0;
      }
    }
    else if (sel.kind === "district" || sel.kind === "state") {
      const rg = sel.kind === "district" ? districtRegion(sel.id) : stateRegion(sel.id);
      if (rg) inWorld(() => {
        ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(20,10,0,0.55)"; ctx.lineWidth = 5 / s; ctx.stroke(rg.edge);
        ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = 2.4 / s; ctx.shadowColor = "rgba(255,210,90,0.9)"; ctx.shadowBlur = 8; ctx.stroke(rg.edge); ctx.shadowBlur = 0;
      });
      else if (sel.kind === "district") { const d = ptDistGeo.find((g) => g.d.id === sel.id); if (d) p = d.xy; }
    }
    if (p) {
      const [c, r] = cellAt(p[0], p[1]); const [sx, sy] = tx(cellX(c, r), cellY(r));
      const pulse = 1 + 0.06 * Math.sin(t / 250);
      ctx.beginPath(); for (let k = 0; k < 6; k++) ctx.lineTo(sx + CORNER[k][0] * R * s * pulse, sy + CORNER[k][1] * R * s * pulse); ctx.closePath();
      ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = 3; ctx.shadowColor = "rgba(255,210,90,0.9)"; ctx.shadowBlur = 10; ctx.stroke(); ctx.shadowBlur = 0;
      // the hex ring marks the game cell; the ring/dot below marks the item's exact location inside it
      const [ex, ey] = tx(p[0], p[1]);
      if (hexPx < 20) { ctx.beginPath(); ctx.arc(ex, ey, 14 * pulse, 0, Math.PI * 2); ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = 2.5; ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(ex, ey, 3, 0, Math.PI * 2); ctx.fillStyle = "#ffe08a"; ctx.fill(); ctx.strokeStyle = "rgba(20,10,0,.7)"; ctx.lineWidth = 1; ctx.stroke(); }
      // skip it when the place's own map label was drawn this frame (close zoom), so the name isn't shown twice
      const tagY = ey - Math.max(18, R * s * 0.95) - 6, show = !!selName && !ownLabel.has(sel.kind + ":" + sel.id);
      if (show) selTag(ctx, selName!, ex, tagY);
      // automation only: where the name is, so the smoke test can check it is on screen and above the bottom sheet (#29)
      if (WEBDRIVER) { const v = show || ownLabel.has(sel.kind + ":" + sel.id) ? `${selName}@${Math.round(ex)},${Math.round(tagY)}` : ""; const cv = ctx.canvas as HTMLCanvasElement; if (cv.dataset.selTag !== v) cv.dataset.selTag = v; }
      app.dirty = true;
    }
  }
  // hover: district outline + hex
  if (app.hoverCell >= 0 && !hist && L.admin && hexPx >= 2.5 && app.selection?.kind !== "district") {
    const k = districtIdx[app.hoverCell]; const g = k ? districtGeoByK.get(k) : undefined;
    const rg = g ? districtRegion(g.id) : null;
    if (rg) inWorld(() => { ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 1.6 / s; ctx.stroke(rg.edge); });
  }
  if (app.hoverCell >= 0 && hexPx >= 14) {
    const c = app.hoverCell % COLS, r = Math.floor(app.hoverCell / COLS);
    const [sx, sy] = tx(cellX(c, r), cellY(r));
    ctx.beginPath(); for (let k = 0; k < 6; k++) ctx.lineTo(sx + CORNER[k][0] * R * s, sy + CORNER[k][1] * R * s); ctx.closePath();
    ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 1.5; ctx.stroke();
  }
}

const pipCache = new Map<string, HTMLCanvasElement>();
function pipSprite(f: number, p: number, g: number, dpr: number) {
  const key = `${f}${p}${g}${dpr}`; let cv = pipCache.get(key); if (cv) return cv;
  const n = f + p + g, r = 3.6, gap = 1.6, w = n * (2 * r + gap) + 6, h = 2 * r + 6;
  cv = document.createElement("canvas"); cv.width = Math.ceil(w * dpr); cv.height = Math.ceil(h * dpr);
  const x = cv.getContext("2d")!; x.scale(dpr, dpr);
  x.fillStyle = "rgba(15,12,8,0.55)"; roundRect(x, 0, 0, w, h, h / 2); x.fill();
  let px = 3 + r;
  const dot = (col: string) => { x.beginPath(); x.arc(px, h / 2, r, 0, Math.PI * 2); x.fillStyle = col; x.fill(); x.strokeStyle = "rgba(0,0,0,0.5)"; x.lineWidth = 0.8; x.stroke(); px += 2 * r + gap; };
  for (let k = 0; k < f; k++) dot("#7cc456"); for (let k = 0; k < p; k++) dot("#d08a4a"); for (let k = 0; k < g; k++) dot("#f2c94c");
  pipCache.set(key, cv); return cv;
}

export function fmtYear(y: number) { return y < 0 ? `${-y} BCE` : y === 0 ? "1 CE" : `${y} CE`; }

function coins(ctx: C, x: number, y: number, n: number, r: number) {
  for (let k = 0; k < n; k++) {
    const cy = y - k * r * 0.45;
    ctx.beginPath(); ctx.ellipse(x, cy, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fillStyle = "#a87a1e"; ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, cy - r * 0.12, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fillStyle = k === n - 1 ? "#ffd75e" : "#e8b83a"; ctx.fill();
    ctx.strokeStyle = "rgba(90,60,10,0.8)"; ctx.lineWidth = 0.8; ctx.stroke();
  }
}

/** the selected place's name in a dark pill, centred above (x, y): always drawn, on top of everything else */
function selTag(ctx: C, text: string, x: number, y: number) {
  ctx.save(); ctx.font = `600 13px ${SERIF}`; const w = ctx.measureText(text).width + 16, h = 22, x0 = x - w / 2, y0 = y - h;
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 11); ctx.fillStyle = "rgba(20,26,42,0.92)"; ctx.fill();
  ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#ffe08a"; ctx.fillText(text, x, y0 + h / 2 + 0.5);
  ctx.restore();
}

function labelText(ctx: C, text: string, x: number, y: number, size: number, color: string, col: Collide, below: boolean, italic = false): boolean {
  ctx.font = `${italic ? "italic " : ""}600 ${size}px ${SERIF}`; const w = ctx.measureText(text).width;
  const y0 = below ? y : y - size; const box = { x0: x - w / 2 - 2, y0, x1: x + w / 2 + 2, y1: y0 + size + 3 };
  if (!col.try(box)) return false;
  ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(15,10,5,0.8)"; ctx.strokeText(text, x, y0); ctx.fillStyle = color; ctx.fillText(text, x, y0);
  ctx.textBaseline = "alphabetic"; return true;
}

function banner(ctx: C, c: City, x: number, y: number, col: Collide, selected: boolean, layout: boolean): boolean {
  const fs = c.tier === 1 ? 13.5 : c.tier === 2 ? 12.5 : 11.5;
  ctx.font = `bold ${fs}px ${SERIF}`; const name = c.name; const tw = ctx.measureText(name).width;
  const h = fs + 8, bw = h, isCap = !!c.capital, sw = isCap ? fs * 0.95 : 0;
  const w = bw + tw + sw + 14; const x0 = x - w / 2, y0 = y;
  if (layout) { const box = { x0: x0 - 2, y0: y0 - 2, x1: x0 + w + 2, y1: y0 + h + 2 }; if (col.test(box) || selected) { col.add(box); return true; } return false; }
  ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
  roundRect(ctx, x0, y0, w, h, h / 2); ctx.fillStyle = selected ? "rgba(70,40,15,0.95)" : "rgba(16,26,46,0.9)"; ctx.fill(); ctx.shadowColor = "transparent";
  ctx.strokeStyle = selected ? "#ffe08a" : "#b08d57"; ctx.lineWidth = 1.2; ctx.stroke();
  // population badge
  ctx.beginPath(); ctx.arc(x0 + h / 2, y0 + h / 2, h / 2 - 1.5, 0, Math.PI * 2);
  ctx.fillStyle = c.tier === 1 ? "#b8862e" : c.tier === 2 ? "#8a6a3a" : "#5a6a7a"; ctx.fill();
  ctx.font = `bold ${fs * 0.72}px ${SANS}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff8e8";
  ctx.fillText(fmtPop(c.population), x0 + h / 2, y0 + h / 2 + 0.5);
  let tx0 = x0 + bw + 5;
  if (isCap) { star(ctx, tx0 + sw / 2, y0 + h / 2, sw / 2, 5, 0.45); ctx.fillStyle = c.capital === "national" ? "#ffd75e" : "#d8dde6"; ctx.fill(); tx0 += sw + 3; }
  ctx.font = `bold ${fs}px ${SERIF}`; ctx.textAlign = "left"; ctx.fillStyle = "#f6ecd2"; ctx.fillText(name, tx0, y0 + h / 2 + 0.5);
  ctx.textBaseline = "alphabetic";
  hits.push({ x: x0 + w / 2, y: y0 + h / 2, r: 0, w: w / 2, h: h / 2, sel: { kind: "city", id: c.id }, pri: 5 });
  return true;
}

/** slop: extra px of tolerance around every target (fingers are wider than a mouse pointer) */
export function hitTest(x: number, y: number, slop = 0): Selection {
  let best: Hit | null = null, bd = 1e9;
  for (const h of hits) {
    let d: number;
    if (h.w !== undefined) { if (Math.abs(x - h.x) > h.w + slop || Math.abs(y - h.y) > (h.h ?? 8) + slop) continue; d = 0; }
    else { d = Math.hypot(x - h.x, y - h.y); if (d > Math.max(h.r + slop, slop ? 22 : 0)) continue; }
    const score = d - h.pri * 4; if (score < bd) { bd = score; best = h; }
  }
  return best?.sel ?? null;
}
