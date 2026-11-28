// Decoded world grid + odd-r pointy-top hex math.
import { Terrain } from "./types";
import { worldFile, states as stateInfos } from "./data";
import { projectLonLat } from "./geo";

function b64(s: string): ArrayBuffer {
  const bin = atob(s); const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}
const wf = worldFile!;
export const meta = wf.meta;
export const R = meta.hexR, HW = Math.sqrt(3) * R, RS = 1.5 * R; // hex width, row spacing
export const COLS = meta.cols, ROWS = meta.rows, N = COLS * ROWS;
export const OX = meta.originX, OY = meta.originY;
export const terrain = new Uint8Array(b64(wf.terrain)).subarray(0, N);
export const elevation = new Int16Array(b64(wf.elevation).slice(0, N * 2));
export const stateIdx = new Uint8Array(b64(wf.state)).subarray(0, N);
export const riverCls = wf.river ? new Uint8Array(b64(wf.river)).subarray(0, N) : new Uint8Array(N);
export const worldStates = wf.states || [];
export const rivers = (wf.rivers || []).filter((r) => r.points && r.points.length > 1);
export const borders = wf.borders || [];
/** world state index (1-based) -> StateInfo id */
export const stateIdOf = (k: number) => (k > 0 ? worldStates[k - 1]?.id ?? "" : "");
export const stateNameOf = (k: number) => {
  const id = stateIdOf(k); return stateInfos.find((s) => s.id === id)?.name ?? worldStates[k - 1]?.name ?? "";
};
export const MAP_W = HW * (COLS + 0.5), MAP_H = RS * (ROWS - 1) + 2 * R;
export const MAP_X0 = OX - HW / 2, MAP_Y0 = OY - R; // world-space bounding box origin

export const cellX = (c: number, r: number) => OX + HW * (c + 0.5 * (r & 1));
export const cellY = (r: number) => OY + RS * r;
export const isWater = (t: number) => t === Terrain.Ocean || t === Terrain.Coast || t === Terrain.Lake;
export const isIndia = (i: number) => stateIdx[i] > 0;

/** world km -> cell index or -1 */
export function cellAt(x: number, y: number): [number, number] {
  const px = x - OX, py = y - OY;
  const q = ((Math.sqrt(3) / 3) * px - py / 3) / R, r = ((2 / 3) * py) / R;
  let rx = Math.round(q), rz = Math.round(r); const ry0 = -q - r; let ry = Math.round(ry0);
  const dx = Math.abs(rx - q), dz = Math.abs(rz - r), dy = Math.abs(ry - ry0);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dz > dy) rz = -rx - ry; else ry = -rx - rz;
  void ry;
  const row = rz, col = rx + (row - (row & 1)) / 2;
  return [col, row];
}
export const inGrid = (c: number, r: number) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
export const idx = (c: number, r: number) => r * COLS + c;
// neighbours in edge order: E, SE, SW, W, NW, NE (edge k spans corners k..k+1)
const NB_EVEN = [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]];
const NB_ODD = [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]];
export function neighbor(c: number, r: number, k: number): [number, number] {
  const d = (r & 1 ? NB_ODD : NB_EVEN)[k]; return [c + d[0], r + d[1]];
}
/** corner k of a pointy-top hex (k=0 at -30deg, clockwise in screen space) */
export const CORNER = Array.from({ length: 6 }, (_, k) => {
  const a = ((60 * k - 30) * Math.PI) / 180; return [Math.cos(a), Math.sin(a)] as [number, number];
});
export function hash2(a: number, b: number): number {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function cellOfLonLat(lon: number, lat: number): [number, number] {
  const [x, y] = projectLonLat(lon, lat); return cellAt(x, y);
}
/** state id at a lon/lat; points just offshore (ports, offshore fields, coastal sites) take the nearest state within ~12 hexes */
const stateLLCache = new Map<string, string>();
export function stateIdAtLL(lon: number, lat: number): string {
  const key = lon.toFixed(3) + "," + lat.toFixed(3); const hit = stateLLCache.get(key); if (hit !== undefined) return hit;
  const [c, r] = cellOfLonLat(lon, lat); let k = inGrid(c, r) ? stateIdx[idx(c, r)] : 0;
  const wet = inGrid(c, r) && isWater(terrain[idx(c, r)]); // only offshore points borrow a state (not sites in neighbouring countries)
  for (let rad = 1; !k && rad <= (wet ? 12 : 1); rad++) for (const [cc, rr] of hexRing(c, r, rad)) if (inGrid(cc, rr) && stateIdx[idx(cc, rr)]) { k = stateIdx[idx(cc, rr)]; break; }
  const id = k ? worldStates[k - 1]?.id ?? "" : ""; stateLLCache.set(key, id); return id;
}
export function hexRing(c: number, r: number, radius: number): [number, number][] {
  // walk ring using cube coords
  const out: [number, number][] = [];
  if (radius === 0) return [[c, r]];
  let cc = c, rr = r;
  for (let i = 0; i < radius; i++) [cc, rr] = neighbor(cc, rr, 4); // go NW radius times
  for (let k = 0; k < 6; k++) for (let i = 0; i < radius; i++) { out.push([cc, rr]); [cc, rr] = neighbor(cc, rr, k); }
  return out;
}

// --- derived per-state stats from grid ---
export interface StateGeo { k: number; id: string; name: string; cx: number; cy: number; cells: number; x0: number; y0: number; x1: number; y1: number }
export const stateGeo: StateGeo[] = [];
{
  const n1 = worldStates.length + 1;
  const sx = new Float64Array(n1), sy = new Float64Array(n1), sn = new Uint32Array(n1);
  const bx0 = new Float64Array(n1).fill(1e9), by0 = new Float64Array(n1).fill(1e9), bx1 = new Float64Array(n1).fill(-1e9), by1 = new Float64Array(n1).fill(-1e9);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const k = stateIdx[r * COLS + c]; if (!k) continue; const x = cellX(c, r), y = cellY(r); sx[k] += x; sy[k] += y; sn[k]++;
    if (x < bx0[k]) bx0[k] = x; if (x > bx1[k]) bx1[k] = x; if (y < by0[k]) by0[k] = y; if (y > by1[k]) by1[k] = y;
  }
  for (let k = 1; k <= worldStates.length; k++) if (sn[k]) {
    // pull centroid onto a cell of the state (for concave shapes)
    let cx = sx[k] / sn[k], cy = sy[k] / sn[k];
    const [c0, r0] = cellAt(cx, cy);
    if (!inGrid(c0, r0) || stateIdx[idx(c0, r0)] !== k) {
      let best = 1e18; const tx = cx, ty = cy;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (stateIdx[r * COLS + c] === k) {
        const d = (cellX(c, r) - tx) ** 2 + (cellY(r) - ty) ** 2; if (d < best) { best = d; cx = cellX(c, r); cy = cellY(r); }
      }
    }
    stateGeo.push({ k, id: worldStates[k - 1].id, name: stateNameOf(k), cx, cy, cells: sn[k], x0: bx0[k], y0: by0[k], x1: bx1[k], y1: by1[k] });
  }
}
