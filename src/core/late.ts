// Data the web build fetches after the map first appears instead of at startup.
//
// LATE_FILES: whole files (#49). The one list: data.ts loads them, vite.config.ts leaves them out of the startup
// preloads, and data-web.ts must list the same files in its lateUrls glob (import.meta.glob only takes literal patterns;
// the build fails if the two disagree).
export const LATE_FILES = ["roadnet"] as const;
export type LateFile = (typeof LATE_FILES)[number];

// DETAILS: the parts of startup files that only panels and some lenses read (#74, #75). At build time vite.config.ts
// moves them out of `<name>-<hash>.json` into a sibling `<name>.d-<hash>.json` with splitDetail; data.ts fetches that
// once the map has appeared and puts the fields back with mergeDetail, so after loadDetails() the data is whole again.
// Paths are dotted; `keep` paths stay in the startup file although their parent moves (search
// shows a district's population). `each`: the file is an array of records with an `id`, and the paths apply to each
// record; otherwise they apply to the file's top-level object. What stays is what the opening map, search, the top bar
// and the lens menu's names need (a lens's season or year, a party list).
export interface DetailSpec { each?: boolean; move: string[]; keep?: string[] }
export const DETAILS = {
  districts: { each: true, move: ["census2011", "nfhs5", "economy", "notes", "dataNote"], keep: ["census2011.population"] },
  cities: { each: true, move: ["ranks", "peers", "facts", "area", "workers"] },
  elections: { move: ["pcs", "cells"] },
  elhist: { move: ["pcs", "ae"] },
  monsoon: { move: ["data.d", "data.s"] },
  // (digital's small state table stays: the lens menu checks it to list the digital lenses)
  layers: { move: ["pm25.d", "pm25.s", "crops.d", "motherTongue.d", "groundwater.d", "groundwater.s", "migration.d", "migration.s"] },
} satisfies Record<string, DetailSpec>;
export type DetailFile = keyof typeof DETAILS;
export const DETAIL_FILES = Object.keys(DETAILS) as DetailFile[];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const getPath = (o: Obj, p: string[]): unknown => p.reduce<unknown>((a, k) => (isObj(a) ? a[k] : undefined), o);
function setPath(o: Obj, p: string[], v: unknown) {
  let a = o; for (const k of p.slice(0, -1)) { if (!isObj(a[k])) a[k] = {}; a = a[k] as Obj; }
  a[p[p.length - 1]] = v;
}
function delPath(o: Obj, p: string[]) {
  const parent = getPath(o, p.slice(0, -1)); if (!isObj(parent)) return;
  delete parent[p[p.length - 1]];
  if (p.length > 1 && !Object.keys(parent).length) delPath(o, p.slice(0, -1)); // no empty shells left behind
}

/** one record (or a whole file) split into what startup needs and the detail fields (absent when there are none) */
function splitOne(rec: Obj, spec: DetailSpec): [Obj, Obj | null] {
  const light: Obj = structuredClone(rec), detail: Obj = {};
  for (const m of spec.move) { const p = m.split("."), v = getPath(light, p); if (v !== undefined) { setPath(detail, p, v); delPath(light, p); } }
  for (const k of spec.keep ?? []) { const p = k.split("."), v = getPath(detail, p); if (v !== undefined) { setPath(light, p, v); delPath(detail, p); } }
  return [light, Object.keys(detail).length ? detail : null];
}
/** build time: a file without its detail fields, and the detail fields (by record id for `each` files) */
export function splitDetail(data: unknown, spec: DetailSpec): { light: unknown; detail: Obj } {
  if (!spec.each) {
    if (!isObj(data)) throw new Error("a DETAILS file without `each` must be a JSON object");
    const [light, detail] = splitOne(data, spec); return { light, detail: detail ?? {} };
  }
  if (!Array.isArray(data)) throw new Error("a DETAILS file with `each` must be an array of records");
  const detail: Record<string, Obj> = {};
  const light = data.map((r) => {
    if (!isObj(r) || typeof r.id !== "string") return r;
    const [l, d] = splitOne(r, spec); if (d) detail[r.id] = d; return l;
  });
  return { light, detail };
}
/** run time: put detail fields back into a record or file object, in place (objects are merged key by key at every
 *  level, anything else is replaced) */
export function mergeDetail(rec: Obj, d: Obj) {
  for (const [k, v] of Object.entries(d)) { if (isObj(v) && isObj(rec[k])) mergeDetail(rec[k] as Obj, v); else rec[k] = v; }
}
