// Hex-prism terrain: one merged, indexed BufferGeometry built once from the decoded world grid.
import * as THREE from "three";
import { Terrain } from "../core/types";
import {
  COLS, ROWS, N, R, HW, RS, OX, OY, terrain, elevation, stateIdx, cellX, cellY, neighbor, inGrid, CORNER, hash2, cellAt,
} from "../core/world";
import { TERRAIN_RGB, hypso, mix, type RGB } from "../render/palette";

/** land surface sits this far above the water plane (y = 0) regardless of exaggeration */
export const LAND_BASE = 0.8;
/** wall bottom for coast/edge prisms (below water) */
const SINK = -1.5;

const seaT = (t: number) => t === Terrain.Ocean || t === Terrain.Coast;

// ---- which cells are rendered as land: India + a ragged ~450 km apron of neighbouring land (diorama island) ----
const solid = new Uint8Array(N);
{
  const D = 34, dist = new Uint8Array(N).fill(255), q = new Int32Array(N); let qh = 0, qt = 0;
  for (let i = 0; i < N; i++) if (stateIdx[i]) { dist[i] = 0; q[qt++] = i; }
  while (qh < qt) {
    const i = q[qh++], c = i % COLS, r = (i / COLS) | 0, d = dist[i]; if (d >= D + 10) continue;
    for (let k = 0; k < 6; k++) {
      const [nc, nr] = neighbor(c, r, k); if (!inGrid(nc, nr)) continue;
      const j = nr * COLS + nc; if (dist[j] > d + 1) { dist[j] = d + 1; q[qt++] = j; }
    }
  }
  // smooth value noise for a natural edge
  const vn = (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash2(x0, y0), b = hash2(x0 + 1, y0), c = hash2(x0, y0 + 1), d = hash2(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c; if (seaT(terrain[i])) continue;
    const nz = vn(c / 9, r / 9) * 0.65 + vn(c / 3.5 + 17, r / 3.5 + 5) * 0.35;
    // keep the high Himalaya / Tibet rim a little further out so the mountain wall reads
    const lim = D - 9 + nz * 18 + (elevation[i] > 4000 ? 4 : 0);
    const edge = Math.min(c, r, COLS - 1 - c, ROWS - 1 - r);
    if (dist[i] <= lim && (stateIdx[i] || edge > 3 + nz * 12)) solid[i] = 1;
  }
}
/** true for cells drawn as land prisms */
export const isLand = (i: number) => solid[i] === 1;
/** unexaggerated relief height (world units = km) of each cell; 0 for sea */
export const hUnit = new Float32Array(N);
export const H_SCALE = 0.3;
for (let i = 0; i < N; i++) {
  const t = terrain[i];
  if (!solid[i]) continue;
  const e = Math.max(0, elevation[i]);
  hUnit[i] = H_SCALE * Math.pow(e, 0.6) + (t === Terrain.Lake ? -0.35 : 0);
  if (hUnit[i] < 0) hUnit[i] = 0;
}

export function cellIndexAt(x: number, z: number): number {
  const [c, r] = cellAt(x, z);
  return inGrid(c, r) ? r * COLS + c : -1;
}
/** surface height at world (x,z) for exaggeration ex; sea / off-grid = 0 */
export function heightAt(x: number, z: number, ex: number): number {
  const i = cellIndexAt(x, z);
  if (i < 0 || !solid[i]) return 0;
  return LAND_BASE + hUnit[i] * ex;
}
/** max relief height (unexaggerated) at a point and +-(dx,dz) along a line: for ribbons draped over stepped hex tops */
export function hMaxAround(x: number, z: number, dx: number, dz: number): number {
  let m = -1;
  for (let k = -1; k <= 1; k++) {
    const i = cellIndexAt(x + dx * k, z + dz * k);
    if (i >= 0 && solid[i]) m = Math.max(m, hUnit[i]);
  }
  return m;
}

/** top colour of a cell (sRGB 0-255), terrain palette + per-hex variation + snow caps */
export function baseColor(i: number, c: number, r: number): RGB {
  const t = terrain[i], e = elevation[i];
  let col: RGB;
  if (t === Terrain.OutsideLand) {
    // neighbours: muted hypsometric tint; high plateau reads as cold desert, not snow
    col = e > 3600 ? mix(TERRAIN_RGB[Terrain.ColdDesert], [150, 140, 128], 0.35) : hypso(e);
    col = mix(col, TERRAIN_RGB[Terrain.OutsideLand], 0.45);
  } else col = TERRAIN_RGB[t] ?? [128, 128, 128];
  if (t === Terrain.Mountains) col = mix(col, [118, 106, 96], Math.min(1, e / 6000));
  // snow line
  const snow = t === Terrain.Snow ? 1 : Math.max(0, Math.min(1, (e - 5300) / 700));
  if (snow > 0) col = mix(col, [240, 244, 248], snow);
  const v = 1 + (hash2(c * 7 + 3, r * 13 + 1) - 0.5) * 0.09;
  return [Math.min(255, col[0] * v), Math.min(255, col[1] * v), Math.min(255, col[2] * v)];
}

export interface TerrainBuild {
  geometry: THREE.BufferGeometry;
  vStart: Uint32Array; vEnd: Uint32Array; // per cell vertex range (all its verts are contiguous)
  vShade: Float32Array;                    // per vertex multiplier applied to the cell colour
  baseCol: Uint8Array;                     // per cell base colour rgb (sRGB)
  setColors(fn: ((i: number) => RGB | null) | null): void;
}

export function buildTerrain(): TerrainBuild {
  // pass 1: count
  let nv = 0, ni = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c; if (!solid[i]) continue;
    nv += 7; ni += 18;
    for (let k = 0; k < 6; k++) {
      const [nc, nr] = neighbor(c, r, k);
      const j = inGrid(nc, nr) ? nr * COLS + nc : -1;
      if (j < 0 || !solid[j] || hUnit[j] < hUnit[i]) { nv += 4; ni += 6; }
    }
  }
  const pos = new Float32Array(nv * 3), nrm = new Int8Array(nv * 3), aH = new Float32Array(nv), col = new Uint8Array(nv * 4);
  const index = new Uint32Array(ni);
  const vStart = new Uint32Array(N), vEnd = new Uint32Array(N), vShade = new Float32Array(nv), baseCol = new Uint8Array(N * 3);
  let v = 0, ii = 0;
  const put = (x: number, y: number, z: number, h: number, nx: number, ny: number, nz: number, shade: number, edge: number, rgb: RGB) => {
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; aH[v] = h;
    nrm[v * 3] = nx * 127; nrm[v * 3 + 1] = ny * 127; nrm[v * 3 + 2] = nz * 127;
    vShade[v] = shade;
    col[v * 4] = Math.min(255, rgb[0] * shade); col[v * 4 + 1] = Math.min(255, rgb[1] * shade); col[v * 4 + 2] = Math.min(255, rgb[2] * shade);
    col[v * 4 + 3] = edge * 255;
    return v++;
  };
  const hAt = (c: number, r: number, fb: number) => {
    if (!inGrid(c, r)) return fb; const j = r * COLS + c; return solid[j] ? hUnit[j] : 0;
  };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c; if (!solid[i]) continue;
    const x = cellX(c, r), z = cellY(r), h = hUnit[i];
    const rgb = baseColor(i, c, r);
    baseCol[i * 3] = rgb[0]; baseCol[i * 3 + 1] = rgb[1]; baseCol[i * 3 + 2] = rgb[2];
    vStart[i] = v;
    // relief-shading normal from neighbour gradient (at 1x)
    const [ec, er] = neighbor(c, r, 0), [wc, wr] = neighbor(c, r, 3);
    const [sec, ser] = neighbor(c, r, 1), [swc, swr] = neighbor(c, r, 2), [nwc, nwr] = neighbor(c, r, 4), [nec, ner] = neighbor(c, r, 5);
    const dx = (hAt(ec, er, h) - hAt(wc, wr, h)) / (2 * HW);
    const dz = (hAt(sec, ser, h) + hAt(swc, swr, h) - hAt(nwc, nwr, h) - hAt(nec, ner, h)) / (4 * RS);
    let nx = -dx * 1.6, ny = 1, nz = -dz * 1.6; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const v0 = put(x, LAND_BASE, z, h, nx, ny, nz, 1.04, 0, rgb);
    for (let k = 0; k < 6; k++) put(x + CORNER[k][0] * R, LAND_BASE, z + CORNER[k][1] * R, h, nx, ny, nz, 1, 1, rgb);
    for (let k = 0; k < 6; k++) { index[ii++] = v0; index[ii++] = v0 + 1 + ((k + 1) % 6); index[ii++] = v0 + 1 + k; }
    // walls
    for (let k = 0; k < 6; k++) {
      const [nc, nr] = neighbor(c, r, k);
      const j = inGrid(nc, nr) ? nr * COLS + nc : -1;
      let yb: number, hb: number;
      if (j < 0 || !solid[j]) { yb = SINK; hb = 0; }
      else if (hUnit[j] < h) { yb = LAND_BASE; hb = hUnit[j]; }
      else continue;
      const a = (k * Math.PI) / 3, wx = Math.cos(a), wz = Math.sin(a);
      const k1 = (k + 1) % 6;
      const ax = x + CORNER[k][0] * R, az = z + CORNER[k][1] * R, bx = x + CORNER[k1][0] * R, bz = z + CORNER[k1][1] * R;
      // light facing walls slightly (south/east facing a bit brighter for readability)
      const sh = 0.7 + 0.12 * wz + 0.05 * wx;
      const A = put(ax, yb, az, hb, wx, 0, wz, sh * 0.62, 0, rgb);
      const B = put(bx, yb, bz, hb, wx, 0, wz, sh * 0.62, 0, rgb);
      const C = put(bx, LAND_BASE, bz, h, wx, 0, wz, sh, 0, rgb);
      const D = put(ax, LAND_BASE, az, h, wx, 0, wz, sh, 0, rgb);
      index[ii++] = A; index[ii++] = C; index[ii++] = B;
      index[ii++] = A; index[ii++] = D; index[ii++] = C;
    }
    vEnd[i] = v;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3, true));
  g.setAttribute("aH", new THREE.BufferAttribute(aH, 1));
  const colAttr = new THREE.BufferAttribute(col, 4, true);
  g.setAttribute("aCol", colAttr);
  g.setIndex(new THREE.BufferAttribute(index, 1));
  // generous bounds: geometry is lifted in the shader
  g.boundingBox = new THREE.Box3(new THREE.Vector3(OX - HW, SINK, OY - R), new THREE.Vector3(OX + HW * (COLS + 1), 200, OY + RS * ROWS + R));
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());

  function setColors(fn: ((i: number) => RGB | null) | null) {
    for (let i = 0; i < N; i++) {
      const s = vStart[i], e = vEnd[i]; if (e <= s) continue;
      const o = fn ? fn(i) : null;
      const cr = o ? o[0] : baseCol[i * 3], cg = o ? o[1] : baseCol[i * 3 + 1], cb = o ? o[2] : baseCol[i * 3 + 2];
      for (let q = s; q < e; q++) {
        const f = vShade[q];
        col[q * 4] = Math.min(255, cr * f); col[q * 4 + 1] = Math.min(255, cg * f); col[q * 4 + 2] = Math.min(255, cb * f);
      }
    }
    colAttr.needsUpdate = true;
  }
  return { geometry: g, vStart, vEnd, vShade, baseCol, setColors };
}

/** RGBA texture over the grid: R = shallowness (1 at shore, 0 deep), G = land */
export function buildCoastTexture(): THREE.DataTexture {
  const D = 12;
  const dist = new Uint8Array(N).fill(255);
  const q = new Int32Array(N); let qh = 0, qt = 0;
  for (let i = 0; i < N; i++) if (solid[i]) { dist[i] = 0; q[qt++] = i; }
  while (qh < qt) {
    const i = q[qh++], c = i % COLS, r = (i / COLS) | 0, d = dist[i];
    if (d >= D) continue;
    for (let k = 0; k < 6; k++) {
      const [nc, nr] = neighbor(c, r, k); if (!inGrid(nc, nr)) continue;
      const j = nr * COLS + nc; if (dist[j] > d + 1) { dist[j] = d + 1; q[qt++] = j; }
    }
  }
  const data = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) {
    const d = dist[i];
    let s = d === 0 ? 1 : d > D ? 0 : Math.pow(1 - (d - 1) / D, 2.2) * 0.95;
    if (terrain[i] === Terrain.Coast && d <= 3) s = Math.max(s, 0.55);
    data[i * 4] = s * 255; data[i * 4 + 1] = d === 0 ? 255 : 0; data[i * 4 + 2] = stateIdx[i] ? 255 : 0; data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, COLS, ROWS, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}
