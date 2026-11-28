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
  populationEst2024?: number;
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
  | "agri" | "mining" | "energy" | "steel" | "petro" | "diamond" | "tea" | "fishing" | "aviation";

export interface City {
  id: string; name: string; state: string; // state id
  lat: number; lon: number;
  population: number;          // urban agglomeration, 2011 census
  populationEst?: number;      // recent estimate
  gdpUsdBn?: number;           // metro GDP estimate if known
  tier: 1 | 2 | 3 | 4;         // 1 megacity ... 4 small
  capital?: "national" | "state";
  title?: string;              // flavour e.g. "Silicon Plateau" (original wording)
  districts: { type: DistrictType; name: string }[];
  yields: { food: number; production: number; gold: number; science: number; culture: number; faith: number }; // 1-30 game-style
  facts?: string[];            // 1-3 short facts
}

export interface Wonder { id: string; name: string; lat: number; lon: number; kind: "monument" | "temple" | "fort" | "natural" | "modern"; year?: string; blurb: string; }
export interface Resource { id: string; kind: string; lat: number; lon: number; label?: string } // kind: coal, iron, oil, gas, tea, coffee, spices, cotton, rice, wheat, sugarcane, bauxite, diamonds, gold, fish, rubber, jute, uranium, marble
export interface Infra { id: string; kind: "port" | "airport" | "power-coal" | "power-hydro" | "power-nuclear" | "power-solar" | "power-wind" | "dam" | "spaceport" | "iit" | "iim" | "refinery"; name: string; lat: number; lon: number; capacity?: string }
export interface Route { id: string; kind: "rail" | "expressway" | "air"; name?: string; cities: string[] } // city ids in order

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
