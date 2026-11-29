// Exact-coordinate landmark layout (pure, no three.js): every model keeps its origin on its true lat/lon.
// Where diorama-scale neighbours would overlap, the pair first trims grounds (compact variant), then shrinks
// uniformly; the gap between them is shared in proportion to priority squared, so the lesser model gives way most.
export type Foot = [number, number, number, number, number]; // minx, maxx, minz, maxz, top (metres)
export interface LayoutItem { x: number; z: number; full: Foot; comp: Foot; pri: number; k: number; compact: boolean }

/** extent of a footprint along unit direction (ux, uz), in metres (AABB support function) */
export const sup = (f: Foot, ux: number, uz: number) => Math.max(8, Math.max(f[0] * ux, f[1] * ux) + Math.max(f[2] * uz, f[3] * uz));
/** smallest uniform scale a model may be shrunk to: hero landmarks keep more of their size */
export const floorK = (pri: number) => (pri >= 8 ? 0.3 : pri >= 5 ? 0.1 : 0.06);
const GAP = 0.25; // km kept clear between neighbouring models

export function allocate(items: LayoutItem[], S: number): void {
  const foot = (p: LayoutItem) => (p.compact ? p.comp : p.full);
  const ext = (f: Foot) => Math.max(-f[0], f[1], -f[2], f[3]) * S;
  const pairs: [number, number, number][] = [];
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
    const d = Math.hypot(items[b].x - items[a].x, items[b].z - items[a].z);
    if (d < ext(items[a].full) + ext(items[b].full) + GAP) pairs.push(items[a].pri >= items[b].pri ? [a, b, d] : [b, a, d]);
  }
  // most important pairs first, closest first
  pairs.sort((p, q) => Math.max(items[q[0]].pri, items[q[1]].pri) - Math.max(items[p[0]].pri, items[p[1]].pri) || p[2] - q[2]);
  for (let it = 0; it < 8; it++) for (const [ia, ib, d] of pairs) {
    const A = items[ia], B = items[ib];
    const ux = (B.x - A.x) / (d || 1), uz = (B.z - A.z) / (d || 1), g = Math.max(0, d - Math.min(GAP, d * 0.15));
    const need = () => [sup(foot(A), ux, uz) * S * A.k, sup(foot(B), -ux, -uz) * S * B.k];
    let [sa, sb] = need(); if (sa + sb <= g) continue;
    if (!B.compact) { B.compact = true; [sa, sb] = need(); if (sa + sb <= g) continue; }
    // hero landmarks (Taj Mahal, Red Fort...) keep their full grounds (gardens, riverfront) and shrink instead
    if (!A.compact && A.pri < 8) { A.compact = true; [sa, sb] = need(); if (sa + sb <= g) continue; }
    // B (lesser) first shrinks to its floor; A only gives up what is still missing, weighted by priority
    const wA = A.pri * A.pri, wB = B.pri * B.pri;
    let a = (g * wA) / (wA + wB), b = g - a;
    const bMin = sb * (floorK(B.pri) / B.k);
    if (b < bMin) { b = Math.min(bMin, g); a = g - b; }
    if (sa < a) { b += a - sa; a = sa; } else if (sb < b) { a += b - sb; b = sb; }
    A.k = Math.max(floorK(A.pri), Math.min(A.k, (a / sa) * A.k));
    B.k = Math.max(floorK(B.pri), Math.min(B.k, (b / sb) * B.k));
  }
  // last resort for near-coincident sites (e.g. Jantar Mantar 330 m from Hawa Mahal): the lesser model goes below
  // its soft floor to K_MIN, then the greater one gives up whatever is still missing (down to half its floor)
  for (const [ia, ib, d] of pairs) {
    const A = items[ia], B = items[ib];
    const ux = (B.x - A.x) / (d || 1), uz = (B.z - A.z) / (d || 1), g = Math.max(0, d - Math.min(GAP, d * 0.15));
    const sa = sup(foot(A), ux, uz) * S * A.k, sb = sup(foot(B), -ux, -uz) * S * B.k;
    if (sa + sb <= g) continue;
    B.k = Math.max(K_MIN, B.k * Math.max(0, g - sa) / sb);
    const sb2 = sup(foot(B), -ux, -uz) * S * B.k;
    if (sa + sb2 > g) A.k = Math.max(floorK(A.pri) * 0.5, A.k * Math.max(0, g - sb2) / sa);
  }
}
const K_MIN = 0.025;

/** pairs that still overlap after allocation (km of overlap), for diagnostics */
export function residual(items: LayoutItem[], S: number, ids: string[]): string[] {
  const out: string[] = [];
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
    const A = items[a], B = items[b], d = Math.hypot(B.x - A.x, B.z - A.z); if (d > 30) continue;
    const ux = (B.x - A.x) / (d || 1), uz = (B.z - A.z) / (d || 1);
    const s = sup(A.compact ? A.comp : A.full, ux, uz) * S * A.k + sup(B.compact ? B.comp : B.full, -ux, -uz) * S * B.k;
    if (s > d) out.push(`${ids[a]} / ${ids[b]}: d=${d.toFixed(2)} need=${s.toFixed(2)}`);
  }
  return out;
}
