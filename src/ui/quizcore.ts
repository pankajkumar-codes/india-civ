// The daily quiz's rules (#100), free of the page so they can be unit-tested (scripts/quiz.test.mjs): which puzzle a day
// is, which district answers it, distances and directions, the result squares and the streak.
const DAY_MS = 86_400_000, IST_MS = 19_800_000; // IST is UTC+5:30, no daylight saving
/** the IST day of 8 Dec 2026, puzzle #1 */
export const EPOCH = Date.UTC(2026, 11, 8) / DAY_MS;

/** IST calendar day number (days since 1 Jan 1970) for a time */
export const istDay = (t: number) => Math.floor((t + IST_MS) / DAY_MS);
/** puzzle number for a time: #1 on 8 Dec 2026 IST */
export const puzzleNo = (t: number) => istDay(t) - EPOCH + 1;
/** ms until the next midnight IST */
export const msToNext = (t: number) => (istDay(t) + 1) * DAY_MS - IST_MS - t;

/** mulberry32: a small seeded random number generator, so every browser draws the same order */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** the answer for puzzle n: the pool shuffled once per pass with a fixed seed, so no district repeats until all have come up */
export function answerFor<T>(n: number, list: T[]): T {
  const len = list.length, i = (((n - 1) % len) + len) % len, pass = Math.floor((n - 1) / len);
  const order = list.map((_, k) => k), rnd = rng(0x1d1a + pass);
  for (let k = len - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  return list[order[i]];
}

/** great-circle distance in km */
export function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const ARROWS = ["⬆️", "↗️", "➡️", "↘️", "⬇️", "↙️", "⬅️", "↖️"];
export const DIRS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
/** compass direction (0 = north, 1 = north-east, ...) from a guess towards the answer */
export function bearing8(from: { lat: number; lon: number }, to: { lat: number; lon: number }) {
  const rad = Math.PI / 180, y = Math.sin((to.lon - from.lon) * rad) * Math.cos(to.lat * rad);
  const x = Math.cos(from.lat * rad) * Math.sin(to.lat * rad) - Math.sin(from.lat * rad) * Math.cos(to.lat * rad) * Math.cos((to.lon - from.lon) * rad);
  const deg = (Math.atan2(y, x) / rad + 360) % 360;
  return Math.round(deg / 45) % 8;
}

/** how close a guess was, by distance in km: exact, under 150 km, under 400 km, or further */
export const tone = (d: number) => (d === 0 ? "win" : d < 150 ? "near" : d < 400 ? "mid" : "far");
/** a coloured square for how close a guess was (the shareable result shows only these) */
export const square = (d: number) => ({ win: "🟩", near: "🟨", mid: "🟧", far: "🟥" })[tone(d)];

export interface Day { g: string[]; done?: boolean; won?: boolean }
export interface Saved { days: Record<string, Day> }
/** played, won, current streak and best streak (a streak counts days won in a row, up to today or yesterday) */
export function stats(s: Saved, today: number) {
  const done = Object.entries(s.days).filter(([, d]) => d.done).map(([k, d]) => [Number(k), !!d.won] as const).sort((a, b) => a[0] - b[0]);
  let best = 0, run = 0, prev = -1;
  for (const [n, won] of done) { run = won ? (n === prev + 1 ? run + 1 : 1) : 0; if (won) prev = n; else prev = -1; best = Math.max(best, run); }
  const won = new Map(done);
  let cur = 0; for (let n = won.get(today) ? today : today - 1; won.get(n); n--) cur++;
  return { played: done.length, won: done.filter((d) => d[1]).length, cur, best };
}

