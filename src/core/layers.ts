// Accessors for the data layers in elections.json, monsoon.json and layers.json (built by pipeline/build_*.py).
// Census-2011 and IMD values fall back to the parent district (districts.json `parent`) for districts formed later.
import { elections, monsoon, layers, districtById, onDetailsLoaded } from "./data";
import { stateIdx, N } from "./world";
import type { PcRow } from "./types";

// ---- Lok Sabha 2024 ----
// (the web build gets the constituencies and their cells after the map appears, #75: buildPcs runs again then)
/** per-cell parliamentary constituency: -1 none, else index into elections.pcs */
export const pcIdx = new Int16Array(N).fill(-1);
/** the 2024 election lenses exist when the file loaded (their names and party list come from its startup part) */
export const hasPcs = !!elections;
export interface Pc { i: number; state: string; no: number; name: string; winner: string; party: number; share: number | null; margin: number | null; marginPct: number | null; runner: number | null; total: number; unopposed: boolean; approx: boolean }
const approxSet = new Set(elections?.approx ?? []);
const pcOf = (r: PcRow, i: number): Pc => ({ i, state: r[0], no: r[1], name: r[2], winner: r[3], party: r[4], share: r[5], margin: r[6], marginPct: r[7], runner: r[8], total: r[9], unopposed: !!r[10], approx: approxSet.has(i) });
export let pcs: Pc[] = [];
function buildPcs() {
  pcs = (elections?.pcs ?? []).map(pcOf);
  pcIdx.fill(-1);
  const runs = elections?.cells ?? []; let r = 0, left = runs.length ? runs[1] : 0;
  for (let i = 0; i < N && r < runs.length; i++) {
    if (!stateIdx[i]) continue;
    pcIdx[i] = runs[r] - 1;
    if (--left === 0) { r += 2; left = runs[r + 1] ?? 0; }
  }
}
buildPcs();
onDetailsLoaded(buildPcs);
export const parties = (elections?.parties ?? []).map(([short, name, color, seats]) => ({ short, name, color, seats }));
export const pcAtCell = (i: number): Pc | undefined => { const k = pcIdx[i]; return k >= 0 ? pcs[k] : undefined; };
/** seats won per party in a state (or all India when state is omitted), largest first */
export function seatsBy(state?: string): { party: number; seats: number }[] {
  const m = new Map<number, number>();
  for (const p of pcs) if (!state || p.state === state) m.set(p.party, (m.get(p.party) ?? 0) + 1);
  return [...m].map(([party, seats]) => ({ party, seats })).sort((a, b) => b.seats - a.seats || a.party - b.party);
}
/** constituencies covering a district's hexes (with hex counts) */
export function pcsInCells(cells: number[]): { pc: Pc; n: number }[] {
  const m = new Map<number, number>();
  for (const i of cells) { const k = pcIdx[i]; if (k >= 0) m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m].map(([k, n]) => ({ pc: pcs[k], n })).sort((a, b) => b.n - a.n);
}

// ---- parent fallback ----
function withParent<T>(id: string, get: (id: string) => T | undefined): { v: T; from?: string } | undefined {
  const seen = new Set<string>(); let cur: string | undefined = id;
  while (cur && !seen.has(cur)) {
    const v = get(cur); if (v !== undefined) return cur === id ? { v } : { v, from: cur };
    seen.add(cur); cur = districtById.get(cur)?.parent;
  }
  return undefined;
}

// ---- monsoon ----
export const monsoonInfo = monsoon ? { season: monsoon.season, start: monsoon.periodStart, end: monsoon.periodEnd } : null;
export const monsoonAt = (id: string) => withParent(id, (x) => monsoon?.d?.[x]);
export const monsoonState = (st: string) => monsoon?.s?.[st];

// ---- PM2.5 ----
export const pm25Info = layers.pm25 ? { year: layers.pm25.year } : null;
export const pm25At = (id: string) => layers.pm25?.d?.[id];
export const pm25State = (st: string) => layers.pm25?.s?.[st];

// ---- groundwater (CGWB 2025; districts CGWB does not list fall back to their parent) ----
export const groundwaterInfo = layers.groundwater ? { year: layers.groundwater.year } : null;
export const groundwaterAt = (id: string) => withParent(id, (x) => layers.groundwater?.d?.[x]);
export const groundwaterState = (st: string) => layers.groundwater?.s?.[st];
/** CGWB's categories for the stage of extraction */
export const gwCategory = (v: number) => (v > 100 ? "over-exploited" : v > 90 ? "critical" : v > 70 ? "semi-critical" : "safe");

// ---- migration (Census 2011; post-2011 districts show their 2011 parent) ----
export const migrationInfo = layers.migration ? { year: layers.migration.year, check: layers.migration.check ?? "" } : null;
export const migrationAt = (id: string) => withParent(id, (x) => layers.migration?.d?.[x]);
export const migrationState = (st: string) => layers.migration?.s?.[st];

// ---- crops (no parent fallback: a parent's tonnes would double count) ----
export const cropsInfo = layers.crops ? { year: layers.crops.year } : null;
export function cropsAt(id: string) { const v = layers.crops?.d?.[id]; return v ? { foodgrain: v[0], rice: v[1], wheat: v[2], pulses: v[3] } : undefined; }
export function cropsState(st: string) {
  if (!layers.crops) return undefined; let fg = 0, rice = 0, wheat = 0, n = 0;
  for (const [id, v] of Object.entries(layers.crops.d ?? {})) if (districtById.get(id)?.state === st) { fg += v[0]; rice += v[1]; wheat += v[2]; n++; }
  return n ? { foodgrain: fg, rice, wheat, districts: n } : undefined;
}

// ---- mother tongue ----
export const mtLangs = layers.motherTongue?.langs ?? [];
export function motherTongueAt(id: string) {
  const r = withParent(id, (x) => layers.motherTongue?.d?.[x]); if (!r) return undefined;
  const [a, sa, b, sb] = r.v;
  return { top: mtLangs[a], share: sa, second: b >= 0 ? mtLangs[b] : undefined, share2: sb, from: r.from };
}

// ---- digital (state) ----
export function digitalState(st: string) {
  const v = layers.digital?.s?.[st]; if (!v) return undefined;
  return { womenInternet: v[0] ?? undefined, menInternet: v[1] ?? undefined, womenBank: v[2] ?? undefined, womenMobile: v[3] ?? undefined };
}
