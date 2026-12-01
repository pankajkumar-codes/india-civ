// Data registry. The JSON files are loaded once by main.ts (inlined in the single-file build, fetched as
// cache-friendly hashed assets in the web build) and handed to initData() BEFORE the app modules are imported,
// so every module can read these live bindings at import time. Exceptions in the web build: `roadnet` is empty until
// loadRoads() resolves (#49); code that caches anything built from it registers onRoadsLoaded (as render/scene.ts
// does) or awaits loadRoads() (as ui/view3dctl.ts does). And districts and cities lack their detail fields (DETAILS
// in core/late.ts: census, NFHS-5, notes, city ranks, peers, ...) until loadDetails() resolves (#74); code that reads
// those waits with whenDetails() or awaits loadDetails().
import type {
  WorldFile, StateInfo, City, Wonder, Resource, Infra, Route, HistoryFile, CultureFile, NatureFile,
  DistrictInfo, SourceInfo, RailNet, RoadNet, Indicator, Breakdown, MilitarySite, HazardZone, HazardEvent, FreightFlow, Traffic,
  ElectionsFile, ElhistFile, MonsoonFile, LayersFile,
} from "./types";
import { inlineRaw } from "@databoot";
import { DETAIL_FILES, mergeDetail, type LateFile, type DetailFile } from "./late";

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const num = (v: unknown, d = 0) => (typeof v === "number" && isFinite(v) ? v : d);
const okLL = (o: { lat?: unknown; lon?: unknown }) => typeof o?.lat === "number" && typeof o?.lon === "number";

export let worldFile: WorldFile;
export let states: StateInfo[] = [];
export let cities: City[] = [];
export let wonders: Wonder[] = [];
export let resources: Resource[] = [];
export let infra: Infra[] = [];
export let routes: Route[] = [];
export let railnet: RailNet = { source: "", license: "", km: 0, stations: 0, lines: [] };
export let roadnet: RoadNet = { source: "", license: "", date: "", classes: [], q: 1000, km: [], lines: [] };
export let history: HistoryFile = { eras: [], empires: [], sites: [], events: [] };
export let culture: CultureFile = { states: [], languages: [], unescoIntangible: [] };
export let nature: NatureFile = { parks: [], peaks: [], passes: [] };
export let districts: DistrictInfo[] = [];
export let sources: SourceInfo[] = [];
export let indicators: Indicator[] = [];
export let breakdowns: Breakdown[] = [];
export let military: MilitarySite[] = [];
export let hazards: { zones: HazardZone[]; events: HazardEvent[] } = { zones: [], events: [] };
export let commerce: { freight: FreightFlow[]; traffic: Traffic[] } = { freight: [], traffic: [] };
export let elections: ElectionsFile | null = null;
export let elhist: ElhistFile | null = null;
export let monsoon: MonsoonFile["data"] | null = null;
export let layers: LayersFile = {};
export let stateById = new Map<string, StateInfo>();
export let cityById = new Map<string, City>();
export let cultureByState = new Map<string, CultureFile["states"][number]>();
export let districtById = new Map<string, DistrictInfo>();
export let indicatorById = new Map<string, Indicator>();

export function initData(files: Record<string, unknown>) {
  const get = <T>(name: string): T | undefined => files[name] as T | undefined;
  const wf = get<WorldFile>("world");
  if (!wf) throw new Error("data/world.json missing: run python3 pipeline/build_world.py");
  worldFile = wf;
  states = arr<StateInfo>(get("states")).map((s) => ({
    ...s, languages: arr<string>(s.languages), population: num(s.population), areaKm2: num(s.areaKm2),
    gsdpUsdBn: num(s.gsdpUsdBn), perCapitaUsd: num(s.perCapitaUsd), literacy: num(s.literacy), sexRatio: num(s.sexRatio),
    rainfallMm: num(s.rainfallMm), urbanPct: num(s.urbanPct),
  }));
  const Y0 = { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
  cities = arr<City>(get("cities"))
    .filter((c) => c && typeof c.lat === "number" && typeof c.lon === "number" && c.id)
    .map((c) => ({ ...c, tier: ([1, 2, 3, 4].includes(c.tier) ? c.tier : 4) as City["tier"], population: num(c.population),
      districts: arr<City["districts"][number]>(c.districts), yields: { ...Y0, ...(c.yields || {}) }, facts: arr<string>(c.facts) }))
    .sort((a, b) => a.tier - b.tier || b.population - a.population);
  wonders = arr<Wonder>(get("wonders")).filter(okLL);
  resources = arr<Resource>(get("resources")).filter(okLL);
  infra = arr<Infra>(get("infra")).filter(okLL);
  routes = arr<Route>(get("routes")).filter((r) => Array.isArray(r.cities) && (r.cities.length > 1 || (Array.isArray(r.path) && r.path.length > 1)));
  if (files.roadnet !== undefined) setRoadnet(files.roadnet);
  const rn = get<Partial<RailNet>>("railnet");
  if (rn && Array.isArray(rn.lines)) railnet = { source: String(rn.source ?? ""), license: String(rn.license ?? ""), km: num(rn.km), stations: num(rn.stations), osm: rn.osm, lines: rn.lines.filter((l) => Array.isArray(l?.p) && l.p.length >= 4) };
  const h = (get<Partial<HistoryFile>>("history") || {}) as Partial<HistoryFile>;
  history = {
    eras: arr<HistoryFile["eras"][number]>(h.eras).sort((a, b) => a.start - b.start),
    empires: arr<HistoryFile["empires"][number]>(h.empires).filter((e) => Array.isArray(e.extent) && e.extent.length > 2),
    sites: arr<HistoryFile["sites"][number]>(h.sites).filter(okLL),
    events: arr<HistoryFile["events"][number]>(h.events).filter((e) => typeof e.year === "number").sort((a, b) => a.year - b.year),
  };
  const cu = (get<Partial<CultureFile>>("culture") || {}) as Partial<CultureFile>;
  culture = { states: arr(cu.states), languages: arr(cu.languages), unescoIntangible: arr(cu.unescoIntangible) };
  const na = (get<Partial<NatureFile>>("nature") || {}) as Partial<NatureFile>;
  nature = { parks: arr<NatureFile["parks"][number]>(na.parks).filter(okLL), peaks: arr<NatureFile["peaks"][number]>(na.peaks).filter(okLL), passes: arr<NatureFile["passes"][number]>(na.passes).filter(okLL) };
  districts = arr<DistrictInfo>(get("districts")).filter((d) => d && d.id && d.name);
  sources = arr<SourceInfo>(get("sources")).filter((s) => s && s.dataset);
  const ind = (get<{ indicators?: Indicator[]; breakdowns?: Breakdown[] }>("indicators") || {});
  indicators = arr<Indicator>(ind.indicators).filter((i) => i && i.id && i.values);
  breakdowns = arr<Breakdown>(ind.breakdowns);
  military = arr<MilitarySite>(get("military")).filter(okLL);
  const hz = (get<{ zones?: HazardZone[]; events?: HazardEvent[] }>("hazards") || {});
  hazards = { zones: arr<HazardZone>(hz.zones).filter((z) => Array.isArray(z.polygon) && z.polygon.length > 2), events: arr<HazardEvent>(hz.events).filter(okLL) };
  const cm = (get<{ freight?: FreightFlow[]; traffic?: Traffic[] }>("commerce") || {});
  commerce = { freight: arr(cm.freight), traffic: arr<Traffic>(cm.traffic).filter(okLL) };
  const el = get<ElectionsFile>("elections");
  // (the web build starts these without their value tables, DETAILS in core/late.ts: they arrive with loadDetails())
  elections = el && Array.isArray(el.parties) ? { ...el, pcs: arr(el.pcs), cells: arr(el.cells), approx: arr(el.approx), noPolygon: arr(el.noPolygon) } : null;
  const eh = get<ElhistFile>("elhist");
  elhist = eh && Array.isArray(eh.parties) && Array.isArray(eh.ls) && eh.units ? { ...eh, ae: eh.ae || {}, pcs: eh.pcs || {}, noData: arr(eh.noData) } : null;
  const mo = get<MonsoonFile>("monsoon");
  monsoon = mo && mo.data && typeof mo.data.season === "string" ? { ...mo.data, d: mo.data.d || {}, s: mo.data.s || {} } : null;
  const ly = get<LayersFile>("layers");
  layers = ly && typeof ly === "object" ? ly : {};
  stateById = new Map(states.map((s) => [s.id, s]));
  cityById = new Map(cities.map((c) => [c.id, c]));
  cultureByState = new Map(culture.states.map((s) => [s.state, s]));
  districtById = new Map(districts.map((d) => [d.id, d]));
  indicatorById = new Map(indicators.map((i) => [i.id, i]));
}

function setRoadnet(raw: unknown) {
  const rd = raw as Partial<RoadNet> | undefined;
  if (rd && Array.isArray(rd.lines)) roadnet = { source: String(rd.source ?? ""), license: String(rd.license ?? ""), date: String(rd.date ?? ""), classes: arr<string>(rd.classes), q: num(rd.q, 1000), km: arr<number>(rd.km), lines: rd.lines.filter((l) => Array.isArray(l?.p) && l.p.length >= 4) };
}

// ---- data loaded after the map first appears ----
// The web build leaves out of the startup download what only a layer that starts switched off needs: the road
// network (about 0.45 MB compressed), drawn by the 2D Roads layer and in 3D (#49). It is fetched as soon as the map
// first appears (or earlier if Roads is ticked or 3D opens), so it is normally in memory before anyone turns roads on;
// the single-file build has it inline already. The list of such files is LATE_FILES in core/late.ts.
let lateFetch: ((name: LateFile) => Promise<unknown>) | null = null;
let roadsP: Promise<void> | null = null;
const roadsCbs: (() => void)[] = [];
/** main.ts (web build) hands over the loader for the late files */
export function setLateLoader(f: (name: LateFile) => Promise<unknown>) { lateFetch = f; }
/** Starts loading the road network if it is not in memory yet; resolves once it is (or once loading has failed:
 *  then roads stay empty, as they did when a startup file failed). Safe to call any number of times. */
export function loadRoads(): Promise<void> {
  if (!roadsP) {
    roadsP = roadnet.lines.length || !lateFetch ? Promise.resolve()
      : lateFetch("roadnet").then((raw) => { setRoadnet(raw); for (const f of roadsCbs) f(); }, () => {});
  }
  return roadsP;
}
/** run f when the road network arrives after startup (to drop caches built from the empty one and repaint) */
export function onRoadsLoaded(f: () => void) { roadsCbs.push(f); }

// ---- detail fields loaded after the map first appears (#74) ----
// What only panels and lenses read (DETAILS in core/late.ts) is left out of the web build's startup files and fetched
// as soon as the map first appears (earlier when a shared link needs it), then merged into the same objects, so
// cityById / districtById and the live bindings above keep working. Modules that build tables from these values
// rebuild them through onDetailsLoaded (core/layers.ts, core/elhist.ts). The single-file build has everything inline:
// details are always loaded.
let detailFetch: ((name: DetailFile) => Promise<unknown>) | null = null;
let detailsP: Promise<void> | null = null;
let detailsIn = true;
const detailCbs: (() => void)[] = [];
/** where each file's detail fields go back: the records of `each` files, else the (copied) file object */
type Rec = Record<string, unknown>;
const detailTarget = (n: DetailFile): Rec[] | Rec | null => (
  n === "districts" ? districts : n === "cities" ? cities : n === "elections" ? elections : n === "elhist" ? elhist
    : n === "monsoon" ? (monsoon ? { data: monsoon } : null) : layers // monsoon keeps only the file's `data` object
) as unknown as Rec[] | Rec | null;
/** main.ts (web build) hands over the loader for the detail fields */
export function setDetailLoader(f: (name: DetailFile) => Promise<unknown>) { detailFetch = f; detailsIn = false; detailsP = null; }
/** true once the detail fields are merged in or their loading has failed (always true in the single-file build) */
export const detailsLoaded = () => detailsIn;
/** Starts loading the detail fields if they are not in yet; resolves once they are (or once loading has failed: then
 *  panels show what the startup files have). Safe to call any number of times. */
export function loadDetails(): Promise<void> {
  if (!detailsP) {
    const f = detailFetch;
    detailsP = detailsIn || !f ? Promise.resolve() : Promise.all(DETAIL_FILES.map((n) => f(n).then(
      (raw) => {
        const t = detailTarget(n), d = (raw ?? {}) as Record<string, Record<string, unknown>>;
        if (Array.isArray(t)) { for (const r of t) { const x = d[r.id as string]; if (x) mergeDetail(r, x); } } else if (t) mergeDetail(t, d);
        if (n === "cities") for (const c of cities) c.facts = arr<string>(c.facts); // as initData does
      }, () => {}))).then(() => { detailsIn = true; for (const cb of detailCbs) cb(); });
  }
  return detailsP;
}
/** run f when the detail fields arrive after startup, before anything waiting on loadDetails() (to rebuild tables) */
export function onDetailsLoaded(f: () => void) { detailCbs.push(f); }
/** run f now if the detail fields are in, else once they arrive (for views that show them: panels, lenses, lists) */
export function whenDetails(f: () => void) { if (detailsIn) f(); else void loadDetails().then(f); }

// single-file build: the "@databoot" alias resolves to data-inline.ts, so data is ready before any other module runs
if (inlineRaw) initData(inlineRaw);

/** find the sources.json entry whose dataset name matches (case-insensitive substring) */
export function sourceFor(...needles: string[]): SourceInfo | undefined {
  for (const n of needles) { const q = n.toLowerCase(); const s = sources.find((x) => x.dataset.toLowerCase().includes(q)); if (s) return s; }
  return undefined;
}
