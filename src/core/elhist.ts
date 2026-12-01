// Accessors for data/elhist.json: every Lok Sabha (1951-2024) and state assembly election since 1951 (ECI statistical reports).
// Results are kept per state *as it was then* (Bombay, Madras, PEPSU, undivided Andhra Pradesh, ...); `units` says which of
// today's states each one is drawn on, and for which years.
import { elhist, onDetailsLoaded } from "./data";
import type { ElAe, ElLs, ElSeatRow } from "./types";

export const ehParties = (elhist?.parties ?? []).map(([code, name, color, family]) => ({ code, name, color, family }));
export const ehInfo = elhist ? { source: elhist.source, url: elhist.url, noData: elhist.noData } : null;
export const lsElections: ElLs[] = elhist?.ls ?? [];
export const lsYears = lsElections.map((e) => e.y);
// assembly results (`ae`) and the per-constituency results (`pcs`) reach the web build after the map appears (#75):
// buildAe runs again then
export let aeYears: number[] = [];
const units = elhist?.units ?? {};
const seatsOf = (rows: ElSeatRow[]) => rows.reduce((a, r) => a + r[1], 0);

/** latest year in `list` on or before y (the first one if y is earlier than all) */
export function snapYear(list: number[], y: number): number {
  let r = list[0] ?? y;
  for (const v of list) if (v <= y) r = v;
  return r;
}
export const lsAt = (y: number): ElLs | undefined => { const s = snapYear(lsYears, y); return lsElections.find((e) => e.y === s); };

/** the year range in which historical unit u is drawn on today's state st, if any */
const rangeOf = (u: string, st: string) => units[u]?.find(([s]) => s === st);
const covers = (u: string, st: string, y: number) => { const r = rangeOf(u, st); return !!r && r[1] <= y && y <= r[2]; };

export interface LsHit { unit: string; rows: ElSeatRow[]; seats: number; also: string[] }
/** Lok Sabha result for today's state st in election e. Where several states of the time cover it (Gujarat 1951:
 *  Bombay, Saurashtra, Kutch), the one with the most seats is used and the others are listed in `also`. */
export function lsState(st: string, e: ElLs): LsHit | null {
  const hits = Object.keys(e.u).filter((u) => covers(u, st, e.y)).map((u) => ({ unit: u, rows: e.u[u], seats: seatsOf(e.u[u]) }));
  if (!hits.length) return null;
  hits.sort((a, b) => b.seats - a.seats || a.unit.localeCompare(b.unit));
  return { ...hits[0], also: hits.slice(1).map((h) => h.unit) };
}

export interface AeHit { unit: string; e: ElAe; also: string[] }
/** every assembly election that covered today's state st, oldest first (built once the data is in; it is static) */
const aeByState = new Map<string, { unit: string; e: ElAe }[]>();
function buildAe() {
  aeYears = [...new Set(Object.values(elhist?.ae ?? {}).flatMap((l) => l.map((e) => e[0])))].sort((a, b) => a - b);
  aeByState.clear(); aeHistCache.clear();
  for (const [u, list] of Object.entries(elhist?.ae ?? {})) for (const e of list) {
    for (const [st] of units[u] ?? []) if (covers(u, st, e[0])) { const a = aeByState.get(st) ?? []; a.push({ unit: u, e }); aeByState.set(st, a); }
  }
  for (const a of aeByState.values()) a.sort((x, y) => x.e[0] - y.e[0] || (y.e[1] ?? 0) - (x.e[1] ?? 0));
}
export function aeHistory(st: string): AeHit[] {
  // same-year elections in several states of the time (MP 1951: Madhya Pradesh, Bhopal, Madhya Bharat, Vindhya Pradesh)
  // collapse into one row led by the largest, newest first
  const byYear = new Map<number, { unit: string; e: ElAe }[]>();
  for (const h of aeByState.get(st) ?? []) (byYear.get(h.e[0]) ?? byYear.set(h.e[0], []).get(h.e[0])!).push(h);
  return [...byYear.values()].map((hs) => ({ ...hs[0], also: hs.slice(1).map((h) => h.unit) }));
}
const aeHistCache = new Map<string, AeHit[]>();
const aeHist = (st: string) => aeHistCache.get(st) ?? aeHistCache.set(st, aeHistory(st)).get(st)!;
buildAe();
onDetailsLoaded(buildAe);
/** the most recent assembly election held on or before year y that covered today's state st. A state of the time stops
 *  counting after its last year here (Ladakh after 2019) unless today's state has not had its own election yet
 *  (Jharkhand kept the members elected in Bihar in 2000 until its own election in 2005). */
export function aeAsOf(st: string, y: number): AeHit | null {
  const h = aeHist(st);
  let best: AeHit | null = null;
  for (const x of h) if (x.e[0] <= y) best = x;
  if (!best) return null;
  const r = rangeOf(best.unit, st)!;
  if (y > r[2] && !h.some((x) => x.e[0] > r[2])) return null;
  return best;
}
/** Lok Sabha results over time for today's state st */
export function lsHistory(st: string): (LsHit & { e: ElLs })[] {
  const out: (LsHit & { e: ElLs })[] = [];
  for (const e of lsElections) { const r = lsState(st, e); if (r) out.push({ e, ...r }); }
  return out;
}
/** 2009-2019 seat result on the 2024 constituency outline k (same 2008 delimitation), if matched */
export const pcResult = (y: number, k: number) => elhist?.pcs[String(y)]?.[k] ?? null;
