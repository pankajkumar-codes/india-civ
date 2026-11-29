// Terrain layer: per-lens cell colours, chunked offscreen rendering with zoom buckets + LRU cache, overview bitmap.
import { Terrain } from "../core/types";
import {
  N, COLS, ROWS, R, HW, RS, OX, OY, MAP_X0, MAP_Y0, MAP_W, MAP_H, terrain, elevation, stateIdx, districtIdx, rivers,
  cellAt, cellX, cellY, inGrid, neighbor, CORNER, hash2, isWater,
} from "../core/world";
import { TERRAIN_RGB, hypso, mix, rgb, type RGB } from "./palette";
import { lensById, politicalColor, NODATA } from "./lens";
import { owner } from "../core/territory";
import { cities } from "../core/data";
import { drawGlyph } from "./glyphs";

export interface LayerFlags { rivers: boolean; grid: boolean; territory: boolean; districts: boolean; }

// --- relief shading (precomputed once): light from the north-west ---
const relief = new Float32Array(N);
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const i = r * COLS + c; if (isWater(terrain[i])) continue;
  const [a, b] = neighbor(c, r, 4), [d, e] = neighbor(c, r, 1);
  const eNW = inGrid(a, b) ? elevation[b * COLS + a] : elevation[i], eSE = inGrid(d, e) ? elevation[e * COLS + d] : elevation[i];
  relief[i] = Math.max(-1, Math.min(1, (eSE - eNW) / 1800));
}
const FOG: RGB = [196, 192, 182];

const spriteCache = new Map<string, HTMLCanvasElement | null>();
const NO_GLYPH = new Set<number>([Terrain.OutsideLand]);
function glyphSprite(t: number, v: number, band: number, detail: number, sc: number): HTMLCanvasElement | null {
  const key = `${t}|${v}|${band}|${detail}|${sc}`;
  let sp = spriteCache.get(key);
  if (sp !== undefined) return sp;
  if (NO_GLYPH.has(t) || (!detail && (t === Terrain.Plains || t === Terrain.Grassland || t === Terrain.Beach))) { spriteCache.set(key, null); return null; }
  const half = R * 1.25, px = Math.ceil(half * 2 * sc);
  sp = document.createElement("canvas"); sp.width = sp.height = px;
  const g = sp.getContext("2d")!; g.setTransform(px / (half * 2), 0, 0, px / (half * 2), half * px / (half * 2), half * px / (half * 2));
  const elev = [2000, 3500, 5000][band];
  drawGlyph(g, t, 0, 0, R, 1 / sc, v * 7 + 1, v * 13 + 2, elev, detail);
  spriteCache.set(key, sp); return sp;
}

export class CellColors {
  rgb = new Uint8ClampedArray(N * 3);
  css: string[] = new Array(N);
  /** 1 = "no data" cell (district formed after the source survey): drawn with a hatch */
  hatch = new Uint8Array(N);
  terrainLike: boolean;
  constructor(public lens: string, public range: null | [number, number] = null) {
    const L = lensById(lens);
    const filt = range && L.cellT ? L.cellT : null;
    this.terrainLike = !!L.terrainLike;
    const base = L.base ?? (L.terrainLike ? "terrain" : undefined);
    const stateCol: (RGB | null)[] = [];
    for (let i = 0; i < N; i++) {
      const t = terrain[i], e = elevation[i], h = hash2(i, 7) - 0.5;
      let c: RGB;
      if (t === Terrain.Ocean) c = mix(TERRAIN_RGB[Terrain.Ocean], [14, 40, 72], Math.min(1, Math.max(0, -e / 4000)) * 0.8);
      else if (isWater(t)) c = TERRAIN_RGB[t];
      else if (t === Terrain.OutsideLand || !stateIdx[i]) {
        c = base === "elevation" ? mix(hypso(e), FOG, 0.55) : mix(TERRAIN_RGB[Terrain.OutsideLand], FOG, 0.3);
        c = mix(c, relief[i] > 0 ? [255, 255, 255] : [0, 0, 0], Math.abs(relief[i]) * 0.18);
      } else {
        const tc = TERRAIN_RGB[t] ?? TERRAIN_RGB[Terrain.Plains];
        const cc = L.cellColor ? L.cellColor(i) : undefined;
        if (cc) c = mix(cc, tc, 0.14);
        else if (cc === null) { c = mix(NODATA, tc, 0.25); this.hatch[i] = 1; }
        else if (base === "terrain") c = tc;
        else if (base === "elevation") c = hypso(e);
        else if (base === "muted") c = mix(tc, [205, 198, 182], 0.55);
        else {
          const k = stateIdx[i]; if (stateCol[k] === undefined) stateCol[k] = L.stateColor ? L.stateColor(k) : null;
          const sc = stateCol[k];
          c = sc ? mix(sc, tc, 0.18) : tc;
        }
        if (filt) { const tv = filt(i); if (tv === undefined || tv < range![0] - 1e-6 || tv > range![1] + 1e-6) { const g = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) * 0.55 + 205 * 0.45; c = mix(c, [g, g * 0.98, g * 0.93], 0.85); } }
        const rf = relief[i] * (base === "terrain" || base === "elevation" ? 0.3 : 0.15);
        c = mix(c, rf > 0 ? [255, 250, 230] : [20, 15, 10], Math.abs(rf));
        c = mix(c, h > 0 ? [255, 255, 255] : [0, 0, 0], Math.abs(h) * 0.07);
      }
      this.rgb[i * 3] = c[0]; this.rgb[i * 3 + 1] = c[1]; this.rgb[i * 3 + 2] = c[2];
      this.css[i] = rgb(c);
    }
  }
}

const riverBoxes = rivers.map((rv) => {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of rv.points) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1, y1];
});
function riverPath(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 2) { ctx.lineTo(pts[1][0], pts[1][1]); return; }
  for (let k = 1; k < pts.length - 1; k++) {
    const mx = (pts[k][0] + pts[k + 1][0]) / 2, my = (pts[k][1] + pts[k + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[k][0], pts[k][1], mx, my);
  }
  const l = pts[pts.length - 1]; ctx.lineTo(l[0], l[1]);
}

/** Render world rect [x0,y0]-[x0+w/sc, y0+h/sc] into ctx (canvas px) at scale sc px/km. */
export function renderRegion(ctx: CanvasRenderingContext2D, colors: CellColors, flags: LayerFlags, x0: number, y0: number, w: number, h: number, sc: number) {
  const hexPx = HW * sc;
  const x1 = x0 + w / sc, y1 = y0 + h / sc;
  if (hexPx < 7) {
    // ---- pixel mode ----
    const img = ctx.createImageData(w, h), d = img.data, cr = colors.rgb;
    const bevel = hexPx >= 3.5;
    const ox = TERRAIN_RGB[Terrain.Ocean];
    for (let py = 0; py < h; py++) {
      const wy = y0 + (py + 0.5) / sc;
      for (let px = 0; px < w; px++) {
        const wx = x0 + (px + 0.5) / sc;
        const [c, r] = cellAt(wx, wy); const o = (py * w + px) * 4;
        if (!inGrid(c, r)) { d[o] = ox[0] * 0.8; d[o + 1] = ox[1] * 0.8; d[o + 2] = ox[2] * 0.8; d[o + 3] = 255; continue; }
        const i = r * COLS + c; let f = 1;
        if (bevel && !isWater(terrain[i])) {
          const dx = (wx - cellX(c, r)) / (HW / 2), dy = (wy - cellY(r)) / (HW / 2);
          const hn = Math.max(Math.abs(dx), Math.abs(dx * 0.5 + dy * 0.866), Math.abs(dx * 0.5 - dy * 0.866));
          f = 1 - (dx + dy) * 0.04; if (hn > 0.86) f *= 0.9;
        }
        if (colors.hatch[i] && ((px + py) & 6) === 0) f *= 0.8;
        d[o] = cr[i * 3] * f; d[o + 1] = cr[i * 3 + 1] * f; d[o + 2] = cr[i * 3 + 2] * f; d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  ctx.save();
  ctx.setTransform(sc, 0, 0, sc, -x0 * sc, -y0 * sc);
  const lw = 1 / sc;
  const r0 = Math.max(0, Math.floor((y0 - OY) / RS) - 2), r1 = Math.min(ROWS - 1, Math.ceil((y1 - OY) / RS) + 2);
  const c0 = Math.max(0, Math.floor((x0 - OX) / HW) - 2), c1 = Math.min(COLS - 1, Math.ceil((x1 - OX) / HW) + 2);
  const hexPath = (p: Path2D | CanvasRenderingContext2D, cx: number, cy: number, rr: number) => {
    p.moveTo(cx + CORNER[0][0] * rr, cy + CORNER[0][1] * rr);
    for (let k = 1; k < 6; k++) p.lineTo(cx + CORNER[k][0] * rr, cy + CORNER[k][1] * rr);
    p.closePath();
  };
  if (hexPx >= 7) {
    ctx.fillStyle = rgb(TERRAIN_RGB[Terrain.Ocean]); ctx.fillRect(x0, y0, w / sc, h / sc);
    const rr = R + 0.6 * lw;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * COLS + c; const cx = cellX(c, r), cy = cellY(r);
      ctx.beginPath(); hexPath(ctx, cx, cy, rr); ctx.fillStyle = colors.css[i]; ctx.fill();
    }
    // bevel: light on NW edges, dark on SE edges (land only)
    const light = new Path2D(), dark = new Path2D(), ins = R - 1.2 * lw;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * COLS + c; if (isWater(terrain[i])) continue;
      const cx = cellX(c, r), cy = cellY(r);
      light.moveTo(cx + CORNER[3][0] * ins, cy + CORNER[3][1] * ins); light.lineTo(cx + CORNER[4][0] * ins, cy + CORNER[4][1] * ins); light.lineTo(cx + CORNER[5][0] * ins, cy + CORNER[5][1] * ins);
      dark.moveTo(cx + CORNER[0][0] * ins, cy + CORNER[0][1] * ins); dark.lineTo(cx + CORNER[1][0] * ins, cy + CORNER[1][1] * ins); dark.lineTo(cx + CORNER[2][0] * ins, cy + CORNER[2][1] * ins);
    }
    const bw = Math.min(2.2, Math.max(1, hexPx / 25)) * lw;
    ctx.lineWidth = bw; ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(255,250,225,0.16)"; ctx.stroke(light);
    ctx.strokeStyle = "rgba(25,18,8,0.16)"; ctx.stroke(dark);
    // "no data" hatch (e.g. district formed after the survey)
    const hp = new Path2D(); let anyH = false;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * COLS + c; if (!colors.hatch[i]) continue; anyH = true;
      const cx = cellX(c, r), cy = cellY(r), q = R * 0.62;
      for (const o of [-0.5, 0, 0.5]) { hp.moveTo(cx - q + o * R, cy + q * 0.9 + o * R * 0.2); hp.lineTo(cx + q * 0.4 + o * R, cy - q * 0.9 + o * R * 0.2); }
    }
    if (anyH) { ctx.strokeStyle = "rgba(60,50,40,0.35)"; ctx.lineWidth = Math.max(lw, R * 0.06); ctx.stroke(hp); }
    // glyphs (from cached sprites: terrain x variant x elevation band, rendered at this bucket's scale)
    if (hexPx >= 11) {
      const detail = hexPx >= 26 ? 1 : 0;
      const half = R * 1.25;
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const i = r * COLS + c; let t = terrain[i]; const e = elevation[i];
        let alpha = 1;
        if (t === Terrain.OutsideLand) { if (!(detail && e > 3500 && hash2(c, r) < 0.6)) continue; t = Terrain.Mountains; alpha = 0.45; }
        else if (!colors.terrainLike && t !== Terrain.Mountains && t !== Terrain.Snow && !isWater(t)) continue;
        const band = t === Terrain.Mountains ? (e > 4200 ? 2 : e > 3000 ? 1 : 0) : 0;
        const sp = glyphSprite(t, (hash2(c, r) * 4) | 0, band, alpha < 1 ? 0 : detail, sc);
        if (!sp) continue;
        if (alpha < 1) ctx.globalAlpha = alpha;
        ctx.drawImage(sp, cellX(c, r) - half, cellY(r) - half, half * 2, half * 2);
        if (alpha < 1) ctx.globalAlpha = 1;
      }
    }
  }
  // grid
  if (flags.grid && hexPx >= 9) {
    const g = new Path2D();
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (!isWater(terrain[r * COLS + c])) hexPath(g, cellX(c, r), cellY(r), R);
    ctx.strokeStyle = "rgba(20,15,5,0.22)"; ctx.lineWidth = lw; ctx.stroke(g);
  }
  // edges: coast, state borders, international border
  const coast = new Path2D(), sb = new Path2D(), ib = new Path2D(), dbp = new Path2D();
  const wantDist = flags.districts && hexPx >= 3;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const i = r * COLS + c, t = terrain[i], s = stateIdx[i], wa = isWater(t);
    const cx = cellX(c, r), cy = cellY(r);
    for (let k = 0; k < 6; k++) {
      const [nc, nr] = neighbor(c, r, k); if (!inGrid(nc, nr)) continue;
      const j = nr * COLS + nc, tn = terrain[j], sn = stateIdx[j], wn = isWater(tn);
      const ax = cx + CORNER[k][0] * R, ay = cy + CORNER[k][1] * R, bx = cx + CORNER[(k + 1) % 6][0] * R, by = cy + CORNER[(k + 1) % 6][1] * R;
      if (!wa && wn) { coast.moveTo(ax, ay); coast.lineTo(bx, by); }
      if (k < 3 && s && sn && s !== sn) { sb.moveTo(ax, ay); sb.lineTo(bx, by); }
      else if (wantDist && k < 3 && s && s === sn && districtIdx[i] !== districtIdx[j] && !wa && !wn) { dbp.moveTo(ax, ay); dbp.lineTo(bx, by); }
      if (s && !sn && !wn) { ib.moveTo(ax, ay); ib.lineTo(bx, by); }
    }
  }
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(225,240,245,0.35)"; ctx.lineWidth = Math.max(1.5 * lw, R * 0.25); ctx.stroke(coast);
  ctx.strokeStyle = "rgba(20,35,45,0.55)"; ctx.lineWidth = Math.max(0.7 * lw, R * 0.05); ctx.stroke(coast);
  // rivers
  if (flags.rivers) {
    for (let k = 0; k < rivers.length; k++) {
      const b = riverBoxes[k], rv = rivers[k]; if (b[2] < x0 - 5 || b[0] > x1 + 5 || b[3] < y0 - 5 || b[1] > y1 + 5) continue;
      const wkm = [0, 0.9, 1.5, 2.3][rv.size] ?? 1, minPx = [0, 0.7, 1.0, 1.4][rv.size] ?? 0.8;
      const maxPx = ([0, 3, 4.5, 6.5][rv.size] ?? 3) * Math.max(1, Math.min(2.2, hexPx / 45));
      const wv = Math.min(maxPx * lw, Math.max(minPx * lw, wkm));
      riverPath(ctx, rv.points);
      ctx.strokeStyle = "rgba(25,60,90,0.6)"; ctx.lineWidth = wv + Math.max(lw, Math.min(wkm * 0.5, 2.5 * lw)); ctx.stroke();
      ctx.strokeStyle = "#4a9fd0"; ctx.lineWidth = wv; ctx.stroke();
      if (hexPx > 20) { ctx.strokeStyle = "rgba(200,235,255,0.5)"; ctx.lineWidth = wv * 0.3; ctx.stroke(); }
    }
  }
  const pol = !colors.terrainLike;
  // district borders: thin, beneath state borders
  if (wantDist) {
    const a = Math.min(1, (hexPx - 3) / 6);
    ctx.lineCap = "round";
    const w = Math.max(0.8 * lw, Math.min(2 * lw, R * 0.07));
    if (pol) { ctx.strokeStyle = `rgba(30,20,10,${0.3 * a})`; ctx.lineWidth = w * 2.2; ctx.stroke(dbp); }
    ctx.strokeStyle = pol ? `rgba(255,250,235,${0.7 * a})` : `rgba(45,30,15,${0.6 * a})`; ctx.lineWidth = w; ctx.stroke(dbp);
  }
  if (hexPx >= 2.5) {
    const L = R; // edge length
    if (pol) { ctx.setLineDash([]); ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = Math.max(0.8 * lw, Math.min(3 * lw, R * 0.1)); ctx.stroke(sb); ctx.strokeStyle = "rgba(30,20,10,0.45)"; ctx.lineWidth *= 0.4; ctx.stroke(sb); }
    else {
      ctx.strokeStyle = "rgba(40,25,15,0.35)"; ctx.lineWidth = Math.max(1.6 * lw, Math.min(4 * lw, R * 0.14)); ctx.stroke(sb);
      if (hexPx >= 12) ctx.setLineDash([L * 0.3, L * 0.2]);
      ctx.strokeStyle = "rgba(250,240,215,0.85)"; ctx.lineWidth = Math.max(0.8 * lw, Math.min(2 * lw, R * 0.06)); ctx.stroke(sb);
      ctx.setLineDash([]);
    }
  }
  // city territories: glowing inner border in the owning state's colour
  if (flags.territory && hexPx >= 9 && !pol) {
    const paths = new Map<number, Path2D>(); const fills = new Map<number, Path2D>();
    const ins = 0.86;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * COLS + c, o = owner[i]; if (!o) continue;
      const k = stateIdx[i]; const cx = cellX(c, r), cy = cellY(r);
      let f = fills.get(k); if (!f) { f = new Path2D(); fills.set(k, f); }
      f.moveTo(cx + CORNER[0][0] * R, cy + CORNER[0][1] * R); for (let e = 1; e < 6; e++) f.lineTo(cx + CORNER[e][0] * R, cy + CORNER[e][1] * R); f.closePath();
      for (let e = 0; e < 6; e++) {
        const [nc, nr] = neighbor(c, r, e); const on = inGrid(nc, nr) ? owner[nr * COLS + nc] : 0; if (on === o) continue;
        let p = paths.get(k); if (!p) { p = new Path2D(); paths.set(k, p); }
        p.moveTo(cx + CORNER[e][0] * R * ins, cy + CORNER[e][1] * R * ins); p.lineTo(cx + CORNER[(e + 1) % 6][0] * R * ins, cy + CORNER[(e + 1) % 6][1] * R * ins);
      }
    }
    for (const [k, f] of fills) { ctx.fillStyle = rgb(politicalColor(k), 0.1); ctx.fill(f); }
    for (const [k, p] of paths) {
      const col = politicalColor(k);
      ctx.strokeStyle = rgb(col, 0.35); ctx.lineWidth = Math.max(3 * lw, R * 0.24); ctx.stroke(p);
      ctx.strokeStyle = rgb(mix(col, [255, 255, 255], 0.35), 0.95); ctx.lineWidth = Math.max(1.2 * lw, R * 0.07); ctx.stroke(p);
    }
  }
  void cities;
  const iw = Math.max(2.2 * lw, Math.min(7 * lw, R * 0.32));
  ctx.strokeStyle = "rgba(40,15,10,0.6)"; ctx.lineWidth = iw; ctx.stroke(ib);
  ctx.strokeStyle = "#e0a63e"; ctx.lineWidth = iw * 0.45; ctx.stroke(ib);
  if (hexPx >= 14) { ctx.setLineDash([R * 0.18, R * 0.32]); ctx.strokeStyle = "#7a1f1a"; ctx.lineWidth = iw * 0.25; ctx.stroke(ib); ctx.setLineDash([]); }
  ctx.restore();
}

// ---------------- chunk manager ----------------
const CHUNK_PX = 256, B_MIN = 0, B_MAX = 11;
const bucketScale = (b: number) => Math.pow(2, b - 3);
interface Chunk { canvas: HTMLCanvasElement; used: number }

export class TerrainLayer {
  colors: CellColors;
  flags: LayerFlags = { rivers: true, grid: false, territory: true, districts: true };
  cache = new Map<string, Chunk>();
  overview!: HTMLCanvasElement; ovScale = 1;
  pending = false;
  frame = 0;
  maxChunks = 420;
  avgBuild = new Map<number, number>();
  stats = { total: 1, missing: 1 };
  version = 0;
  constructor(lens: string) { this.colors = new CellColors(lens); this.buildOverview(); }
  setLens(lens: string, range: null | [number, number] = null) {
    const same = (a: null | [number, number], b: null | [number, number]) => a === b || (!!a && !!b && a[0] === b[0] && a[1] === b[1]);
    if (lens === this.colors.lens && same(range, this.colors.range)) return; this.colors = new CellColors(lens, range); this.reset();
  }
  /** recompute colours for the same lens (its data changed, e.g. the election year) */
  refresh() { this.colors = new CellColors(this.colors.lens, this.colors.range); this.reset(); }
  setFlags(f: Partial<LayerFlags>) { Object.assign(this.flags, f); this.reset(); }
  reset() { this.cache.clear(); this.buildOverview(); this.version++; }
  buildOverview() {
    const sc = 1024 / Math.max(MAP_W, MAP_H); this.ovScale = sc;
    const cv = document.createElement("canvas"); cv.width = Math.ceil(MAP_W * sc); cv.height = Math.ceil(MAP_H * sc);
    renderRegion(cv.getContext("2d")!, this.colors, this.flags, MAP_X0, MAP_Y0, cv.width, cv.height, sc);
    this.overview = cv;
  }
  private build(b: number, i: number, j: number): HTMLCanvasElement {
    const sb = bucketScale(b), cw = CHUNK_PX / sb;
    const cv = document.createElement("canvas"); cv.width = CHUNK_PX; cv.height = CHUNK_PX;
    renderRegion(cv.getContext("2d", { alpha: false })!, this.colors, this.flags, MAP_X0 + i * cw, MAP_Y0 + j * cw, CHUNK_PX, CHUNK_PX, sb);
    return cv;
  }
  /** Draw terrain into ctx (device px). cam: centre (km), s = device px per km, W/H device px. Returns true if more work pending. */
  draw(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, W: number, H: number, budgetMs = 9): boolean {
    this.frame++;
    const b = Math.max(B_MIN, Math.min(B_MAX, Math.ceil(Math.log2(s) + 3 - 1e-6)));
    const sb = bucketScale(b), cw = CHUNK_PX / sb, k = s / sb;
    const vx0 = cx - W / 2 / s, vy0 = cy - H / 2 / s, vx1 = cx + W / 2 / s, vy1 = cy + H / 2 / s;
    // background + overview fallback
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(this.overview, (MAP_X0 - vx0) * s, (MAP_Y0 - vy0) * s, this.overview.width / this.ovScale * s, this.overview.height / this.ovScale * s);
    const i0 = Math.max(0, Math.floor((vx0 - MAP_X0) / cw)), i1 = Math.min(Math.ceil(MAP_W / cw) - 1, Math.floor((vx1 - MAP_X0) / cw));
    const j0 = Math.max(0, Math.floor((vy0 - MAP_Y0) / cw)), j1 = Math.min(Math.ceil(MAP_H / cw) - 1, Math.floor((vy1 - MAP_Y0) / cw));
    const missing: [number, number, number, number][] = [];
    const t0 = performance.now();
    const dsz = CHUNK_PX * k;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const key = `${b}:${i}:${j}`; let ch = this.cache.get(key);
      const dx = Math.round((MAP_X0 + i * cw - vx0) * s), dy = Math.round((MAP_Y0 + j * cw - vy0) * s);
      const dw = Math.round((MAP_X0 + (i + 1) * cw - vx0) * s) - dx, dh = Math.round((MAP_Y0 + (j + 1) * cw - vy0) * s) - dy;
      void dsz;
      if (!ch) {
        // parent fallback
        let fb = 0;
        for (let pb = b - 1, f = 2; pb >= Math.max(B_MIN, b - 3); pb--, f *= 2) {
          const p = this.cache.get(`${pb}:${Math.floor(i / f)}:${Math.floor(j / f)}`);
          if (p) { const sz = CHUNK_PX / f; ctx.drawImage(p.canvas, (i % f) * sz, (j % f) * sz, sz, sz, dx, dy, dw, dh); p.used = this.frame; fb = 1; break; }
        }
        const ccx = MAP_X0 + (i + 0.5) * cw, ccy = MAP_Y0 + (j + 0.5) * cw;
        missing.push([(ccx - cx) ** 2 + (ccy - cy) ** 2 - (fb ? 0 : 1e12), i, j, fb]);
        continue;
      }
      ch.used = this.frame;
      ctx.drawImage(ch.canvas, dx, dy, dw, dh);
    }
    missing.sort((a, b2) => a[0] - b2[0]);
    let built = 0;
    for (const [, i, j, fb] of missing) {
      const el = performance.now() - t0, avg = this.avgBuild.get(b) ?? 8;
      if (built > 0 && el > budgetMs) break;
      if (fb && el + avg > budgetMs) break; // a lower-res fallback is showing: don't blow the frame budget
      const tb = performance.now();
      const cv = this.build(b, i, j); built++;
      this.avgBuild.set(b, (avg * 3 + performance.now() - tb) / 4);
      this.cache.set(`${b}:${i}:${j}`, { canvas: cv, used: this.frame });
      const dx = Math.round((MAP_X0 + i * cw - vx0) * s), dy = Math.round((MAP_Y0 + j * cw - vy0) * s);
      const dw = Math.round((MAP_X0 + (i + 1) * cw - vx0) * s) - dx, dh = Math.round((MAP_Y0 + (j + 1) * cw - vy0) * s) - dy;
      ctx.drawImage(cv, dx, dy, dw, dh);
    }
    this.evict();
    this.stats = { total: (i1 - i0 + 1) * (j1 - j0 + 1), missing: missing.length - built };
    return built < missing.length;
  }
  private evict() {
    if (this.cache.size <= this.maxChunks) return;
    const arr = [...this.cache.entries()].sort((a, b) => a[1].used - b[1].used);
    for (let k = 0; k < arr.length - this.maxChunks; k++) { arr[k][1].canvas.width = 0; this.cache.delete(arr[k][0]); }
  }
}
