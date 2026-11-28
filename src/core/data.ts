// Loads all data/*.json at build time. Missing files are tolerated (glob only matches existing files).
import type { WorldFile, StateInfo, City, Wonder, Resource, Infra, Route, HistoryFile, CultureFile, NatureFile } from "./types";

const files = import.meta.glob(
  ["../../data/world.json", "../../data/states.json", "../../data/cities.json", "../../data/wonders.json", "../../data/resources.json",
   "../../data/infra.json", "../../data/routes.json", "../../data/history.json", "../../data/culture.json", "../../data/nature.json"],
  { eager: true, import: "default" },
) as Record<string, unknown>;
const get = <T>(name: string): T | undefined => files[`../../data/${name}.json`] as T | undefined;
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const num = (v: unknown, d = 0) => (typeof v === "number" && isFinite(v) ? v : d);

export const worldFile = get<WorldFile>("world");
if (!worldFile) throw new Error("data/world.json missing: run node scripts/make_stub_world.mjs");

export const states: StateInfo[] = arr<StateInfo>(get("states")).map((s) => ({
  ...s, languages: arr<string>(s.languages), population: num(s.population), areaKm2: num(s.areaKm2),
  gsdpUsdBn: num(s.gsdpUsdBn), perCapitaUsd: num(s.perCapitaUsd), literacy: num(s.literacy), sexRatio: num(s.sexRatio),
  rainfallMm: num(s.rainfallMm), urbanPct: num(s.urbanPct),
}));
const Y0 = { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
export const cities: City[] = arr<City>(get("cities"))
  .filter((c) => c && typeof c.lat === "number" && typeof c.lon === "number" && c.id)
  .map((c) => ({ ...c, tier: ([1, 2, 3, 4].includes(c.tier) ? c.tier : 4) as City["tier"], population: num(c.population),
    districts: arr<City["districts"][number]>(c.districts), yields: { ...Y0, ...(c.yields || {}) }, facts: arr<string>(c.facts) }))
  .sort((a, b) => a.tier - b.tier || b.population - a.population);
const okLL = (o: { lat?: unknown; lon?: unknown }) => typeof o?.lat === "number" && typeof o?.lon === "number";
export const wonders: Wonder[] = arr<Wonder>(get("wonders")).filter(okLL);
export const resources: Resource[] = arr<Resource>(get("resources")).filter(okLL);
export const infra: Infra[] = arr<Infra>(get("infra")).filter(okLL);
export const routes: Route[] = arr<Route>(get("routes")).filter((r) => Array.isArray(r.cities));
const h = (get<Partial<HistoryFile>>("history") || {}) as Partial<HistoryFile>;
export const history: HistoryFile = {
  eras: arr<HistoryFile["eras"][number]>(h.eras).sort((a, b) => a.start - b.start),
  empires: arr<HistoryFile["empires"][number]>(h.empires).filter((e) => Array.isArray(e.extent) && e.extent.length > 2),
  sites: arr<HistoryFile["sites"][number]>(h.sites).filter(okLL),
  events: arr<HistoryFile["events"][number]>(h.events).filter((e) => typeof e.year === "number").sort((a, b) => a.year - b.year),
};
const cu = (get<Partial<CultureFile>>("culture") || {}) as Partial<CultureFile>;
export const culture: CultureFile = {
  states: arr<CultureFile["states"][number]>(cu.states),
  languages: arr<CultureFile["languages"][number]>(cu.languages),
  unescoIntangible: arr<CultureFile["unescoIntangible"][number]>(cu.unescoIntangible),
};
const na = (get<Partial<NatureFile>>("nature") || {}) as Partial<NatureFile>;
export const nature: NatureFile = {
  parks: arr<NatureFile["parks"][number]>(na.parks).filter(okLL),
  peaks: arr<NatureFile["peaks"][number]>(na.peaks).filter(okLL),
  passes: arr<NatureFile["passes"][number]>(na.passes).filter(okLL),
};
export const stateById = new Map(states.map((s) => [s.id, s]));
export const cityById = new Map(cities.map((c) => [c.id, c]));
export const cultureByState = new Map(culture.states.map((s) => [s.state, s]));
