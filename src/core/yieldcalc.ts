// City yield breakdown: the exact formula data/gen/gen_cities.py uses to score each city's six yields (1-30),
// replayed in the browser so the city panel can show where every point comes from.
import type { City } from "./types";

export const YKEYS = ["food", "production", "gold", "science", "culture", "faith"] as const;
export type YKey = (typeof YKEYS)[number];

/** state farm-output score: the starting Food of every city in that state */
export const STATE_FOOD: Record<string, number> = {
  PB: 14, HR: 12, UP: 11, BR: 10, WB: 11, AP: 11, TG: 9, TN: 9, MP: 10, MH: 8, GJ: 8, KA: 8, KL: 9,
  OR: 9, CT: 9, AS: 9, RJ: 6, JH: 6, HP: 6, UT: 6, JK: 6, LA: 2, DL: 4, CH: 5, GA: 6, AR: 6, ML: 6, MN: 7,
  MZ: 6, NL: 6, SK: 6, TR: 7, AN: 4, LD: 4, PY: 7, DH: 5,
};
/** what each kind of city district adds: [food, production, gold, science, culture, faith] */
export const DISTRICT_BONUS: Record<string, number[]> = {
  tech: [0, 1, 4, 6, 1, 0], film: [0, 1, 3, 0, 8, 0], finance: [0, 0, 7, 1, 0, 0], port: [1, 3, 2, 0, 0, 0],
  industry: [0, 5, 2, 0, 0, 0], auto: [0, 6, 3, 1, 0, 0], textile: [0, 4, 2, 0, 1, 0], pharma: [0, 3, 2, 4, 0, 0],
  university: [0, 0, 0, 7, 2, 0], space: [0, 1, 0, 9, 1, 0], military: [0, 2, 0, 1, 0, 0], holy: [0, 0, 1, 0, 2, 14],
  heritage: [0, 0, 1, 0, 6, 2], government: [0, 0, 2, 1, 1, 0], tourism: [0, 0, 2, 0, 3, 1], agri: [5, 1, 1, 0, 0, 0],
  mining: [0, 5, 2, 0, 0, 0], energy: [0, 5, 1, 0, 0, 0], steel: [0, 7, 2, 0, 0, 0], petro: [0, 5, 3, 0, 0, 0],
  diamond: [0, 2, 4, 0, 1, 0], tea: [2, 1, 2, 0, 1, 0], fishing: [4, 1, 0, 0, 0, 0], aviation: [0, 3, 1, 3, 0, 0],
};
/** hand-set values for a few cities whose standing the formula under-states */
const OVR: Record<string, Partial<Record<YKey, number>>> = {
  delhi: { gold: 29, science: 24 }, mumbai: { science: 16, culture: 23 }, gurugram: { gold: 24 }, kolkata: { gold: 26 },
  chennai: { gold: 27, science: 18 }, varanasi: { faith: 24, culture: 16 }, amritsar: { faith: 22 }, tirupati: { faith: 22 },
  prayagraj: { faith: 21 }, "bodh-gaya": { faith: 20 }, puri: { faith: 20 }, haridwar: { faith: 20 }, ajmer: { faith: 19 }, madurai: { faith: 20 },
};

export interface YieldPart { label: string; v: number; kind: "base" | "state" | "district" | "gdp" | "capital" | "set" | "round"; dtype?: string }
export interface YieldBreakdown { parts: YieldPart[]; raw: number; value: number; override: boolean }

/** 0..1 size factor from the recent population estimate (5 lakh ≈ 0.4, 1 crore ≈ 0.85) */
export const sizeFactor = (pe: number) => Math.max(0, Math.min(1, (Math.log10(Math.max(pe, 5000)) - 4.3) / (7.5 - 4.3)));

export function yieldBreakdown(c: City, k: YKey): YieldBreakdown {
  const ki = YKEYS.indexOf(k), s = sizeFactor(c.populationEst || c.population);
  const parts: YieldPart[] = [];
  const size = [-3 * s, 2 + 9 * s, 1 + 12 * s, 1 + 5 * s, 2 + 6 * s, 1 + 2 * s][ki];
  if (k === "food") {
    parts.push({ label: "Farm output of the home state", v: STATE_FOOD[c.state] ?? 6, kind: "state" });
    parts.push({ label: "Bigger cities farm less of their land", v: size, kind: "base" });
  } else parts.push({ label: "City size (population)", v: size, kind: "base" });
  for (const d of c.districts) { const b = DISTRICT_BONUS[d.type]?.[ki] ?? 0; if (b) parts.push({ label: d.name, v: b, kind: "district", dtype: d.type }); }
  if (k === "gold" && c.gdpUsdBn) parts.push({ label: `Metro economy ($${c.gdpUsdBn} bn GDP)`, v: (7 * Math.log10(1 + c.gdpUsdBn)) / 2.5, kind: "gdp" });
  if (c.capital === "national" && (k === "gold" || k === "culture")) parts.push({ label: "National capital", v: k === "gold" ? 4 : 3, kind: "capital" });
  const raw = parts.reduce((a, p) => a + p.v, 0);
  const o = OVR[c.id]?.[k];
  const value = typeof c.yields?.[k] === "number" ? c.yields[k] : o ?? Math.max(1, Math.min(30, Math.round(raw)));
  if (o !== undefined) parts.push({ label: "Adjusted by hand (the formula under-rates this city)", v: value - raw, kind: "set" });
  else if (Math.abs(value - raw) > 0.05) parts.push({ label: raw > 30 ? "Capped at 30" : raw < 1 ? "Raised to the minimum of 1" : "Rounded", v: value - raw, kind: "round" });
  return { parts, raw, value, override: o !== undefined };
}
