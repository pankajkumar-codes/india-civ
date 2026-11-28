// City territories ("cultural borders") and per-hex yields derived from terrain.
import { Terrain } from "./types";
import { cities } from "./data";
import { projectLonLat } from "./geo";
import { N, COLS, ROWS, HW, RS, OX, OY, terrain, stateIdx, riverCls, cellAt, cellX, cellY, inGrid, idx, isWater } from "./world";

/** owner[i] = 1-based index into cities[] (0 = unowned) */
export const owner = new Uint16Array(N);
{
  const best = new Float32Array(N).fill(9);
  const RADIUS = [0, 4.2, 3.2, 2.4, 1.8]; // in hexes, by tier
  cities.forEach((c, ci) => {
    const [x, y] = projectLonLat(c.lon, c.lat); const [col, row] = cellAt(x, y);
    if (!inGrid(col, row)) return;
    const st = stateIdx[idx(col, row)]; if (!st) return;
    const rad = RADIUS[c.tier] * HW;
    const r0 = Math.max(0, Math.floor((y - rad - OY) / RS)), r1 = Math.min(ROWS - 1, Math.ceil((y + rad - OY) / RS));
    const c0 = Math.max(0, Math.floor((x - rad - OX) / HW) - 1), c1 = Math.min(COLS - 1, Math.ceil((x + rad - OX) / HW) + 1);
    for (let r = r0; r <= r1; r++) for (let cc = c0; cc <= c1; cc++) {
      const i = r * COLS + cc; if (stateIdx[i] !== st || isWater(terrain[i])) continue;
      const d = Math.hypot(cellX(cc, r) - x, cellY(r) - y) / rad;
      if (d <= 1 && d < best[i]) { best[i] = d; owner[i] = ci + 1; }
    }
  });
}

// food, production, gold by terrain (game-style, original table)
export const BASE: Record<number, [number, number, number]> = {
  [Terrain.Ocean]: [1, 0, 0], [Terrain.Coast]: [1, 0, 1], [Terrain.Lake]: [2, 0, 1], [Terrain.Grassland]: [2, 0, 0],
  [Terrain.Plains]: [1, 1, 0], [Terrain.Farmland]: [3, 0, 0], [Terrain.Desert]: [0, 0, 0], [Terrain.SaltFlat]: [0, 1, 1],
  [Terrain.Scrub]: [1, 1, 0], [Terrain.Forest]: [1, 2, 0], [Terrain.Jungle]: [2, 1, 0], [Terrain.Mangrove]: [1, 1, 1],
  [Terrain.Marsh]: [1, 0, 0], [Terrain.Hills]: [0, 2, 0], [Terrain.Mountains]: [0, 1, 0], [Terrain.Snow]: [0, 0, 0],
  [Terrain.ColdDesert]: [0, 1, 0], [Terrain.Beach]: [1, 0, 1], [Terrain.OutsideLand]: [0, 0, 0],
};
export function hexYields(i: number): [number, number, number] {
  const b = BASE[terrain[i]] ?? [0, 0, 0];
  const rv = riverCls[i] ? 1 : 0;
  return [b[0] + rv, b[1], b[2] + rv];
}
