// "Unexplored" fog of soft parchment-white clouds beyond the gridded map area, blended in with soft gradients (no visible rectangle).
import { MAP_X0, MAP_Y0, MAP_W, MAP_H } from "../core/world";

let tile: HTMLCanvasElement | null = null;
function hash(x: number, y: number) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function cloudTile(): HTMLCanvasElement {
  if (tile) return tile;
  const S = 256; const cv = document.createElement("canvas"); cv.width = cv.height = S;
  const g = cv.getContext("2d")!; const img = g.createImageData(S, S);
  const noise = (x: number, y: number, p: number) => { // periodic value noise, period p
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sm = (t: number) => t * t * (3 - 2 * t);
    const h = (a: number, b: number) => hash(((a % p) + p) % p, ((b % p) + p) % p);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * sm(fx) + (c - a) * sm(fy) + (a - b - c + d) * sm(fx) * sm(fy);
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0, amp = 0.55, f = 4;
    for (let o = 0; o < 4; o++) { v += amp * noise((x / S) * f, (y / S) * f, f); amp *= 0.5; f *= 2; }
    const o = (y * S + x) * 4; const l = Math.max(0, Math.min(1, (v - 0.25) * 1.6));
    // soft parchment-white sea of clouds (strategy-map "unexplored" edge): warm cream troughs, near-white billows
    img.data[o] = 214 + l * 38; img.data[o + 1] = 204 + l * 44; img.data[o + 2] = 182 + l * 56; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0); return (tile = cv);
}

let fog: HTMLCanvasElement | null = null;
// smoothstep-like falloff so the cut-out has no perceptible edge
const STOPS = (gr: CanvasGradient) => { for (let i = 0; i <= 8; i++) { const t = i / 8, a = 1 - t * t * (3 - 2 * t); gr.addColorStop(t, `rgba(0,0,0,${a.toFixed(3)})`); } };
/** ctx in device px; s = device px per km */
export function drawFog(ctx: CanvasRenderingContext2D, cx: number, cy: number, s0: number, W0: number, H0: number, t = 0) {
  // the clouds are soft, so the fog is composed at 1/4 resolution and scaled up (16x fewer pixels to fill)
  const R = 4, s = s0 / R, W = Math.ceil(W0 / R), H = Math.ceil(H0 / R);
  const x0 = (MAP_X0 - cx) * s + W / 2, y0 = (MAP_Y0 - cy) * s + H / 2, x1 = x0 + MAP_W * s, y1 = y0 + MAP_H * s;
  const f = Math.round(Math.max(90, Math.min(380, 0.14 * Math.min(MAP_W, MAP_H) * s0)) / R); // fade width (device px)
  const inset = f; // fog is fully opaque exactly at the grid edge, so the edge is never seen
  const ix0 = Math.round(x0 + inset), iy0 = Math.round(y0 + inset), ix1 = Math.round(x1 - inset), iy1 = Math.round(y1 - inset);
  if (ix0 - f > W || ix1 + f < 0 || iy0 - f > H || iy1 + f < 0) { /* far outside */ }
  if (ix0 - f <= 0 && iy0 - f <= 0 && ix1 + f >= W && iy1 + f >= H && ix0 <= 0 && iy0 <= 0 && ix1 >= W && iy1 >= H) return; // fully inside: nothing to draw
  if (!fog || fog.width !== W || fog.height !== H) { fog = document.createElement("canvas"); fog.width = W; fog.height = H; }
  const g = fog.getContext("2d")!;
  g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H);
  const pat = g.createPattern(cloudTile(), "repeat")!;
  const k = Math.max(1.2, Math.min(5, s0 * 4)) / R; // texture scale
  pat.setTransform(new DOMMatrix([k, 0, 0, k, ((-cx * s) % (256 * k)) + t * 4, ((-cy * s) % (256 * k))]));
  g.fillStyle = pat; g.fillRect(0, 0, W, H);
  // cut out the explored area with soft edges
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = "#000"; if (ix1 > ix0 && iy1 > iy0) g.fillRect(ix0, iy0, ix1 - ix0, iy1 - iy0);
  const band = (gx0: number, gy0: number, gx1: number, gy1: number, rx: number, ry: number, rw: number, rh: number) => {
    const gr = g.createLinearGradient(gx0, gy0, gx1, gy1); STOPS(gr);
    g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
  };
  band(ix0, 0, ix0 - f, 0, ix0 - f, iy0, f, iy1 - iy0); band(ix1, 0, ix1 + f, 0, ix1, iy0, f, iy1 - iy0);
  band(0, iy0, 0, iy0 - f, ix0, iy0 - f, ix1 - ix0, f); band(0, iy1, 0, iy1 + f, ix0, iy1, ix1 - ix0, f);
  for (const [px, py] of [[ix0, iy0], [ix1, iy0], [ix0, iy1], [ix1, iy1]]) {
    const gr = g.createRadialGradient(px, py, 0, px, py, f); STOPS(gr);
    g.fillStyle = gr; g.fillRect(px - (px === ix0 ? f : 0), py - (py === iy0 ? f : 0), f, f);
  }
  g.globalCompositeOperation = "source-over";
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "low"; ctx.drawImage(fog, 0, 0, W * R, H * R); ctx.restore();
}
