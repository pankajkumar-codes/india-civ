// ===== DATA CONTRACT (shared by pipeline, data curation, renderer, UI) =====
// Projection: equal-ish "India km" plane. x = (lon - 82.5) * 111.32 * cos(22deg), y = -(lat - 22) * 110.57
// (y grows southward, matching screen coords). Use projectLonLat() in core/geo.ts.
// Hex grid: POINTY-TOP hexes, "odd-r" offset layout (odd rows shifted right by half a hex).
// HEX_R = center-to-corner radius in km. Hex width = sqrt(3)*R, row spacing = 1.5*R.
// Cell (col,row) center: x = originX + sqrt(3)*R*(col + 0.5*(row&1)), y = originY + 1.5*R*row

export enum Terrain {
  Ocean = 0, Coast = 1, Lake = 2,
  Grassland = 3, Plains = 4, Farmland = 5, Desert = 6, SaltFlat = 7, Scrub = 8,
  Forest = 9, Jungle = 10, Mangrove = 11, Marsh = 12,
  Hills = 13, Mountains = 14, Snow = 15, ColdDesert = 16, Beach = 17,
  OutsideLand = 18, // land outside India (neighbouring countries) - drawn muted
}

export interface WorldMeta {
  hexR: number;            // km
  cols: number; rows: number;
  originX: number; originY: number; // km, center of cell (0,0)
  bboxLonLat: [number, number, number, number]; // minLon,minLat,maxLon,maxLat
  generated: string; sources: string[];
}

// world.json (produced by /pipeline). Per-cell arrays are base64 of little-endian typed arrays, length cols*rows, index = row*cols+col
export interface WorldFile {
  meta: WorldMeta;
  terrain: string;   // Uint8 Terrain
  elevation: string; // Int16 metres (sea cells may be negative/0)
  state: string;     // Uint8: 0 = not India, else 1-based index into states[] (order of world.states)
  river: string;     // Uint8: 0 none, 1..3 river size class through this cell
  states: { id: string; name: string }[]; // id = ISO-ish code e.g. "MH","UP","DL"
  rivers: { name: string; size: 1 | 2 | 3; points: [number, number][] }[]; // projected km polylines, simplified
  borders: { kind: "international" | "state" | "coast"; points: [number, number][] }[]; // projected km polylines
}

// data/states.json (curated)
export interface StateInfo {
  id: string; name: string; capital: string; type: "state" | "ut";
  population: number;         // 2011 census
  populationProj2025?: number;
  areaKm2: number;
  gsdpUsdBn: number;          // latest available nominal GSDP, USD bn (note year)
  gsdpYear: string;
  perCapitaUsd: number;
  literacy: number;           // % 2011
  sexRatio: number;           // females per 1000 males 2011
  rainfallMm: number;         // normal annual rainfall
  languages: string[];        // primary first
  urbanPct: number;
  motto?: string;             // short flavour line, original
}

export type DistrictType =
  | "tech" | "film" | "finance" | "port" | "industry" | "auto" | "textile" | "pharma"
  | "university" | "space" | "military" | "holy" | "heritage" | "government" | "tourism"
  | "agri" | "mining" | "energy" | "steel" | "petro" | "diamond" | "tea" | "fishing" | "aviation"
  // Census 2011 industrial sections with no older badge (pipeline/build_city_yields.py)
  | "construction" | "trade" | "transport" | "services";

/** Census 2011 industrial-category worker counts for a city's district(s) (main + marginal workers) */
export interface CityWorkers {
  total: number; agri: number; livestock: number; mining: number; hhi: number; mfg: number; utilities: number;
  construction: number; trade: number; transport: number; hotels: number; infocomm: number; finpro: number;
  govt: number; eduhealth: number; services: number;
}
export type CityYields = { food: number; production: number; gold: number; science: number; culture: number; faith: number };
/** a city "district" = an industry where the city's share of workers is >= 1.25x India's share (location quotient) */
export interface CityDistrict { type: DistrictType; name: string; sector?: keyof CityWorkers; lq?: number; share?: number; natShare?: number; workers?: number }

export interface City {
  id: string; name: string; state: string; // state id
  lat: number; lon: number;
  population: number;          // urban agglomeration, 2011 census
  tier: 1 | 2 | 3 | 4;         // 1 megacity ... 4 small
  capital?: "national" | "state";
  title?: string;              // by rule: the title of the strongest district (highest location quotient)
  districts: CityDistrict[];
  /** 1-30 display scale (log of the count between the smallest and largest city); 0 = no data */
  yields: CityYields;
  /** the raw counts behind each yield (gold: Rs crore estimate; null = no data) */
  counts?: { [K in keyof CityYields]: number | null };
  /** which Census 2011 districts the counts cover, and why */
  area?: { rule: "home" | "metro"; districts: { code: string; name: string; state: string }[]; pop2011: number; sharedWith: string[]; why?: string };
  workers?: CityWorkers;
  /** state GSDP x (city districts' 2011 population / state 2011 population), Rs crore */
  gsdpEst?: { value: number; year: string; stateGsdpCr: number; districtPop2011: number; statePop2011: number };
  /** [rank, of n] among all cities on each measure */
  ranks?: Record<string, [number, number] | null>;
  /** 5 most similar cities (z-scored size + industry-mix vector), d = distance */
  peers?: { id: string; d: number }[];
  facts?: string[];            // 1-3 short facts
}

export interface Wonder { id: string; name: string; lat: number; lon: number; kind: "monument" | "temple" | "fort" | "natural" | "modern"; year?: string; blurb: string; }
export interface Resource { id: string; kind: string; lat: number; lon: number; label?: string } // kind: coal, iron, oil, gas, tea, coffee, spices, cotton, rice, wheat, sugarcane, bauxite, diamonds, gold, fish, rubber, jute, uranium, marble
export interface Infra { id: string; kind: "port" | "airport" | "power-coal" | "power-hydro" | "power-nuclear" | "power-solar" | "power-wind" | "dam" | "spaceport" | "iit" | "iim" | "refinery"; name: string; lat: number; lon: number; capacity?: string }
export interface Route { id: string; kind: "rail" | "expressway" | "air"; name?: string; cities: string[]; /** real alignment, [lon, lat] */ path?: [number, number][]; status?: string; /** traffic weight (air: operating airlines in the 2014 OpenFlights snapshot) */ t?: number; airports?: string[]; /** air: "openflights" (2014 snapshot) or "curated" (hand-added since, unverified) */ src?: "openflights" | "curated" } // city ids in order
/** data/railnet.json: the rail network as polylines; t = trains per day class source count, p = flat [lon, lat, ...];
 *  f = 1: Dedicated Freight Corridor (freight only, OpenStreetMap); o = 1: track the 2015-16 timetable does not trace (OpenStreetMap) */
/** data/roadnet.json: main roads from OpenStreetMap; c = class index into classes ("nh", "sh", "mdr");
 *  p = delta-encoded integers in 1/q degree: [lon0, lat0, dlon1, dlat1, ...] */
export interface RoadNet { source: string; license: string; date: string; classes: string[]; q: number; km: number[]; lines: { c: number; p: number[] }[] }
export interface RailNet { source: string; license: string; km: number; stations: number; osm?: { date: string; dfcKm: number; addedKm: number }; lines: { t: number; p: number[]; f?: 1; o?: 1 }[] }

// data/*.json files: states.json StateInfo[], cities.json City[], wonders.json Wonder[], resources.json Resource[], infra.json Infra[], routes.json Route[]
export type LensId = "terrain" | "political" | "population" | "gdp" | "literacy" | "rainfall" | "language" | "elevation";

// ===== History & culture layer (data/history.json, data/culture.json, data/nature.json) =====
export interface HistoricSite { id: string; name: string; lat: number; lon: number; era: string; period: string; kind: "indus" | "vedic" | "buddhist" | "capital" | "battle" | "port" | "cave" | "temple" | "fort" | "colonial" | "freedom"; blurb: string }
export interface Empire { id: string; name: string; start: number; end: number; capital: string; capitalLatLon: [number, number]; color: string; extent: [number, number][]; rulers: string[]; blurb: string } // extent = rough lon/lat polygon, years negative = BCE
export interface HistoryEvent { year: number; title: string; lat?: number; lon?: number; blurb: string }
export interface HistoryFile { eras: { id: string; name: string; start: number; end: number; blurb: string }[]; empires: Empire[]; sites: HistoricSite[]; events: HistoryEvent[] }
export interface StateCulture { state: string; dances: string[]; festivals: string[]; cuisine: string[]; crafts: string[]; music?: string[]; attire?: string[]; sports?: string[]; languagesSpoken: { name: string; pct: number }[]; religionPct?: Record<string, number> }
export interface CultureFile { states: StateCulture[]; languages: { name: string; family: string; speakersMn: number; script: string; color: string }[]; unescoIntangible: { name: string; year: number; state?: string }[] }
export interface ParkOrReserve { id: string; name: string; kind: "national-park" | "tiger-reserve" | "biosphere" | "wildlife-sanctuary" | "ramsar"; lat: number; lon: number; areaKm2?: number; flagship?: string[]; blurb?: string }
export interface NatureFile { parks: ParkOrReserve[]; peaks: { name: string; lat: number; lon: number; elevationM: number }[]; passes: { name: string; lat: number; lon: number; elevationM: number }[] }

// ===== District layer (data/districts.json + world.district per-cell array) =====
// WorldFile gains (optional for backward compat): district?: string (base64 Uint16, 0 = none, else 1-based index into districts[]),
// districts?: { id: string; name: string; state: string }[], and borders entries of kind "district".
export interface DistrictInfo {
  id: string;              // kebab-case unique, e.g. "mh-pune"
  name: string; state: string; // state id
  hq?: string; lat: number; lon: number; // HQ or centroid
  formed?: string;         // year created; "pre-2011" if in Census 2011
  parent?: string;         // district id it was carved from (post-2011 districts)
  areaKm2?: number;
  census2011?: { population: number; male?: number; female?: number; literacy?: number; sexRatio?: number; urbanPct?: number; density?: number; scPct?: number; stPct?: number; households?: number; workersPct?: number; childSexRatio?: number; religion?: Record<string, number> };
  nfhs5?: Record<string, number>; // NFHS-5 (2019-21) district indicators, key -> value (e.g. "institutional_births_pct")
  economy?: { gddpUsdBn?: number; gddpYear?: string; mainCrops?: string[]; industries?: string[] };
  notes?: string[];        // famous for, landmarks
  dataNote?: string;       // e.g. "Carved from X in 2016; Census 2011 figures belong to parent"
}
// data/sources.json: [{ dataset: string, source: string, vintage: string, url?: string, license?: string }]
export interface SourceInfo { dataset: string; source: string; vintage: string; url?: string; license?: string }

// ===== Advisors / indicators layer (data/indicators.json, military.json, hazards.json, commerce.json) =====
export type Theme = "economy" | "prosperity" | "commerce" | "energy" | "people" | "knowledge" | "culture" | "land" | "military" | "health" | "hazards";
export interface Indicator {
  id: string; label: string; theme: Theme; unit: string; // e.g. "%", "USD bn", "per 1000", "MW"
  level: "state" | "district" | "city";
  higherIsBetter?: boolean; description: string;
  source: string; vintage: string;            // e.g. "PLFS 2023-24"
  values: Record<string, number>;             // key = state id / district id / city id
  sourceUrl?: string; tableRef?: string;
  /** memory = typed from recall of the published table; derived = computed from repo data; fetched = read from a retrieved file */
  provenance?: "memory" | "derived" | "fetched"; retrieved?: string;
  /** newer edition than `vintage` (adopted=false: values not yet updated) */
  latestRelease?: { name: string; released?: string; url: string; note?: string; adopted: boolean };
}
// indicators.json: { indicators: Indicator[]; breakdowns: Breakdown[] }
export interface Breakdown { id: string; label: string; theme: Theme; level: "state" | "national"; source: string; vintage: string; unit: string; categories: string[]; values: Record<string, number[]>; sourceUrl?: string; tableRef?: string; provenance?: "memory" | "derived" | "fetched"; retrieved?: string; latestRelease?: Indicator["latestRelease"] } // e.g. GSDP by sector shares per state, installed capacity by fuel per state; key "IN" for national
export interface MilitarySite { id: string; name: string; branch: "army" | "navy" | "air-force" | "joint" | "coast-guard" | "paramilitary" | "defence-industry" | "research"; kind: string; lat: number; lon: number; blurb?: string } // only publicly known HQs, commands, academies, cantonments, PSUs
export interface HazardZone { id: string; kind: "earthquake" | "cyclone" | "flood" | "drought" | "landslide" | "heatwave"; label: string; severity: 1 | 2 | 3 | 4 | 5; polygon: [number, number][] } // [lon,lat]
export interface HazardEvent { id: string; kind: string; name: string; year: number; lat: number; lon: number; deaths?: number; blurb: string }
export interface FreightFlow { id: string; kind: "rail-dfc" | "rail" | "road" | "waterway" | "coastal"; name: string; cities: string[]; volume?: string; vintage?: string }
export interface Traffic { id: string; kind: "port" | "airport"; name: string; lat: number; lon: number; value: number; unit: string; vintage: string } // port cargo MT, airport passengers mn

// ===== Data layers (pipeline/build_lok_sabha.py, build_monsoon.py, build_pm25.py, build_crops.py, build_mother_tongue.py, build_digital.py) =====
/** data/elections.json: Lok Sabha 2024. pcs[i] = [state, pcNo, name, winner, partyIdx, voteSharePct, marginVotes, marginPct, runnerUpPartyIdx, totalVotes, unopposed 0|1] */
export type PcRow = [string, number, string, string, number, number | null, number | null, number | null, number | null, number, number];
export interface ElectionsFile {
  parties: [string, string, string, number][]; // [short, full name, colour, seats won]
  pcs: PcRow[];
  cells: number[];      // run-length pairs [pcIndex+1 (0 = none), count] over India hexes (state > 0) in cell order
  approx: number[];     // pc indexes drawn with pre-delimitation (2019) outlines (Assam, J&K)
  noPolygon: number[];  // pc indexes with no outline on the map
}
/** data/elhist.json (pipeline/build_elhist.py): every Lok Sabha and state assembly election since 1951, from ECI's statistical reports */
export type ElPartyRow = [string, string, string, string]; // [code, name, colour, family]
export type ElSeatRow = [number, number, number | null];   // [party index, seats won, vote %]
export interface ElLs { y: number; n: number; seats: number; turnout: number | null; nat: ElSeatRow[]; u: Record<string, ElSeatRow[]> }
export type ElAe = [number, number | null, number | null, ElSeatRow[], string]; // [year, seats, turnout %, parties by seats, note]
export interface ElhistFile {
  source: string; commit: string; url: string; noData: string[];
  parties: ElPartyRow[];
  units: Record<string, [string, number, number][]>; // state as it was then -> [[today's state, first year, last year]]
  ls: ElLs[];
  pcs: Record<string, ([number, string, number | null, number | null] | null)[]>; // year -> per elections.json pc: [party, winner, vote %, margin pts]
  ae: Record<string, ElAe[]>;
}
/** data/monsoon.json (refreshed monthly by refresh/fetchers/imd_monsoon.py): [actual mm, normal mm, departure %, IMD category LE|E|N|D|LD|NR] */
export type MonsoonRow = [number, number, number, string];
export interface MonsoonFile { feed?: string; fetchedAt?: string; data: { season: string; periodStart: string; periodEnd: string; d: Record<string, MonsoonRow>; s: Record<string, MonsoonRow> } }
/** data/layers.json: static district/state layers */
export interface LayersFile {
  pm25?: { year: number; unit: string; d: Record<string, number>; s: Record<string, number>; method?: string };
  crops?: { year: string; unit: string; fields: string[]; d: Record<string, number[]>; note?: string };
  motherTongue?: { year: number; langs: string[]; topCount: number[]; d: Record<string, [number, number, number, number]>; note?: string };
  digital?: { vintage: string; fields: string[]; s: Record<string, (number | null)[]>; india?: (number | null)[] };
  /** CGWB stage of groundwater extraction (%), pipeline/build_groundwater.py */
  groundwater?: { year: number; unit: string; d: Record<string, number>; s: Record<string, number>; method?: string };
  /** Census 2011 D-02 migrants as % of population: [all migrants, from another state], pipeline/build_migration.py */
  migration?: { year: number; fields: string[]; d: Record<string, [number, number]>; s: Record<string, [number, number]>; method?: string; check?: string };
}
