// Accessors for data/elhist.json: every Lok Sabha (1951-2024) and state assembly election since 1951 (ECI statistical reports).
// Results are kept per state *as it was then* (Bombay, Madras, PEPSU, undivided Andhra Pradesh, ...); `units` says which of
// today's states each one is drawn on, and for which years.
import { elhist } from "./data";
import type { ElAe, ElLs, ElSeatRow } from "./types";

export const ehParties = (elhist?.parties ?? []).map(([code, name, color, family]) => ({ code, name, color, family }));
export const ehInfo = elhist ? { source: elhist.source, url: elhist.url, noData: elhist.noData } : null;
export const lsElections: ElLs[] = elhist?.ls ?? [];
export const lsYears = lsElections.map((e) => e.y);
export const aeYears = [...new Set(Object.values(elhist?.ae ?? {}).flatMap((l) => l.map((e) => e[0])))].sort((a, b) => a - b);
export const ehLatest = Math.max(lsYears[lsYears.length - 1] ?? 0, aeYears[aeYears.length - 1] ?? 0);
const units = elhist?.units ?? {};

/** latest year in `list` on or before y (the first one if y is earlier than all) */
export function snapYear(list: number[], y: number): number {
  let r = list[0] ?? y;
  for (const v of list) if (v <= y) r = v;
  return r;
}
export const lsAt = (y: number): ElLs | undefined => { const s = snapYear(lsYears, y); return lsElections.find((e) => e.y === s); };

/** does historical unit u cover today's state st in year y? (own = st is the unit's main state) */
function covers(u: string, st: string, y: number): { own: boolean } | null {
  const r = units[u]; if (!r) return null;
  const i = r.findIndex(([s, a, b]) => s === st && a <= y && y <= b);
  return i < 0 ? null : { own: i === 0 };
}

/** Lok Sabha result for today's state st in election e: the then-state's party rows */
export function lsState(st: string, e: ElLs): { unit: string; rows: ElSeatRow[]; seats: number } | null {
  let best: { unit: string; own: boolean } | null = null;
  for (const u of Object.keys(e.u)) { const c = covers(u, st, e.y); if (c && (!best || (c.own && !best.own))) best = { unit: u, own: c.own }; }
  if (!best) return null;
  const rows = e.u[best.unit];
  return { unit: best.unit, rows, seats: rows.reduce((a, r) => a + r[1], 0) };
}

export interface AeHit { unit: string; e: ElAe }
/** every assembly election that covered today's state st, oldest first */
export function aeHistory(st: string): AeHit[] {
  const out: AeHit[] = [];
  for (const [u, list] of Object.entries(elhist?.ae ?? {})) for (const e of list) if (covers(u, st, e[0])) out.push({ unit: u, e });
  return out.sort((a, b) => a.e[0] - b.e[0] || (covers(b.unit, st, b.e[0])!.own ? 1 : 0) - (covers(a.unit, st, a.e[0])!.own ? 1 : 0));
}
/** the most recent assembly election held on or before year y that covered today's state st */
export function aeAsOf(st: string, y: number): AeHit | null {
  const h = aeHistory(st).filter((x) => x.e[0] <= y);
  if (!h.length) return null;
  const top = h[h.length - 1].e[0];
  const same = h.filter((x) => x.e[0] === top);
  return same.find((x) => covers(x.unit, st, top)!.own) ?? same[0];
}
/** Lok Sabha results over time for today's state st */
export function lsHistory(st: string): { e: ElLs; unit: string; rows: ElSeatRow[]; seats: number }[] {
  const out: { e: ElLs; unit: string; rows: ElSeatRow[]; seats: number }[] = [];
  for (const e of lsElections) { const r = lsState(st, e); if (r) out.push({ e, ...r }); }
  return out;
}
/** 2009-2019 seat result on the 2024 constituency outline k (same 2008 delimitation), if matched */
export const pcResult = (y: number, k: number) => elhist?.pcs[String(y)]?.[k] ?? null;
