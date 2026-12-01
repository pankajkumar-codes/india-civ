// Lens registry: every way of colouring the map. State-level choropleths (curated + indicators.json),
// district-level choropleths (Census 2011, NFHS-5), hazard zones, and base maps. Each lens carries its
// group (for the lens picker), legend and a source + vintage caption.
import { stateById, culture, cultureByState, indicators, hazards, sourceFor } from "../core/data";
import type { Indicator, HazardZone } from "../core/types";
import { projectLonLat } from "../core/geo";
import { worldStates, stateIdx, districtIdx, districtInfoAt, COLS, ROWS, N, neighbor, inGrid, cellX, cellY, OX, OY, HW, RS } from "../core/world";
import { ramp, hexToRgb, mix, POLITICAL, HYPSO, HYPSO_BREAKS, type RGB } from "./palette";
import { layerLenses } from "./lens-layers";

export const LENS_GROUPS = ["Base map", "People", "Elections", "Prosperity", "Knowledge", "Health", "Daily life", "Faith & culture", "Hazards", "Land", "Energy", "History"] as const;
export type LensGroup = (typeof LENS_GROUPS)[number];
export interface Legend {
  title: string; kind: "ramp" | "cats"; stops?: string[]; min?: string; max?: string; cats?: { color: string; label: string }[];
  note?: string; source?: string; approx?: boolean; hatch?: boolean; hatchLabel?: string;
  /** value at a position (0..1) on the ramp, formatted: used to label the legend range filter */
  at?: (t: number) => string;
  /** election lenses: year picker (sets app.elYear) */
  years?: { list: number[]; value: number; label: string };
}
export interface LensDef {
  id: string; name: string; short: string; group: LensGroup; desc?: string;
  level: "base" | "state" | "district" | "overlay";
  /** draw terrain glyphs + terrain-style borders (not a choropleth) */
  terrainLike?: boolean;
  base?: "terrain" | "elevation" | "muted";
  stateColor?: (k: number) => RGB | null;
  value?: (k: number) => string;
  /** short text drawn on the map under the state name (defaults to value) */
  label?: (k: number) => string;
  /** per-cell colour (district lenses, hazards): RGB, or null = "no data" hatch, undefined = plain base */
  cellColor?: (i: number) => RGB | null | undefined;
  cellValue?: (i: number) => string;
  overlay?: "hazards" | "military" | "resources";
  stops?: string[];
  source?: string; approx?: boolean;
  /** position of a cell's value on the legend ramp (0..1), for the legend range filter */
  cellT?: (i: number) => number | undefined;
  legend: () => Legend;
}

export const NODATA: RGB = [150, 145, 135];
const sid = (k: number) => worldStates[k - 1]?.id ?? "";
const info = (k: number) => stateById.get(sid(k));
const srcOf = (...needles: string[]) => { const s = sourceFor(...needles); return s ? `${s.source} · ${s.vintage}` : undefined; };
export const fmtN = (v: number, d = 0) => v.toLocaleString("en-IN", { maximumFractionDigits: d });

// ---- political: greedy graph colouring by adjacency ----
export const adjacency: Set<number>[] = Array.from({ length: worldStates.length + 1 }, () => new Set());
const polColor: number[] = [];
{
  const n = worldStates.length;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const a = stateIdx[r * COLS + c]; if (!a) continue;
    for (let k = 0; k < 3; k++) { const [nc, nr] = neighbor(c, r, k); if (!inGrid(nc, nr)) continue; const b = stateIdx[nr * COLS + nc]; if (b && b !== a) { adjacency[a].add(b); adjacency[b].add(a); } }
  }
  const order = Array.from({ length: n }, (_, i) => i + 1).sort((a, b) => adjacency[b].size - adjacency[a].size);
  for (const s of order) {
    const used = new Set([...adjacency[s]].map((t) => polColor[t]).filter((v) => v !== undefined));
    let ci = (s * 5) % POLITICAL.length; for (let t = 0; t < POLITICAL.length && used.has(ci); t++) ci = (ci + 1) % POLITICAL.length;
    polColor[s] = ci;
  }
}
export const politicalColor = (k: number) => hexToRgb(POLITICAL[polColor[k] ?? 0]);

// ---- palettes ----
const GOOD = ["#8c2d2d", "#d0703f", "#e9cf7d", "#7fb86a", "#2c7d6e"];      // low = bad (red) .. high = good (teal)
const BAD = [...GOOD].reverse();
const SEQ: Record<string, string[]> = {
  people: ["#f6edd6", "#f0c98a", "#e3934d", "#c4553a", "#7e2430"],
  gold: ["#3b2f1c", "#7a5a22", "#b8862e", "#e2b847", "#fff1a8"],
  blue: ["#e8e4d0", "#a9cfc4", "#5fae9f", "#2c7fa8", "#1d3f86"],
  purple: ["#f1e6f3", "#d0a8d8", "#a66cb6", "#7a3e93", "#4a1f63"],
  green: ["#efe9c8", "#bcd38a", "#7fb05a", "#3f8541", "#1f5a30"],
  energy: ["#2b2a33", "#5a4b8a", "#c0612b", "#f2a541", "#fff3b0"],
  red: ["#fbe9d6", "#f3b38a", "#e0734f", "#b8392c", "#6e1420"],
  slate: ["#eceae2", "#bcc4cc", "#8796a8", "#566a85", "#2d3e5a"],
};

function rangeOf(vals: number[], log: boolean) {
  const v = vals.filter((x) => isFinite(x) && (!log || x > 0)).sort((a, b) => a - b);
  if (!v.length) return { min: 0, max: 1 };
  // trim extreme outliers (2% each side) so one value doesn't wash out the map
  const q = (p: number) => v[Math.min(v.length - 1, Math.max(0, Math.round(p * (v.length - 1))))];
  return v.length > 40 ? { min: q(0.02), max: q(0.98) } : { min: v[0], max: v[v.length - 1] };
}
export function denormer(min: number, max: number, scale: "lin" | "log" | "sqrt") {
  if (scale === "log" && min > 0) { const a = Math.log(min), b = Math.log(max); return (t: number) => Math.exp(a + t * (b - a)); }
  if (scale === "sqrt") { const a = Math.sqrt(Math.max(0, min)), b = Math.sqrt(Math.max(0, max)); return (t: number) => (a + t * (b - a)) ** 2; }
  return (t: number) => min + t * (max - min);
}
function normer(min: number, max: number, scale: "lin" | "log" | "sqrt") {
  if (scale === "log" && min > 0) { const a = Math.log(min), b = Math.log(max); return (v: number) => (Math.log(Math.max(v, 1e-9)) - a) / (b - a || 1); }
  if (scale === "sqrt") { const a = Math.sqrt(Math.max(0, min)), b = Math.sqrt(Math.max(0, max)); return (v: number) => (Math.sqrt(Math.max(0, v)) - a) / (b - a || 1); }
  return (v: number) => (v - min) / (max - min || 1);
}
const skewScale = (vals: number[]): "lin" | "log" | "sqrt" => {
  const v = vals.filter((x) => isFinite(x)).sort((a, b) => a - b); if (v.length < 3) return "lin";
  const med = v[Math.floor(v.length / 2)], mx = v[v.length - 1];
  return med > 0 && mx / med > 6 ? (v[0] > 0 ? "log" : "sqrt") : "lin";
};

interface StateLensOpts { id: string; name: string; short: string; group: LensGroup; get: (stateId: string) => number | undefined; stops: string[]; fmt: (v: number) => string; scale?: "lin" | "log" | "sqrt" | "auto"; note?: string; source?: string; approx?: boolean; desc?: string; allowZero?: boolean }
function stateLens(o: StateLensOpts): LensDef {
  let cache: { norm: (v: number) => number; min: number; max: number; inv: (t: number) => number } | null = null;
  const ok = (v: number | undefined): v is number => v !== undefined && isFinite(v) && (o.allowZero ? v >= 0 : v > 0);
  const get = (k: number) => { const v = o.get(sid(k)); return ok(v) ? v : undefined; };
  const R = () => {
    if (!cache) {
      const vals = worldStates.map((_, i) => get(i + 1)).filter((x): x is number => x !== undefined);
      const scale = o.scale === "auto" || !o.scale ? skewScale(vals) : o.scale;
      const { min, max } = vals.length ? { min: Math.min(...vals), max: Math.max(...vals) } : { min: 0, max: 1 };
      cache = { norm: normer(min, max, scale), min, max, inv: denormer(min, max, scale) };
    }
    return cache;
  };
  return {
    id: o.id, name: o.name, short: o.short, group: o.group, level: "state", stops: o.stops, source: o.source, approx: o.approx, desc: o.desc,
    stateColor: (k) => { const v = get(k); return v === undefined ? NODATA : ramp(o.stops, R().norm(v)); },
    cellT: (i) => { const k = stateIdx[i]; if (!k) return undefined; const v = get(k); return v === undefined ? undefined : R().norm(v); },
    value: (k) => { const v = get(k); return v === undefined ? "no data" : o.fmt(v); },
    legend: () => { const { min, max, inv } = R(); return { title: o.name, kind: "ramp", stops: o.stops, min: o.fmt(min), max: o.fmt(max), note: o.note, source: o.source, approx: o.approx, at: (t) => o.fmt(inv(t)) }; },
  };
}

// ---- district (cell) lenses ----
type DGet = (k: number) => number | undefined;
interface DistLensOpts { id: string; name: string; short: string; group: LensGroup; get: DGet; stops: string[]; fmt: (v: number) => string; scale?: "lin" | "log" | "sqrt"; source?: string; note?: string; desc?: string }
function districtLens(o: DistLensOpts): LensDef {
  let cache: { norm: (v: number) => number; min: number; max: number; inv: (t: number) => number } | null = null;
  const R = () => {
    if (!cache) {
      const vals: number[] = []; for (let k = 1; k < districtInfoAt.length; k++) { const v = o.get(k); if (v !== undefined && isFinite(v)) vals.push(v); }
      const { min, max } = rangeOf(vals, o.scale === "log"); cache = { norm: normer(min, max, o.scale ?? "lin"), min, max, inv: denormer(min, max, o.scale ?? "lin") };
    }
    return cache;
  };
  const at = (i: number) => { const k = districtIdx[i]; return k ? o.get(k) : undefined; };
  return {
    id: o.id, name: o.name, short: o.short, group: o.group, level: "district", stops: o.stops, source: o.source, desc: o.desc,
    cellColor: (i) => { if (!stateIdx[i]) return undefined; const v = at(i); return v === undefined || !isFinite(v) ? null : ramp(o.stops, R().norm(v)); },
    cellT: (i) => { if (!stateIdx[i]) return undefined; const v = at(i); return v === undefined || !isFinite(v) ? undefined : R().norm(v); },
    cellValue: (i) => { const v = at(i); return v === undefined || !isFinite(v) ? "no data" : o.fmt(v); },
    legend: () => { const { min, max, inv } = R(); return { title: o.name, kind: "ramp", stops: o.stops, min: o.fmt(min), max: o.fmt(max), source: o.source, hatch: true, note: o.note, at: (t) => o.fmt(inv(t)) }; },
  };
}
const c11 = (key: keyof NonNullable<NonNullable<(typeof districtInfoAt)[number]>["census2011"]>): DGet => (k) => {
  const v = districtInfoAt[k]?.census2011?.[key]; return typeof v === "number" ? v : undefined;
};
const nf = (key: string): DGet => (k) => { const v = districtInfoAt[k]?.nfhs5?.[key]; return typeof v === "number" ? v : undefined; };

/** NFHS-5 district indicators: label, unit, direction, lens group */
export const NFHS_META: Record<string, { label: string; short: string; unit: string; good?: boolean; group: LensGroup }> = {
  stunted_u5_pct: { label: "Stunted children under 5", short: "Stunting", unit: "%", good: false, group: "Health" },
  underweight_u5_pct: { label: "Underweight children under 5", short: "Underweight", unit: "%", good: false, group: "Health" },
  wasted_u5_pct: { label: "Wasted children under 5", short: "Wasting", unit: "%", good: false, group: "Health" },
  anaemia_children_6_59m_pct: { label: "Anaemic children (6–59 months)", short: "Child anaemia", unit: "%", good: false, group: "Health" },
  anaemia_women_15_49_pct: { label: "Anaemic women (15–49)", short: "Women's anaemia", unit: "%", good: false, group: "Health" },
  institutional_births_pct: { label: "Institutional births", short: "Inst. births", unit: "%", good: true, group: "Health" },
  full_immunization_12_23m_pct: { label: "Fully immunised children (12–23 months)", short: "Immunisation", unit: "%", good: true, group: "Health" },
  health_insurance_pct: { label: "Households with health insurance", short: "Insurance", unit: "%", good: true, group: "Health" },
  sex_ratio_at_birth: { label: "Sex ratio at birth (last 5 yrs)", short: "SRB", unit: " ♀/1000 ♂", good: true, group: "People" },
  sex_ratio_total: { label: "Sex ratio of population", short: "Sex ratio (NFHS)", unit: " ♀/1000 ♂", good: true, group: "People" },
  child_marriage_women_20_24_pct: { label: "Women 20–24 married before 18", short: "Child marriage", unit: "%", good: false, group: "People" },
  clean_cooking_fuel_pct: { label: "Households using clean cooking fuel", short: "Clean fuel", unit: "%", good: true, group: "Daily life" },
  electricity_pct: { label: "Households with electricity", short: "Electricity", unit: "%", good: true, group: "Daily life" },
  improved_sanitation_pct: { label: "Households with improved sanitation", short: "Sanitation", unit: "%", good: true, group: "Daily life" },
  improved_water_pct: { label: "Households with improved drinking water", short: "Water", unit: "%", good: true, group: "Daily life" },
  women_literate_pct: { label: "Literate women (15–49)", short: "Women literate", unit: "%", good: true, group: "Knowledge" },
  women_10yr_schooling_pct: { label: "Women with 10+ years of schooling", short: "Women 10y school", unit: "%", good: true, group: "Knowledge" },
};
/** Census 2011 district fields shown in panels / tables */
export const CENSUS_META: Record<string, { label: string; unit: string }> = {
  population: { label: "Population", unit: "" }, density: { label: "Density", unit: "/km²" }, literacy: { label: "Literacy", unit: "%" },
  sexRatio: { label: "Sex ratio", unit: " ♀/1000 ♂" }, childSexRatio: { label: "Child sex ratio (0–6)", unit: " ♀/1000 ♂" },
  urbanPct: { label: "Urban", unit: "%" }, scPct: { label: "Scheduled Castes", unit: "%" }, stPct: { label: "Scheduled Tribes", unit: "%" },
  households: { label: "Households", unit: "" }, workersPct: { label: "Workers", unit: "%" },
};
export const RELIGION_COLOR: Record<string, string> = { Hindu: "#e67e22", Muslim: "#27ae60", Christian: "#2980b9", Sikh: "#d4a017", Buddhist: "#c0392b", Jain: "#8e44ad", "Other/not stated": "#95a5a6", Other: "#95a5a6" };

// ---- indicator lenses (state level, one per indicators.json entry) ----
const THEME_GROUP: Record<string, LensGroup> = { economy: "Prosperity", prosperity: "Prosperity", commerce: "Prosperity", energy: "Energy", people: "People", knowledge: "Knowledge", culture: "Faith & culture", land: "Land", military: "History", health: "Health", hazards: "Hazards" };
const ID_GROUP: Record<string, LensGroup> = { clean_cooking_fuel_pct: "Daily life", rural_tap_water_pct: "Daily life", mpce_rural: "Daily life", mpce_urban: "Daily life", women_bank_account_pct: "Daily life", per_capita_electricity_kwh: "Energy", women_internet_use_pct: "Daily life" };
const THEME_STOPS: Record<string, string[]> = { economy: SEQ.gold, prosperity: SEQ.gold, commerce: SEQ.slate, energy: SEQ.energy, people: SEQ.people, knowledge: SEQ.blue, culture: SEQ.purple, land: SEQ.green, military: SEQ.slate, health: SEQ.blue, hazards: SEQ.red };
export const isApprox = (i: Pick<Indicator, "description" | "vintage" | "label">) => /approx/i.test(`${i.description} ${i.vintage} ${i.label}`);
function fmtUnit(v: number, unit: string) {
  const d = Math.abs(v) < 10 ? 1 : 0; const n = fmtN(v, d);
  if (unit === "%" || unit.startsWith("% ")) return n + "%";
  if (unit === "USD bn") return `$${n} bn`;
  if (unit === "count" || unit === "persons") return fmtN(v);
  if (unit.startsWith("₹")) return `${n} ${unit}`;
  return `${n} ${unit}`;
}
export function indicatorFmt(i: Indicator) { return (v: number) => fmtUnit(v, i.unit); }
function indicatorLens(ind: Indicator): LensDef {
  const stops = ind.higherIsBetter === true ? GOOD : ind.higherIsBetter === false ? BAD : THEME_STOPS[ind.theme] ?? SEQ.slate;
  const counts = ind.unit === "count";
  return stateLens({
    id: "ind:" + ind.id, name: ind.label, short: ind.label, group: ID_GROUP[ind.id] ?? THEME_GROUP[ind.theme] ?? "Prosperity",
    get: (s) => ind.values[s], stops, fmt: indicatorFmt(ind), scale: counts ? "sqrt" : "auto", allowZero: true,
    source: `${ind.source} · ${ind.vintage}`, approx: isApprox(ind), desc: ind.description,
  });
}

// ---- hazards ----
export const HAZARD_KINDS = ["earthquake", "cyclone", "flood", "drought", "landslide", "heatwave"] as const;
export const HAZARD_STOPS: Record<string, string[]> = {
  earthquake: ["#f7e7c6", "#e8b77a", "#d0783f", "#a8402a", "#6a1a18"], cyclone: ["#eee6f5", "#c9b2e0", "#9a77c4", "#6a46a0", "#3c2268"],
  flood: ["#e3eff7", "#a9cde6", "#5fa0d0", "#2c6aa8", "#173f78"], drought: ["#fbf3cf", "#f2d885", "#e3a845", "#c0702a", "#874016"],
  landslide: ["#ecebd8", "#c9c08a", "#9c8e55", "#6e5d36", "#463720"], heatwave: ["#fde9d9", "#f8b98d", "#f07c4d", "#d03f2a", "#8c1a16"],
  all: ["#f6ead2", "#efc07e", "#df8a4a", "#b84b32", "#6e1d1d"],
};
export const HAZARD_COLOR: Record<string, string> = { earthquake: "#a8402a", cyclone: "#6a46a0", flood: "#2c6aa8", drought: "#c0702a", landslide: "#6e5d36", heatwave: "#d03f2a", tsunami: "#1f6f8b", "industrial": "#555" };
const hzCache = new Map<string, { sev: Uint8Array; zone: Int16Array }>();
function inPolyXY(x: number, y: number, pts: [number, number][]) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; }
  return c;
}
export const zoneXY = new Map<string, [number, number][]>();
export function hazardZonePts(z: HazardZone) { let p = zoneXY.get(z.id); if (!p) { p = z.polygon.map(([lon, lat]) => projectLonLat(lon, lat)); zoneXY.set(z.id, p); } return p; }
/** per-cell max severity (and zone index into hazards.zones) for one hazard kind or "all" */
export function hazardGrid(kind: string) {
  let g = hzCache.get(kind); if (g) return g;
  const sev = new Uint8Array(N), zone = new Int16Array(N).fill(-1);
  hazards.zones.forEach((z, zi) => {
    if (kind !== "all" && z.kind !== kind) return;
    const pts = hazardZonePts(z);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const r0 = Math.max(0, Math.floor((y0 - OY) / RS)), r1 = Math.min(ROWS - 1, Math.ceil((y1 - OY) / RS));
    const c0 = Math.max(0, Math.floor((x0 - OX) / HW) - 1), c1 = Math.min(COLS - 1, Math.ceil((x1 - OX) / HW) + 1);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * COLS + c; if (!stateIdx[i] || z.severity <= sev[i]) continue;
      if (inPolyXY(cellX(c, r), cellY(r), pts)) { sev[i] = z.severity; zone[i] = zi; }
    }
  });
  g = { sev, zone }; hzCache.set(kind, g); return g;
}
/** all zones (any kind) containing cell i */
export function zonesAtCell(i: number): HazardZone[] {
  const c = i % COLS, r = (i / COLS) | 0, x = cellX(c, r), y = cellY(r);
  return hazards.zones.filter((z) => inPolyXY(x, y, hazardZonePts(z))).sort((a, b) => b.severity - a.severity);
}
function hazardLens(kind: string): LensDef {
  const stops = HAZARD_STOPS[kind] ?? HAZARD_STOPS.all;
  const nm = kind === "all" ? "All natural hazards" : `${kind[0].toUpperCase()}${kind.slice(1)} hazard`;
  const zs = srcOf("hazards.json: zones");
  return {
    id: "hz:" + kind, name: nm, short: kind === "all" ? "Hazards" : nm.replace(" hazard", ""), group: "Hazards", level: "overlay", overlay: "hazards", stops, source: zs,
    desc: "Zones of elevated natural-hazard risk (simplified from official hazard atlases); circles mark notable disasters.",
    cellColor: (i) => { if (!stateIdx[i]) return undefined; const s = hazardGrid(kind).sev[i]; return s ? ramp(stops, (s - 1) / 4) : mix(NODATA, [235, 230, 215], 0.6); },
    cellValue: (i) => { const g = hazardGrid(kind); const z = g.zone[i] >= 0 ? hazards.zones[g.zone[i]] : null; return z ? `${z.label} (severity ${z.severity}/5)` : "low / not zoned"; },
    legend: () => ({ title: nm, kind: "ramp", stops, min: "lower", max: "severe", source: zs, note: "Circles: notable disasters (size = deaths). Click one for details." }),
  };
}

// ---- language helpers ----
export const baseLanguage = (n: string) => n.replace(/\s*\(.*?\)\s*/g, " ").trim();
export function primaryLanguage(stateId: string): string | undefined {
  const n = cultureByState.get(stateId)?.languagesSpoken?.[0]?.name ?? stateById.get(stateId)?.languages?.[0];
  return n ? baseLanguage(n) : undefined;
}
const LANG_FALLBACK = ["#e67e22", "#16a085", "#c0392b", "#2980b9", "#8e44ad", "#27ae60", "#d35400", "#f1c40f", "#1abc9c", "#9b59b6", "#e74c3c", "#3498db", "#7f8c8d", "#a0522d"];
export function languageColor(name: string): string {
  name = baseLanguage(name);
  const l = culture.languages.find((x) => baseLanguage(x.name).toLowerCase() === name.toLowerCase());
  if (l?.color) return l.color;
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0; return LANG_FALLBACK[Math.abs(h) % LANG_FALLBACK.length];
}

// ---- the registry ----
const TERRAIN_CATS = [["#7aa646", "Grassland"], ["#b3ab5e", "Plains"], ["#a4b04e", "Farmland"], ["#e0c486", "Desert"], ["#4b7a37", "Forest"], ["#2d6630", "Jungle"],
  ["#4c7c62", "Mangrove"], ["#93945a", "Hills"], ["#8b8072", "Mountains"], ["#e9eef2", "Snow"], ["#b9a083", "Cold desert"], ["#e7e2d4", "Salt flat"]].map(([color, label]) => ({ color, label }));
const SRC = {
  terrain: srcOf("Terrain classes"), elev: srcOf("Elevation"), states: srcOf("State and UT boundaries"), census: srcOf("State population, literacy"),
  popEst: srcOf("State population projections"), gsdp: srcOf("State GSDP"), rain: srcOf("State rainfall"), lang: srcOf("Languages"),
  dCensus: srcOf("District population"), dRel: srcOf("District religion"), dNfhs: srcOf("District health"), mil: srcOf("military.json"), res: srcOf("Resources ("),
};

function buildLenses(): LensDef[] {
  const L: LensDef[] = [
    { id: "political", name: "Political map", short: "Map", group: "Base map", level: "base", stateColor: politicalColor, source: SRC.states, desc: "States and union territories, each in its own colour.",
      legend: () => ({ title: "Political map", kind: "cats", cats: [], note: `${worldStates.length} states & union territories. Click a state to open its panel.`, source: SRC.states }) },
    { id: "terrain", name: "Terrain", short: "Terrain", group: "Base map", level: "base", terrainLike: true, base: "terrain", stops: ["#7aa646", "#b3ab5e", "#e0c486", "#4b7a37", "#8b8072", "#e9eef2"], source: SRC.terrain,
      desc: "Grassland, farmland, desert, forest, hills and mountains derived from elevation and climate.",
      legend: () => ({ title: "Terrain", kind: "cats", cats: TERRAIN_CATS, note: "Gold line: international border · dashed: state borders · thin: district borders", source: SRC.terrain }) },
    { id: "elevation", name: "Elevation", short: "Elevation", group: "Base map", level: "base", terrainLike: true, base: "elevation", stops: HYPSO, source: SRC.elev, desc: "Height above sea level, hypsometric tints.",
      legend: () => ({ title: "Elevation (m)", kind: "ramp", stops: HYPSO, min: "0", max: `${HYPSO_BREAKS[HYPSO_BREAKS.length - 1]}+`, source: SRC.elev }) },
    { id: "resources", name: "Resources", short: "Resources", group: "Base map", level: "overlay", terrainLike: true, base: "muted", overlay: "resources", stops: ["#5a5048", "#d4a017", "#c0392b", "#2c7fa8"], source: SRC.res,
      desc: "Strategic, luxury and bonus resources shown at every zoom over a muted map.",
      legend: () => ({ title: "Resources", kind: "cats", cats: [{ color: "#c0392b", label: "Strategic (coal, iron, oil…)" }, { color: "#d4a017", label: "Luxury (tea, spices, gems…)" }, { color: "#6aa84f", label: "Bonus (rice, wheat, fish…)" }], source: SRC.res }) },
    stateLens({ id: "population", name: "Population density", short: "Population", group: "People", get: (s) => { const x = stateById.get(s); return x && x.areaKm2 ? (x.populationProj2025 || x.population) / x.areaKm2 : undefined; },
      stops: SEQ.people, fmt: (v) => `${fmtN(v)}/km²`, scale: "log", note: "Circles on cities scale with population", source: SRC.popEst ?? SRC.census, desc: "People per km², 2025 projections." }),
    stateLens({ id: "gdp", name: "Income per person (GSDP per capita)", short: "Income", group: "Prosperity", get: (s) => stateById.get(s)?.perCapitaUsd, stops: SEQ.gold, fmt: (v) => `$${fmtN(v)}`, scale: "log",
      note: "Gold coin stacks on cities scale with gold yield", source: SRC.gsdp, approx: true, desc: "Nominal GSDP per person in US dollars." }),
    stateLens({ id: "literacy", name: "Literacy (2011)", short: "Literacy", group: "Knowledge", get: (s) => stateById.get(s)?.literacy, stops: GOOD, fmt: (v) => `${fmtN(v, 1)}%`, source: SRC.census, desc: "Share of people aged 7+ who can read and write." }),
    stateLens({ id: "rainfall", name: "Normal annual rainfall", short: "Rainfall", group: "Land", get: (s) => stateById.get(s)?.rainfallMm, stops: SEQ.blue, fmt: (v) => `${fmtN(v)} mm`, scale: "log", source: SRC.rain, desc: "Long-term normal rainfall." }),
    { id: "language", name: "Primary language", short: "Language", group: "Faith & culture", level: "state", source: SRC.lang, desc: "The most widely spoken language in each state.",
      stateColor: (k) => { const l = primaryLanguage(sid(k)); return l ? hexToRgb(languageColor(l)) : NODATA; }, value: (k) => primaryLanguage(sid(k)) ?? "no data",
      stops: ["#e67e22", "#16a085", "#c0392b", "#2980b9", "#8e44ad"],
      legend: () => {
        const seen = new Map<string, string>();
        for (const w of worldStates) { const l = primaryLanguage(w.id); if (l && !seen.has(l)) seen.set(l, languageColor(l)); }
        return { title: "Primary language", kind: "cats", cats: [...seen].sort().map(([label, color]) => ({ label, color })), source: SRC.lang };
      } },
    // district census lenses
    districtLens({ id: "d:density", name: "Population density by district", short: "Density (district)", group: "People", get: c11("density"), stops: SEQ.people, fmt: (v) => `${fmtN(v)}/km²`, scale: "log", source: SRC.dCensus, desc: "Census 2011 persons per km², district by district." }),
    districtLens({ id: "d:population", name: "Population by district", short: "Population (district)", group: "People", get: c11("population"), stops: SEQ.people, fmt: (v) => (v >= 1e6 ? `${fmtN(v / 1e6, 2)} mn` : fmtN(v)), scale: "log", source: SRC.dCensus }),
    districtLens({ id: "d:literacy", name: "Literacy by district", short: "Literacy (district)", group: "Knowledge", get: c11("literacy"), stops: GOOD, fmt: (v) => `${fmtN(v, 1)}%`, source: SRC.dCensus, desc: "Census 2011 literacy, aged 7+." }),
    districtLens({ id: "d:sexratio", name: "Sex ratio by district", short: "Sex ratio (district)", group: "People", get: c11("sexRatio"), stops: GOOD, fmt: (v) => `${fmtN(v)} ♀/1000 ♂`, source: SRC.dCensus }),
    districtLens({ id: "d:childsex", name: "Child sex ratio (0–6) by district", short: "Child sex ratio", group: "People", get: c11("childSexRatio"), stops: GOOD, fmt: (v) => `${fmtN(v)} ♀/1000 ♂`, source: SRC.dCensus }),
    districtLens({ id: "d:urban", name: "Urban population by district", short: "Urban % (district)", group: "People", get: c11("urbanPct"), stops: SEQ.slate, fmt: (v) => `${fmtN(v, 1)}%`, scale: "sqrt", source: SRC.dCensus }),
    districtLens({ id: "d:st", name: "Scheduled Tribes share by district", short: "ST share", group: "People", get: c11("stPct"), stops: SEQ.green, fmt: (v) => `${fmtN(v, 1)}%`, scale: "sqrt", source: SRC.dCensus }),
    districtLens({ id: "d:sc", name: "Scheduled Castes share by district", short: "SC share", group: "People", get: c11("scPct"), stops: SEQ.purple, fmt: (v) => `${fmtN(v, 1)}%`, source: SRC.dCensus }),
    districtLens({ id: "d:households", name: "Households by district", short: "Households", group: "Daily life", get: c11("households"), stops: SEQ.people, fmt: (v) => (v >= 1e6 ? `${fmtN(v / 1e6, 2)} mn` : fmtN(v)), scale: "log", source: SRC.dCensus }),
    districtLens({ id: "d:area", name: "District area", short: "Area (district)", group: "Land", get: (k) => { const v = districtInfoAt[k]?.areaKm2; return typeof v === "number" && v > 0 ? v : undefined; }, stops: SEQ.green, fmt: (v) => `${fmtN(v)} km²`, scale: "log", source: SRC.dCensus, desc: "Geographic area of each district (km²)." }),
    districtLens({ id: "d:workers", name: "Workers share by district", short: "Workers %", group: "Prosperity", get: c11("workersPct"), stops: SEQ.gold, fmt: (v) => `${fmtN(v, 1)}%`, source: SRC.dCensus }),
    {
      id: "d:religion", name: "Largest religion by district", short: "Religion", group: "Faith & culture", level: "district", source: SRC.dRel, desc: "The religion with the largest share in each district (Census 2011); shade = size of that share.",
      stops: ["#e67e22", "#27ae60", "#2980b9", "#d4a017", "#c0392b"],
      cellColor: (i) => { if (!stateIdx[i]) return undefined; const r = districtInfoAt[districtIdx[i]]?.census2011?.religion; if (!r) return null; const [top, v] = Object.entries(r).sort((a, b) => b[1] - a[1])[0] ?? []; if (!top) return null; return mix([245, 240, 228], hexToRgb(RELIGION_COLOR[top] ?? "#888"), 0.35 + 0.65 * Math.min(1, (v - 30) / 60)); },
      cellValue: (i) => { const r = districtInfoAt[districtIdx[i]]?.census2011?.religion; if (!r) return "no data"; const [top, v] = Object.entries(r).sort((a, b) => b[1] - a[1])[0] ?? []; if (!top) return "no data"; return `${top} ${fmtN(v, 1)}%`; },
      legend: () => ({ title: "Largest religion (district)", kind: "cats", cats: ["Hindu", "Muslim", "Christian", "Sikh", "Buddhist"].map((l) => ({ label: l, color: RELIGION_COLOR[l] })), note: "Deeper shade = larger majority", source: SRC.dRel, hatch: true }),
    },
  ];
  for (const [key, m] of Object.entries(NFHS_META)) {
    const isRatio = m.unit.includes("1000");
    L.push(districtLens({ id: "nf:" + key, name: `${m.label} (district)`, short: m.short, group: m.group, get: nf(key), stops: m.good === false ? BAD : GOOD,
      fmt: (v) => (isRatio ? `${fmtN(v)}${m.unit}` : `${fmtN(v, 1)}%`), source: SRC.dNfhs, desc: `NFHS-5 district factsheet indicator.`, note: "NFHS-5 covers 707 districts as they stood in 2019-21" }));
  }
  L.push(...layerLenses());
  for (const ind of indicators) if (ind.level === "state") L.push(indicatorLens(ind));
  for (const k of ["all", ...HAZARD_KINDS]) L.push(hazardLens(k));
  L.push({ id: "military", name: "Defence establishments", short: "Defence", group: "History", level: "overlay", overlay: "military", base: "muted", terrainLike: true, source: SRC.mil,
    stops: ["#4b5320", "#1f3a68", "#5b7fb0", "#7a1f1a"], desc: "Publicly known commands, academies, bases and defence industry.",
    legend: () => ({ title: "Defence establishments", kind: "cats", cats: [["#4b5320", "Army"], ["#1f3a68", "Navy"], ["#5b7fb0", "Air Force"], ["#7a1f1a", "Joint / tri-service"], ["#b07a2a", "Coast Guard / paramilitary"], ["#555a66", "Industry & research"]].map(([color, label]) => ({ color, label })), source: SRC.mil, note: "Only publicly listed HQs, academies, cantonments and PSUs." }) });
  return L;
}
export const LENSES: LensDef[] = buildLenses();
const byId = new Map(LENSES.map((l) => [l.id, l]));
/** aliases used by the Advisors module: dist:<censusKey>, dist:nfhs:<key> */
const DIST_ALIAS: Record<string, string> = { population: "d:population", density: "d:density", literacy: "d:literacy", sexRatio: "d:sexratio", childSexRatio: "d:childsex",
  urbanPct: "d:urban", scPct: "d:sc", stPct: "d:st", workersPct: "d:workers", households: "d:households", areaKm2: "d:area", religion: "d:religion" };
export function resolveLensId(id: string): string {
  if (byId.has(id)) return id;
  if (id.startsWith("dist:nfhs:")) return "nf:" + id.slice(10);
  if (id.startsWith("dist:")) return DIST_ALIAS[id.slice(5)] ?? id;
  if (id.startsWith("nfhs:")) return "nf:" + id.slice(5);
  return id;
}
export const lensById = (id: string) => byId.get(resolveLensId(id)) ?? byId.get("terrain")!;
export const hasLens = (id: string) => byId.has(resolveLensId(id));
/** quick-bar favourites */
export const QUICK_LENSES = ["resources", "political", "terrain", "population", "gdp", "literacy"];
