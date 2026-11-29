// Real-world relief raster (data/relief.b64, built by pipeline/build_relief.py) decoded synchronously at import.
// The base64 file is imported as a string (`?raw`): in the single-file build it lives in the page, in the web build it
// rides in the lazily loaded 3D chunk, so the terrain (and every prop placed on it) is ready the moment mount3D runs.
import * as THREE from "three";
import { unzlibSync } from "three/examples/jsm/libs/fflate.module.js";
import reliefB64 from "../../data/relief.b64?raw";

interface Header {
  v: number; w: number; h: number; x0: number; y0: number; px: number; off: number; q: number;
  cw: number; ch: number; blobs: [string, number, number][];
}

function bytesOf(b64: string): Uint8Array {
  const bin = atob(b64), n = bin.length, u = new Uint8Array(n);
  for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
  return u;
}

const t0 = performance.now();
const raw = bytesOf(reliefB64.trim());
const hl = raw[0] | (raw[1] << 8) | (raw[2] << 16) | (raw[3] << 24);
const H: Header = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + hl)));
const body = 4 + hl;
const blob = (k: string) => {
  const b = H.blobs.find((x) => x[0] === k)!;
  return unzlibSync(raw.subarray(body + b[1], body + b[1] + b[2]));
};

/** raster size (pixels), origin (world km of the raster's top-left corner) and pixel size (km) */
export const RW = H.w, RH = H.h, RX0 = H.x0, RY0 = H.y0, RPX = H.px;
export const RCW = H.cw, RCH = H.ch;

/** height codes: metres = code * q - off */
export const hCode = new Uint16Array(RW * RH);
{
  const lo = blob("hlo"), hi = blob("hhi");
  // undo the MED (LOCO-I) predictor
  for (let y = 0, i = 0; y < RH; y++) {
    for (let x = 0; x < RW; x++, i++) {
      const z = lo[i] | (hi[i] << 8);
      const r = z & 1 ? -((z + 1) >> 1) : z >> 1;
      let p: number;
      if (y === 0) p = x === 0 ? 0 : hCode[i - 1];
      else if (x === 0) p = hCode[i - RW];
      else {
        const a = hCode[i - 1], b = hCode[i - RW], c = hCode[i - RW - 1];
        const mx = a > b ? a : b, mn = a > b ? b : a;
        p = c >= mx ? mn : c <= mn ? mx : a + b - c;
      }
      hCode[i] = p + r;
    }
  }
}
function undelta(a: Uint8Array, w: number, ch: number) {
  const rowL = w * ch;
  for (let o = 0; o < a.length; o += rowL) for (let k = ch; k < rowL; k++) a[o + k] = (a[o + k] + a[o + k - ch]) & 255;
  return a;
}
function undeltaPlanar(a: Uint8Array, w: number) {
  for (let o = 0; o < a.length; o += w) for (let k = 1; k < w; k++) a[o + k] = (a[o + k] + a[o + k - 1]) & 255;
  return a;
}
/** land coverage 0..255 (Natural Earth 10m land, anti-aliased) */
export const landCov = undeltaPlanar(blob("land"), RW);
/** lake coverage 0..255 */
export const lakeCov = undeltaPlanar(blob("lake"), RW);
/** RGBA8 land cover at RCW x RCH: tree, arid, crop, salt */
export const cover = undelta(blob("cover"), RCW, 4);

const Q = H.q, OFF = H.off;
/** time spent decoding the raster at import (ms) */
export const RELIEF_DECODE_MS = performance.now() - t0;
/** metres of a height code */
export const codeM = (c: number) => c * Q - OFF;

/** bilinear raster sample (km of relief; sea floor negative) at world (x, z) */
export function sampleKm(x: number, z: number): number {
  let fx = (x - RX0) / RPX - 0.5, fy = (z - RY0) / RPX - 0.5;
  if (fx < 0) fx = 0; else if (fx > RW - 1.001) fx = RW - 1.001;
  if (fy < 0) fy = 0; else if (fy > RH - 1.001) fy = RH - 1.001;
  const ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, i = iy * RW + ix;
  const a = hCode[i], b = hCode[i + 1], c = hCode[i + RW], d = hCode[i + RW + 1];
  const v = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  return (v * Q - OFF) * 0.001;
}
/** land fraction 0..1 at world (x, z) (bilinear) */
export function sampleLand(x: number, z: number): number {
  let fx = (x - RX0) / RPX - 0.5, fy = (z - RY0) / RPX - 0.5;
  if (fx < 0) fx = 0; else if (fx > RW - 1.001) fx = RW - 1.001;
  if (fy < 0) fy = 0; else if (fy > RH - 1.001) fy = RH - 1.001;
  const ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, i = iy * RW + ix;
  const a = landCov[i], b = landCov[i + 1], c = landCov[i + RW], d = landCov[i + RW + 1];
  return (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty) / 255;
}

// ---------- GPU textures (created lazily, shared by terrain + water; recreated after dispose) ----------
let texH: THREE.DataTexture | null = null, texM: THREE.DataTexture | null = null, texC: THREE.DataTexture | null = null;
/** R16F height in km (sea floor negative) */
export function heightTexture(): THREE.DataTexture {
  if (texH) return texH;
  // code -> half float lookup (codes are few thousand distinct values)
  const lut = new Uint16Array(65536);
  let cmin = 65535, cmax = 0;
  for (let i = 0; i < hCode.length; i++) { const c = hCode[i]; if (c < cmin) cmin = c; if (c > cmax) cmax = c; }
  for (let c = cmin; c <= cmax; c++) lut[c] = THREE.DataUtils.toHalfFloat((c * Q - OFF) * 0.001);
  const d = new Uint16Array(hCode.length);
  for (let i = 0; i < d.length; i++) d[i] = lut[hCode[i]];
  const t = new THREE.DataTexture(d, RW, RH, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  t.addEventListener("dispose", () => { texH = null; });
  return (texH = t);
}
/** RG8: land coverage, lake coverage */
export function maskTexture(): THREE.DataTexture {
  if (texM) return texM;
  const d = new Uint8Array(RW * RH * 2);
  for (let i = 0; i < RW * RH; i++) { d[i * 2] = landCov[i]; d[i * 2 + 1] = lakeCov[i]; }
  const t = new THREE.DataTexture(d, RW, RH, THREE.RGFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  t.addEventListener("dispose", () => { texM = null; });
  return (texM = t);
}
/** RGBA8 land cover (tree, arid, crop, salt) */
export function coverTexture(): THREE.DataTexture {
  if (texC) return texC;
  const t = new THREE.DataTexture(cover, RCW, RCH, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  t.addEventListener("dispose", () => { texC = null; });
  return (texC = t);
}
/** world (x,z) -> raster uv transform for shaders: uv = (xz - off) * scale */
export const RASTER_UV = new THREE.Vector4(RX0, RY0, 1 / (RW * RPX), 1 / (RH * RPX));
/** cover raster spans RCW*4 pixels of the main raster */
export const COVER_UV = new THREE.Vector4(RX0, RY0, 1 / (RCW * 4 * RPX), 1 / (RCH * 4 * RPX));
/** lake fraction 0..1 at world (x, z) (nearest raster pixel) */
export function sampleLake(x: number, z: number): number {
  const ix = Math.round((x - RX0) / RPX - 0.5), iy = Math.round((z - RY0) / RPX - 0.5);
  if (ix < 0 || iy < 0 || ix >= RW || iy >= RH) return 0;
  return lakeCov[iy * RW + ix] / 255;
}
/** land-cover fractions 0..1 (tree, arid, crop, salt) at world (x, z), bilinear on the cover raster */
export function sampleCover(x: number, z: number, ch: 0 | 1 | 2 | 3): number {
  let fx = (x - RX0) / (RPX * 4) - 0.5, fy = (z - RY0) / (RPX * 4) - 0.5;
  if (fx < 0) fx = 0; else if (fx > RCW - 1.001) fx = RCW - 1.001;
  if (fy < 0) fy = 0; else if (fy > RCH - 1.001) fy = RCH - 1.001;
  const ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, i = (iy * RCW + ix) * 4 + ch, j = i + RCW * 4;
  const a = cover[i], b = cover[i + 4], c = cover[j], d = cover[j + 4];
  return (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty) / 255;
}
