// Data access for the Council dashboards. Reuses core/data exports; loads the advisor-layer JSON directly.
import type { Indicator, Breakdown, MilitarySite, HazardZone, HazardEvent, FreightFlow, Traffic, DistrictInfo, SourceInfo, StateInfo, City } from "../../core/types";
import * as D from "../../core/data";
import { states, cities, culture, nature, wonders, resources, infra, stateById, cityById } from "../../core/data";
import { stateIdAtLL } from "../../core/world";

// core/data is filled by initData() before the app (and this lazily loaded module) is imported.
export const indicators: Indicator[] = D.indicators;
export const breakdowns: Breakdown[] = D.breakdowns.filter((b) => b && b.id && b.values);
export const military: MilitarySite[] = D.military;
export const hazardZones: HazardZone[] = D.hazards.zones;
export const hazardEvents: HazardEvent[] = [...D.hazards.events].filter((e) => typeof e.year === "number").sort((a, b) => a.year - b.year);
export const freight: FreightFlow[] = D.commerce.freight;
export const traffic: Traffic[] = D.commerce.traffic;
export const districts: DistrictInfo[] = D.districts;
export const sources: SourceInfo[] = D.sources;

export { states, cities, culture, nature, wonders, resources, infra, stateById, cityById };
export const indById = new Map(indicators.map((i) => [i.id, i]));
export const bdById = new Map(breakdowns.map((b) => [b.id, b]));
export const districtById = new Map(districts.map((d) => [d.id, d]));

export const stateName = (id: string) => stateById.get(id)?.name ?? (id === "IN" ? "India" : id);
/** Short label for charts (long names abbreviated). */
export function stateShort(id: string): string {
  const n = stateName(id);
  const map: Record<string, string> = {
    "Andaman and Nicobar Islands": "Andaman & Nicobar", "Dadra and Nagar Haveli and Daman and Diu": "Dadra-NH & Daman-Diu",
    "Jammu and Kashmir": "Jammu & Kashmir",
  };
  return map[n] ?? n;
}

export const isApprox = (i: { description?: string; vintage?: string; source?: string }) =>
  /approx|≈|estimat/i.test(`${i.description ?? ""} ${i.vintage ?? ""}`);

/** Entries of an indicator for real states only, sorted descending. */
export function rankInd(id: string, asc = false): { id: string; v: number }[] {
  const i = indById.get(id);
  if (!i) return [];
  return Object.entries(i.values)
    .filter(([k, v]) => k !== "IN" && typeof v === "number" && isFinite(v))
    .map(([k, v]) => ({ id: k, v }))
    .sort((a, b) => (asc ? a.v - b.v : b.v - a.v));
}

/** Parse a national figure like "India 74.0%" or "India ≈ 45.9 GW" out of an indicator description. */
export function nationalFromDesc(i: Indicator | undefined): number | undefined {
  if (!i) return undefined;
  if (typeof i.values.IN === "number") return i.values.IN;
  const m = i.description.match(/India\s*(?:≈|=|:)?\s*([\d.,]+)\s*(lakh|GW|crore)?/);
  if (!m) return undefined;
  let v = parseFloat(m[1].replace(/,/g, ""));
  if (m[2] === "lakh") v *= 1e5;
  if (m[2] === "crore") v *= 1e7;
  if (m[2] === "GW" && i.unit === "MW") v *= 1000;
  return isFinite(v) ? v : undefined;
}

const stateOfCache = new Map<string, string>();
export function stateAt(lon: number, lat: number): string {
  const k = lon.toFixed(3) + "," + lat.toFixed(3);
  let s = stateOfCache.get(k);
  if (s === undefined) { try { s = stateIdAtLL(lon, lat) || ""; } catch { s = ""; } stateOfCache.set(k, s); }
  return s;
}

// ---- district fields ----
export const CENSUS_FIELDS: { key: string; label: string; unit: string }[] = [
  { key: "population", label: "Population (2011)", unit: "persons" },
  { key: "density", label: "Density (2011)", unit: "persons/km²" },
  { key: "literacy", label: "Literacy (2011)", unit: "%" },
  { key: "sexRatio", label: "Sex ratio (2011)", unit: "females per 1000 males" },
  { key: "childSexRatio", label: "Child sex ratio (2011)", unit: "girls per 1000 boys" },
  { key: "urbanPct", label: "Urban share (2011)", unit: "%" },
  { key: "scPct", label: "Scheduled Castes (2011)", unit: "%" },
  { key: "stPct", label: "Scheduled Tribes (2011)", unit: "%" },
  { key: "workersPct", label: "Workers (2011)", unit: "%" },
  { key: "households", label: "Households (2011)", unit: "persons" },
];
export const NFHS_LABELS: Record<string, string> = {
  anaemia_children_6_59m_pct: "Anaemic children (6–59 m)", anaemia_women_15_49_pct: "Anaemic women (15–49)",
  child_marriage_women_20_24_pct: "Women married before 18", clean_cooking_fuel_pct: "Clean cooking fuel",
  electricity_pct: "Household electricity", health_insurance_pct: "Health insurance cover",
  improved_sanitation_pct: "Improved sanitation", improved_water_pct: "Improved drinking water",
  institutional_births_pct: "Institutional births", sex_ratio_total: "Sex ratio (NFHS)", stunted_u5_pct: "Stunted under-5s",
  underweight_u5_pct: "Underweight under-5s", wasted_u5_pct: "Wasted under-5s", women_10yr_schooling_pct: "Women with 10+ yrs school",
  women_literate_pct: "Literate women", sex_ratio_at_birth: "Sex ratio at birth (NFHS)", full_immunization_12_23m_pct: "Fully immunised (12–23 m)",
};
/** For NFHS keys: is a higher value better? */
export const NFHS_GOOD_HIGH: Record<string, boolean> = {
  anaemia_children_6_59m_pct: false, anaemia_women_15_49_pct: false, child_marriage_women_20_24_pct: false, stunted_u5_pct: false,
  underweight_u5_pct: false, wasted_u5_pct: false,
};
export const NFHS_KEYS = Object.keys(NFHS_LABELS).filter((k) => districts.some((d) => d.nfhs5 && k in d.nfhs5));
export const nfhsUnit = (k: string) => (k.startsWith("sex_ratio") ? (k === "sex_ratio_total" ? "females per 1000 males" : "girls per 1000 boys") : "%");

export function distVal(d: DistrictInfo, field: string): number | undefined {
  if (field === "areaKm2") return d.areaKm2;
  if (field.startsWith("nfhs:")) return d.nfhs5?.[field.slice(5)];
  const c = d.census2011 as Record<string, unknown> | undefined;
  const v = c?.[field];
  return typeof v === "number" ? v : undefined;
}

export function districtSourceNote(): string {
  return "Census 2011 (district tables); NFHS-5 district fact sheets 2019-21";
}

export function populationWeight(sid: string): number {
  return indById.get("population_2011")?.values[sid] ?? stateById.get(sid)?.population ?? 0;
}

export type { StateInfo, City, DistrictInfo, Indicator, Breakdown };
