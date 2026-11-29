// City yields: every yield is a real count for the city's Census 2011 district(s), made by a published rule
// (pipeline/build_city_yields.py). This file holds the same rules as text for the city panel and the Almanac,
// and replays the 1-30 display transform from the counts so the panel can show the exact arithmetic.
import type { City, CityWorkers } from "./types";

export const YKEYS = ["food", "production", "gold", "science", "culture", "faith"] as const;
export type YKey = (typeof YKEYS)[number];
type Sector = Exclude<keyof CityWorkers, "total">;

/** Census 2011 industrial categories (NIC-2008 sections), as the worker table groups them */
export const SECTOR_LABEL: Record<Sector, string> = {
  agri: "Cultivators and agricultural labourers",
  livestock: "Livestock, forestry, fishing and plantations (A, other)",
  mining: "Mining and quarrying (B)",
  hhi: "Household industry: manufacturing at home (C)",
  mfg: "Manufacturing, factories and workshops (C)",
  utilities: "Electricity, gas, water and waste (D–E)",
  construction: "Construction (F)",
  trade: "Wholesale and retail trade (G)",
  transport: "Transport and storage (H)",
  hotels: "Accommodation and food services (I)",
  infocomm: "Information and communication (J)",
  finpro: "Finance, real estate, professional and scientific (K–M)",
  govt: "Administrative services, public administration, defence (N–O)",
  eduhealth: "Education, health and social work (P–Q)",
  services: "Arts, entertainment, other services, household employers (R–U)",
};
export const SECTORS = Object.keys(SECTOR_LABEL) as Sector[];

/** which worker groups each count-based yield adds up */
export const YIELD_SECTORS: Partial<Record<YKey, Sector[]>> = {
  food: ["agri", "livestock"],
  production: ["mining", "hhi", "mfg", "utilities", "construction"],
  science: ["infocomm", "finpro"],
  culture: ["services"],
};

export const SRC_WORKERS = "Census of India 2011, workers by industrial category (main + marginal), district tables collated by Mint Research";
export const SRC_GSDP = "RBI Handbook of Statistics on Indian States, GSDP 2023-24 (₹ crore)";
export const SRC_WORSHIP = "Overture Maps Places, release 2026-11-18 (CDLA-Permissive-2.0)";

/** the rule for each yield, as shown to users */
export const YIELD_RULE: Record<YKey, string> = {
  food: "Food = farm workers in the city's district(s): cultivators + agricultural labourers + livestock, forestry, fishing and plantation workers. Census 2011, main + marginal workers.",
  production: "Production = workers in mining (B) + manufacturing, at home and in factories (C) + electricity, gas and water (D–E) + construction (F). Census 2011.",
  gold: "Gold = an estimate of the economy of the city's district(s): state GSDP 2023-24 × (population of the district(s) ÷ state population, both Census 2011). It assumes the district(s) produce the state average per person, so it under-states rich metros and over-states poor districts. Not a measured city GDP.",
  science: "Science = workers in information and communication (J) + finance, real estate, professional, scientific and technical services (K–M). Census 2011. The Census groups K, L and M together, so finance is included.",
  culture: "Culture = workers in arts, entertainment and recreation, other services and household employers (R–U). Census 2011. The Census table groups these, so domestic workers are included; there is no separate count of artists.",
  faith: "Faith = places of worship (temples, mosques, churches, gurdwaras, monasteries…) inside the city's district(s) in Overture Maps Places with confidence ≥ 0.5. Coverage is uneven: big cities are mapped far better than small towns.",
};
export const YIELD_UNIT: Record<YKey, string> = {
  food: "workers", production: "workers", gold: "₹ crore (est.)", science: "workers", culture: "workers", faith: "places",
};
export const YIELD_YEAR: Record<YKey, string> = {
  food: "2011", production: "2011", gold: "2023-24", science: "2011", culture: "2011", faith: "Nov 2026",
};
export const SCALE_RULE = "Display 1–30 = 1 + 29 × (ln count − ln smallest) ÷ (ln largest − ln smallest), over all cities with a count; rounded. A city with no count shows –.";
export const AREA_RULE = "A city's counts are for its home Census 2011 district: the 2011 district containing the city. Delhi (all 9 NCT districts), Mumbai (Mumbai + Mumbai Suburban) and Hyderabad (Hyderabad + Rangareddy) list their districts explicitly. No district is used by two metros, and a metro never takes a district whose own city is listed (Gurugram, Noida, Ghaziabad, Faridabad stay separate). Towns that share a district with a listed city report the same district counts. Counts cover the whole district, rural parts included.";
export const DISTRICT_RULE = "A city district appears for each industry where the city's share of workers is at least 1.25 × India's share (Census 2011); up to 5, highest ratio first. The city's title is the title of its strongest district; a city with none is a “Mixed Economy”.";
export const PEER_RULE = "Peers: the 5 cities nearest in a vector of log population, log workers and the share of workers in each of 15 industries, each standardised across all cities (Euclidean distance). Towns sharing the same district are left out.";

const lnRange = new Map<YKey, [number, number]>();
function range(all: City[], k: YKey): [number, number] {
  let r = lnRange.get(k);
  if (!r) {
    const v = all.map((c) => c.counts?.[k]).filter((x): x is number => typeof x === "number" && x > 0);
    r = [Math.min(...v), Math.max(...v)]; lnRange.set(k, r);
  }
  return r;
}

export interface YieldPart { label: string; v: number; sector?: Sector }
export interface YieldBreakdown { parts: YieldPart[]; count: number | null; value: number; lo: number; hi: number; computed: number }

/** the count behind a yield (its parts, for worker sums) and the 1-30 display transform, replayed */
export function yieldBreakdown(c: City, k: YKey, all: City[]): YieldBreakdown {
  const parts: YieldPart[] = [];
  const secs = YIELD_SECTORS[k];
  if (secs && c.workers) for (const s of secs) parts.push({ label: SECTOR_LABEL[s], v: c.workers[s], sector: s });
  if (k === "gold" && c.gsdpEst) {
    parts.push({ label: `State GSDP ${c.gsdpEst.year} (₹ crore)`, v: c.gsdpEst.stateGsdpCr });
    parts.push({ label: "× district population, 2011", v: c.gsdpEst.districtPop2011 });
    parts.push({ label: "÷ state population, 2011", v: c.gsdpEst.statePop2011 });
  }
  const count = c.counts?.[k] ?? null;
  const [lo, hi] = range(all, k);
  const computed = count ? Math.max(1, Math.min(30, Math.round(1 + (29 * (Math.log(count) - Math.log(lo))) / (Math.log(hi) - Math.log(lo))))) : 0;
  return { parts, count, value: c.yields[k] ?? 0, lo, hi, computed };
}
