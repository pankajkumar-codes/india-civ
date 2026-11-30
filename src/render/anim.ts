// Animated overlay: trains on rail, planes on air routes, ships on sea lanes, water shimmer, cloud shadows.
import { app } from "../state";
import { infra } from "../core/data";
import { projectLonLat } from "../core/geo";
import { N, COLS, ROWS, terrain, cellAt, cellX, cellY, inGrid, neighbor, hash2, HW, MAP_X0, MAP_Y0, MAP_W, MAP_H, isWater, hexRing } from "../core/world";
import { Terrain } from "../core/types";
import { routeGeo, type RouteGeo } from "./scene";
import { isSmall } from "../ui/device";

type C = CanvasRenderingContext2D;
type Pt = [number, number];
interface Lane { path: Pt[]; cum: number[]; len: number }

function lane(path: Pt[]): Lane { const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); return { path, cum, len: cum[cum.length - 1] }; }
function at(l: { path: Pt[]; cum: number[]; len: number }, d: number): [number, number, number] {
  d = Math.max(0, Math.min(l.len, d));
  let lo = 0, hi = l.cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (l.cum[m] < d) lo = m; else hi = m; }
  const a = l.path[lo], b = l.path[hi], seg = l.cum[hi] - l.cum[lo] || 1, t = (d - l.cum[lo]) / seg;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])];
}

// ---- sea lanes between ports (BFS over water cells), built lazily ----
let lanes: Lane[] | null = null;
function nearestWater(c: number, r: number): number {
  for (let rad = 0; rad <= 4; rad++) for (const [cc, rr] of hexRing(c, r, rad)) if (inGrid(cc, rr) && (terrain[rr * COLS + cc] === Terrain.Coast || terrain[rr * COLS + cc] === Terrain.Ocean)) return rr * COLS + cc;
  return -1;
}
function bfs(a: number, b: number): number[] | null {
  const prev = new Int32Array(N).fill(-1); prev[a] = a; const q = new Int32Array(N); let h = 0, t = 0; q[t++] = a;
  while (h < t) {
    const i = q[h++]; if (i === b) break; const c = i % COLS, r = (i / COLS) | 0;
    for (let k = 0; k < 6; k++) { const [nc, nr] = neighbor(c, r, k); if (!inGrid(nc, nr)) continue; const j = nr * COLS + nc; if (prev[j] >= 0) continue; const tt = terrain[j]; if (tt !== Terrain.Ocean && tt !== Terrain.Coast) continue; prev[j] = i; q[t++] = j; }
  }
  if (prev[b] < 0) return null;
  const out: number[] = []; for (let i = b; i !== a; i = prev[i]) out.push(i); out.push(a); return out.reverse();
}
function smooth(pts: Pt[]): Pt[] {
  let p = pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1);
  for (let it = 0; it < 2; it++) { const o: Pt[] = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [ax, ay] = p[i], [bx, by] = p[i + 1]; o.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]); } o.push(p[p.length - 1]); p = o; }
  return p;
}
/** the sea lanes as drawn paths (empty until buildLanes has run) */
export function seaLanes(): readonly Lane[] { return lanes ?? []; }
export function buildLanes() {
  if (lanes) return;
  lanes = [];
  const ports = infra.filter((f) => f.kind === "port").map((f) => { const [x, y] = projectLonLat(f.lon, f.lat); return { f, x, y }; });
  const kept: typeof ports = []; for (const p of ports) if (!kept.some((k) => Math.hypot(k.x - p.x, k.y - p.y) < 90)) kept.push(p);
  const west = kept.filter((p) => p.f.lon < 77.6 && p.f.lat < 25).sort((a, b) => b.f.lat - a.f.lat);
  const east = kept.filter((p) => p.f.lon >= 77.6 && p.f.lon < 91.5).sort((a, b) => a.f.lat - b.f.lat);
  const islands = kept.filter((p) => p.f.lon >= 91.5);
  const chain = [...west, ...east];
  const pairs: [typeof ports[0], typeof ports[0]][] = [];
  for (let i = 0; i < chain.length - 1; i++) pairs.push([chain[i], chain[i + 1]]);
  for (const isl of islands) { const ch = east.find((p) => p.f.lat < 14) ?? east[0]; if (ch) pairs.push([ch, isl]); const kol = east[east.length - 1]; if (kol && kol !== ch) pairs.push([isl, kol]); }
  for (const [a, b] of pairs) {
    const [ac, ar] = cellAt(a.x, a.y), [bc, br] = cellAt(b.x, b.y);
    if (!inGrid(ac, ar) || !inGrid(bc, br)) continue;
    const wa = nearestWater(ac, ar), wb = nearestWater(bc, br); if (wa < 0 || wb < 0) continue;
    const cells = bfs(wa, wb); if (!cells || cells.length < 4) continue;
    lanes.push(lane(smooth([[a.x, a.y], ...cells.map((i) => [cellX(i % COLS, (i / COLS) | 0), cellY((i / COLS) | 0)] as Pt), [b.x, b.y]])));
  }
}

// ---- shimmer points (open water) and cloud sprites ----
const sparkles: Pt[] = [];
for (let i = 0; i < N && sparkles.length < 1400; i += 7) if (terrain[i] === Terrain.Ocean && hash2(i, 3) < 0.3) sparkles.push([cellX(i % COLS, (i / COLS) | 0) + (hash2(i, 5) - 0.5) * HW, cellY((i / COLS) | 0) + (hash2(i, 9) - 0.5) * HW]);
let cloudSprite: HTMLCanvasElement | null = null;
function getCloud() {
  if (cloudSprite) return cloudSprite;
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 160; const g = cv.getContext("2d")!;
  for (let k = 0; k < 9; k++) {
    const x = 50 + hash2(k, 1) * 156, y = 50 + hash2(k, 2) * 60, r = 30 + hash2(k, 3) * 40;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(255,253,246,0.55)"); gr.addColorStop(0.6, "rgba(255,253,246,0.22)"); gr.addColorStop(1, "rgba(255,253,246,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return (cloudSprite = cv);
}
void ROWS; void isWater;

export function animActive() {
  if (document.hidden || app.mode !== "map") return false;
  // Units move whenever their layer is on: under reduced motion that layer starts off, so ticking it is an explicit opt-in.
  // Water shimmer and drifting clouds are ambient and stay still under reduced motion.
  return app.layers.units || (!app.reducedMotion && app.layers.weather && HW * app.s < 10);
}

// A train drawn car by car along its track, seen from above: an Indian Railways electric locomotive
// (red and white, dark cab windscreen, roof pantograph) hauling blue coaches with window rows.
// pos(d) returns the screen point and heading at d px behind the head of the train, so the cars follow curves.
const LOCO = { body: "#c8402a", band: "#f3ede0", glass: "#1d2a3a", roof: "#8a2a1c" };
const COACH = { body: "#2f5d9e", roof: "#9fb7d6", window: "#13243c", edge: "rgba(255,248,230,0.9)" };
function car(ctx: C, len: number, w: number, loco: boolean, detail: boolean) {
  const r = w * 0.28, x0 = -len / 2;
  ctx.fillStyle = loco ? LOCO.body : COACH.body; ctx.strokeStyle = COACH.edge; ctx.lineWidth = 1;
  ctx.beginPath();
  if (loco) { // rounded nose at the front (+x), squarer back
    ctx.moveTo(x0, -w / 2); ctx.lineTo(len / 2 - w * 0.45, -w / 2);
    ctx.quadraticCurveTo(len / 2, -w / 2, len / 2, 0); ctx.quadraticCurveTo(len / 2, w / 2, len / 2 - w * 0.45, w / 2);
    ctx.lineTo(x0, w / 2); ctx.closePath();
  } else if (ctx.roundRect) ctx.roundRect(x0, -w / 2, len, w, r); else ctx.rect(x0, -w / 2, len, w);
  ctx.fill(); ctx.stroke();
  if (loco) {
    ctx.fillStyle = LOCO.band; ctx.fillRect(x0 + len * 0.08, -w * 0.12, len * 0.62, w * 0.24); // white livery band
    ctx.fillStyle = LOCO.glass; ctx.fillRect(len / 2 - w * 0.62, -w * 0.36, w * 0.2, w * 0.72); // cab windscreen
    if (detail) { // pantograph on the roof
      ctx.strokeStyle = LOCO.roof; ctx.lineWidth = Math.max(1, w * 0.1);
      ctx.beginPath(); ctx.moveTo(-len * 0.05, -w * 0.3); ctx.lineTo(len * 0.12, 0); ctx.lineTo(-len * 0.05, w * 0.3); ctx.stroke();
    }
  } else {
    ctx.fillStyle = COACH.roof; ctx.fillRect(x0 + len * 0.06, -w * 0.14, len * 0.88, w * 0.28); // roof
    if (detail) { // window rows along both sides
      ctx.fillStyle = COACH.window; const n = 5, ww = len * 0.1;
      for (let i = 0; i < n; i++) { const x = x0 + len * (0.12 + (i * 0.76) / (n - 1)) - ww / 2; ctx.fillRect(x, -w * 0.42, ww, w * 0.16); ctx.fillRect(x, w * 0.26, ww, w * 0.16); }
    }
  }
}
const COACHES = 3, LOCO_L = 0.8, COACH_L = 0.72, GAP = 0.08; // car lengths as fractions of the train size
/** length of a whole train on screen (loco nose to last coach tail), in px */
const trainPx = (sz: number) => sz * (LOCO_L + COACHES * (COACH_L + GAP));
function train(ctx: C, pos: (d: number) => [number, number, number], sz: number) {
  const w = sz * 0.42, lLoco = sz * LOCO_L, lCoach = sz * COACH_L, gap = sz * GAP, detail = sz >= 12;
  // [pose, length, loco?] per car, each pose looked up once and shared by the shadow and body passes
  const cars: [[number, number, number], number, boolean][] = [[pos(lLoco / 2), lLoco, true]];
  let d = lLoco + gap;
  for (let k = 0; k < COACHES; k++) { cars.push([pos(d + lCoach / 2), lCoach, false]); d += lCoach + gap; }
  ctx.save();
  // soft shadow first so the whole train reads against any terrain
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  for (const [[x, y, a], l] of cars) { ctx.save(); ctx.translate(x + 1.5, y + 2); ctx.rotate(a); ctx.fillRect(-l / 2, -w / 2, l, w); ctx.restore(); }
  for (let i = cars.length - 1; i >= 0; i--) { const [[x, y, a], l, loco] = cars[i]; ctx.save(); ctx.translate(x, y); ctx.rotate(a); car(ctx, l, w, loco, detail); ctx.restore(); }
  ctx.restore();
}
function plane(ctx: C, x: number, y: number, a: number, sz: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); ctx.scale(sz / 2, sz / 2);
  ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(0.5, 0.9, 0.5, 0.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f4f1ea"; ctx.strokeStyle = "#2a3a50"; ctx.lineWidth = 0.08;
  ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(0.12, -0.2); ctx.lineTo(0.95, 0.15); ctx.lineTo(0.95, 0.3); ctx.lineTo(0.1, 0.15); ctx.lineTo(0.08, 0.65); ctx.lineTo(0.35, 0.85); ctx.lineTo(0.35, 0.95);
  ctx.lineTo(-0.35, 0.95); ctx.lineTo(-0.35, 0.85); ctx.lineTo(-0.08, 0.65); ctx.lineTo(-0.1, 0.15); ctx.lineTo(-0.95, 0.3); ctx.lineTo(-0.95, 0.15); ctx.lineTo(-0.12, -0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function ship(ctx: C, x: number, y: number, a: number, sz: number, t: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-sz * 0.6, -sz * 0.18); ctx.lineTo(-sz * 1.3, -sz * 0.35 - Math.sin(t / 300) * 1); ctx.moveTo(-sz * 0.6, sz * 0.18); ctx.lineTo(-sz * 1.3, sz * 0.35); ctx.stroke();
  ctx.fillStyle = "#5a3a22"; ctx.strokeStyle = "rgba(10,8,5,0.8)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(sz * 0.6, 0); ctx.lineTo(sz * 0.25, -sz * 0.25); ctx.lineTo(-sz * 0.55, -sz * 0.25); ctx.lineTo(-sz * 0.55, sz * 0.25); ctx.lineTo(sz * 0.25, sz * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#e9e2cf"; ctx.fillRect(-sz * 0.35, -sz * 0.14, sz * 0.4, sz * 0.28);
  ctx.fillStyle = "#c4553f"; ctx.fillRect(-sz * 0.12, -sz * 0.08, sz * 0.1, sz * 0.16);
  ctx.restore();
}

export function drawAnim(ctx: C, now: number) {
  const { s, W, H, cx, cy, layers: L } = app;
  const tx = (x: number, y: number): Pt => [(x - cx) * s + W / 2, (y - cy) * s + H / 2];
  const vis = (x: number, y: number, m = 40) => { const a = (x - cx) * s + W / 2, b = (y - cy) * s + H / 2; return a > -m && a < W + m && b > -m && b < H + m; };
  const t = now / 1000;
  const hexPx = HW * s;
  // weather (far zoom)
  if (L.weather && hexPx < 10 && !app.reducedMotion && app.mode === "map") {
    ctx.save();
    ctx.strokeStyle = "rgba(220,240,255,0.55)"; ctx.lineWidth = 1;
    ctx.beginPath();
    const small = isSmall(), step = small ? 2 : 1;
    for (let k = 0; k < sparkles.length; k += step) {
      const [x, y] = sparkles[k]; if (!vis(x, y, 4)) continue;
      const ph = Math.sin(t * 1.3 + k * 1.7); if (ph < 0.75) continue;
      const [sx, sy] = tx(x, y); const l = (ph - 0.75) * 16;
      ctx.moveTo(sx - l, sy); ctx.lineTo(sx + l, sy);
    }
    ctx.stroke();
    const cl = getCloud(); const fade = Math.min(1, (10 - hexPx) / 4);
    // light, high-altitude cloud wisps (not dark shadows): low opacity so the land stays readable
    ctx.globalAlpha = 0.16 * fade;
    for (let k = 0; k < (small ? 7 : 14); k++) {
      const wx = MAP_X0 + ((hash2(k, 11) * MAP_W + t * 14 * (0.7 + hash2(k, 12) * 0.6)) % (MAP_W + 600)) - 300;
      const wy = MAP_Y0 + hash2(k, 13) * MAP_H + Math.sin(t * 0.05 + k) * 30;
      const w = (380 + hash2(k, 14) * 420) * s; if (!vis(wx, wy, w)) continue;
      const [sx, sy] = tx(wx, wy); ctx.drawImage(cl, sx - w / 2, sy - w * 0.31, w, w * 0.62);
    }
    ctx.restore();
  }
  if (!L.units || app.mode !== "map") return;
  // trains
  if (L.rail) {
    const sz = Math.max(isSmall() ? 7 : 11, Math.min(26, hexPx * 0.4)), full = trainPx(sz);
    for (const r of routeGeo as RouteGeo[]) {
      if (r.kind !== "rail" || (!r.trunk && hexPx < 6)) continue;
      // a line shorter than the train (the Darjeeling toy train when zoomed out) gets a scaled-down train that fits
      // in 90% of it, so the head always has room to run; T = train length in map units
      const fit = Math.min(1, (0.9 * r.len * s) / full), szR = sz * fit, T = (full * fit) / s;
      const n = Math.max(1, Math.round(r.len / (isSmall() ? 1400 : 700))), cyc = r.len * 2;
      for (let k = 0; k < n; k++) {
        let d = (t * 45 + (k / n) * cyc + hash2(r.len | 0, k) * 300) % cyc; let back = false;
        if (d > r.len) { d = cyc - d; back = true; }
        // keep the whole train on the track: the head waits at T going forward and at len - T coming back, so the last
        // coach never bunches up at a terminus; away from the ends the head is just d, so zooming does not slide trains
        const head = back ? Math.min(d, r.len - T) : Math.max(d, T);
        const [x, y] = at(r, head); if (!vis(x, y, 40 + full)) continue;
        // cars trail behind the head along the track: behind = lower d when running forward, higher d when running back
        train(ctx, (px) => { const [mx, my, a] = at(r, back ? head + px / s : head - px / s); const [sx, sy] = tx(mx, my); return [sx, sy, back ? a + Math.PI : a]; }, szR);
      }
    }
  }
  if (L.air) {
    const sz = Math.max(10, Math.min(26, hexPx * 0.35));
    for (const r of routeGeo as RouteGeo[]) {
      if (r.kind !== "air" || r.t < 4) continue; const cyc = r.len * 2;
      let d = (t * 120 + hash2(r.len | 0, 1) * cyc) % cyc; let back = false; if (d > r.len) { d = cyc - d; back = true; }
      const [x, y, a] = at(r, d); if (!vis(x, y)) continue; const [sx, sy] = tx(x, y);
      plane(ctx, sx, sy, back ? a + Math.PI : a, sz);
    }
  }
  if (lanes && L.sea) {
    const sz = Math.max(isSmall() ? 7 : 10, Math.min(22, hexPx * 0.3));
    lanes.forEach((l, i) => {
      const cyc = l.len * 2; let d = (t * 30 + hash2(i, 4) * cyc) % cyc; let back = false; if (d > l.len) { d = cyc - d; back = true; }
      const [x, y, a] = at(l, d); if (!vis(x, y)) return; const [sx, sy] = tx(x, y);
      ship(ctx, sx, sy, back ? a + Math.PI : a, sz, now);
    });
  }
}
