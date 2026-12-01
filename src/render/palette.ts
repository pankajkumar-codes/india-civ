import { Terrain } from "../core/types";

export type RGB = [number, number, number];
export const TERRAIN_NAME: Record<number, string> = {
  [Terrain.Ocean]: "Ocean", [Terrain.Coast]: "Coastal waters", [Terrain.Lake]: "Lake", [Terrain.Grassland]: "Grassland",
  [Terrain.Plains]: "Plains", [Terrain.Farmland]: "Farmland", [Terrain.Desert]: "Desert", [Terrain.SaltFlat]: "Salt flat",
  [Terrain.Scrub]: "Scrubland", [Terrain.Forest]: "Forest", [Terrain.Jungle]: "Jungle", [Terrain.Mangrove]: "Mangrove",
  [Terrain.Marsh]: "Marsh", [Terrain.Hills]: "Hills", [Terrain.Mountains]: "Mountains", [Terrain.Snow]: "Snow peaks",
  [Terrain.ColdDesert]: "Cold desert", [Terrain.Beach]: "Beach", [Terrain.OutsideLand]: "Beyond the border",
};
export const TERRAIN_RGB: RGB[] = [];
export function hexToRgb(h: string): RGB {
  let s = (h || "#888").replace("#", ""); if (s.length === 3) s = s.split("").map((c) => c + c).join("");
  const n = parseInt(s, 16); if (!isFinite(n)) return [136, 136, 136];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const set = (t: Terrain, hex: string) => { TERRAIN_RGB[t] = hexToRgb(hex); };
set(Terrain.Ocean, "#1f4f7b"); set(Terrain.Coast, "#3a83a8"); set(Terrain.Lake, "#4a95b8");
set(Terrain.Grassland, "#7aa646"); set(Terrain.Plains, "#b3ab5e"); set(Terrain.Farmland, "#a4b04e");
set(Terrain.Desert, "#e0c486"); set(Terrain.SaltFlat, "#e7e2d4"); set(Terrain.Scrub, "#b7a463");
set(Terrain.Forest, "#4b7a37"); set(Terrain.Jungle, "#2d6630"); set(Terrain.Mangrove, "#4c7c62");
set(Terrain.Marsh, "#6d8c5c"); set(Terrain.Hills, "#93945a"); set(Terrain.Mountains, "#8b8072");
set(Terrain.Snow, "#e9eef2"); set(Terrain.ColdDesert, "#b9a083"); set(Terrain.Beach, "#e6d39c");
set(Terrain.OutsideLand, "#8e8a7c");

export const rgb = (c: RGB, a = 1) => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const shade = (c: RGB, f: number): RGB => (f >= 0 ? mix(c, [255, 255, 255], f) : mix(c, [0, 0, 0], -f));
// parsed colour stops, keyed by the stops array (lenses pass the same array for every cell)
const rampRgb = new WeakMap<string[], RGB[]>();
export function ramp(stops: string[], t: number): RGB {
  t = Math.max(0, Math.min(1, t));
  let cs = rampRgb.get(stops); if (!cs) { cs = stops.map(hexToRgb); rampRgb.set(stops, cs); }
  const f = t * (cs.length - 1), i = Math.min(cs.length - 2, Math.floor(f));
  return mix(cs[i], cs[i + 1], f - i);
}
export const HYPSO = ["#3f7a3a", "#7da24e", "#c8c26e", "#d6a75c", "#b07a48", "#8a6450", "#b9aaa0", "#f4f6f8"];
export const HYPSO_BREAKS = [0, 200, 500, 1000, 2000, 3000, 4500, 6000];
export function hypso(e: number): RGB {
  const b = HYPSO_BREAKS; if (e <= 0) return hexToRgb(HYPSO[0]);
  for (let i = 0; i < b.length - 1; i++) if (e < b[i + 1]) return mix(hexToRgb(HYPSO[i]), hexToRgb(HYPSO[i + 1]), (e - b[i]) / (b[i + 1] - b[i]));
  return hexToRgb(HYPSO[HYPSO.length - 1]);
}
export const POLITICAL = ["#c4553f", "#3f7fb6", "#d9a33a", "#5b9a54", "#8a5aa8", "#d07a9c", "#46a3a0", "#b9783e", "#7c8f3a", "#5a6fc4", "#c9c04a", "#a04848"];
