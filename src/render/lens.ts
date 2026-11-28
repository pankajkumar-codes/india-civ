// Lens colouring: per-state value -> colour, legends.
import type { LensId } from "../core/types";
import { stateById, culture, cultureByState } from "../core/data";
import { worldStates, stateIdx, COLS, ROWS, neighbor, inGrid } from "../core/world";
import { ramp, hexToRgb, POLITICAL, HYPSO, HYPSO_BREAKS, type RGB } from "./palette";

export interface Legend { title: string; kind: "ramp" | "cats"; stops?: string[]; min?: string; max?: string; cats?: { color: string; label: string }[]; note?: string }
export interface LensDef { id: LensId; name: string; short: string; stateColor?: (k: number) => RGB | null; value?: (k: number) => string; legend: () => Legend }

export const NODATA: RGB = [150, 145, 135];
const sid = (k: number) => worldStates[k - 1]?.id ?? "";
const info = (k: number) => stateById.get(sid(k));

// political: greedy graph colouring by adjacency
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
const fmtN = (v: number, d = 0) => v.toLocaleString("en-IN", { maximumFractionDigits: d });
function valueLens(id: LensId, name: string, short: string, get: (k: number) => number | undefined, stops: string[], fmt: (v: number) => string, log = false, note?: string): LensDef {
  let cache: { min: number; max: number } | null = null;
  const range = () => {
    if (!cache) { const v = worldStates.map((_, i) => get(i + 1)).filter((x): x is number => x !== undefined && x > 0); cache = { min: v.length ? Math.min(...v) : 0, max: v.length ? Math.max(...v) : 1 }; }
    return cache;
  };
  const norm = (v: number) => { const { min, max } = range(); if (log && min > 0) return (Math.log(v) - Math.log(min)) / (Math.log(max) - Math.log(min) || 1); return (v - min) / (max - min || 1); };
  return {
    id, name, short,
    stateColor: (k) => { const v = get(k); return v === undefined || !(v > 0) ? NODATA : ramp(stops, norm(v)); },
    value: (k) => { const v = get(k); return v === undefined || !(v > 0) ? "no data" : fmt(v); },
    legend: () => { const { min, max } = range(); return { title: name, kind: "ramp", stops, min: fmt(min), max: fmt(max), note }; },
  };
}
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

export const LENSES: LensDef[] = [
  { id: "terrain", name: "Terrain", short: "Terrain", legend: () => ({ title: "Terrain", kind: "cats", cats: [
    ["#7aa646", "Grassland"], ["#b3ab5e", "Plains"], ["#a4b04e", "Farmland"], ["#e0c486", "Desert"], ["#4b7a37", "Forest"], ["#2d6630", "Jungle"],
    ["#4c7c62", "Mangrove"], ["#93945a", "Hills"], ["#8b8072", "Mountains"], ["#e9eef2", "Snow"], ["#b9a083", "Cold desert"], ["#e7e2d4", "Salt flat"],
  ].map(([color, label]) => ({ color, label })) }) },
  { id: "political", name: "Political", short: "Political", stateColor: politicalColor,
    legend: () => ({ title: "Political", kind: "cats", cats: [], note: `${worldStates.length} states & union territories. Click a state to open its panel.` }) },
  valueLens("population", "Population density", "Population", (k) => { const s = info(k); return s && s.areaKm2 ? (s.populationEst2024 || s.population) / s.areaKm2 : undefined; },
    ["#f6edd6", "#f0c98a", "#e3934d", "#c4553a", "#7e2430"], (v) => `${fmtN(v)}/km²`, true, "Circles on cities scale with population"),
  valueLens("gdp", "GDP per capita", "GDP", (k) => info(k)?.perCapitaUsd, ["#3b2f1c", "#7a5a22", "#b8862e", "#e2b847", "#fff1a8"], (v) => `$${fmtN(v)}`, true, "Gold coin stacks on cities scale with gold yield"),
  valueLens("literacy", "Literacy (2011)", "Literacy", (k) => info(k)?.literacy, ["#7a2f3a", "#c9744a", "#e8d48a", "#6fb28a", "#2c6e8e"], (v) => `${fmtN(v, 1)}%`),
  valueLens("rainfall", "Normal annual rainfall", "Rainfall", (k) => info(k)?.rainfallMm, ["#e8d6a6", "#b5d38c", "#5fae8f", "#2c7fa8", "#1d3f86"], (v) => `${fmtN(v)} mm`, true),
  { id: "language", name: "Primary language", short: "Language", stateColor: (k) => { const l = primaryLanguage(sid(k)); return l ? hexToRgb(languageColor(l)) : NODATA; },
    value: (k) => primaryLanguage(sid(k)) ?? "no data",
    legend: () => {
      const seen = new Map<string, string>();
      for (const w of worldStates) { const l = primaryLanguage(w.id); if (l && !seen.has(l)) seen.set(l, languageColor(l)); }
      return { title: "Primary language", kind: "cats", cats: [...seen].sort().map(([label, color]) => ({ label, color })) };
    } },
  { id: "elevation", name: "Elevation", short: "Elevation", legend: () => ({ title: "Elevation (m)", kind: "ramp", stops: HYPSO, min: "0", max: `${HYPSO_BREAKS[HYPSO_BREAKS.length - 1]}+` }) },
];
export const lensById = (id: LensId) => LENSES.find((l) => l.id === id) ?? LENSES[0];
