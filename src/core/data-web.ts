import { report } from "./report";
import { LATE_FILES, type LateFile, type DetailFile } from "./late";
import districtsUrl from "../../data/districts.json?split=light&url";
import districtsDetailUrl from "../../data/districts.json?split=detail&url";
import citiesUrl from "../../data/cities.json?split=light&url";
import citiesDetailUrl from "../../data/cities.json?split=detail&url";
import electionsUrl from "../../data/elections.json?split=light&url";
import electionsDetailUrl from "../../data/elections.json?split=detail&url";
import elhistUrl from "../../data/elhist.json?split=light&url";
import elhistDetailUrl from "../../data/elhist.json?split=detail&url";
import monsoonUrl from "../../data/monsoon.json?split=light&url";
import monsoonDetailUrl from "../../data/monsoon.json?split=detail&url";
import layersUrl from "../../data/layers.json?split=light&url";
import layersDetailUrl from "../../data/layers.json?split=detail&url";

// Web (hosted) build: data JSON ships as separate content-hashed assets (long-cacheable), fetched in parallel at boot.
const urls = import.meta.glob(
  ["../../data/world.json", "../../data/states.json", "../../data/wonders.json", "../../data/resources.json",
   "../../data/infra.json", "../../data/routes.json", "../../data/history.json", "../../data/culture.json", "../../data/nature.json",
   "../../data/sources.json", "../../data/indicators.json", "../../data/military.json", "../../data/hazards.json", "../../data/commerce.json", "../../data/railnet.json"],
  { eager: true, query: "?url", import: "default" },
) as Record<string, string>;
// these start without their detail fields (DETAILS in core/late.ts, #74, #75); loadDetail fetches those later
const lightUrls: Record<DetailFile, string> = { districts: districtsUrl, cities: citiesUrl, elections: electionsUrl, elhist: elhistUrl, monsoon: monsoonUrl, layers: layersUrl };
for (const [n, u] of Object.entries(lightUrls)) urls[`../../data/${n}.json`] = u;
const detailUrls: Record<DetailFile, string> = {
  districts: districtsDetailUrl, cities: citiesDetailUrl, elections: electionsDetailUrl, elhist: elhistDetailUrl, monsoon: monsoonDetailUrl, layers: layersDetailUrl,
};
const detailP = new Map<DetailFile, Promise<unknown>>();
/** the detail fields of one file, by record id (fetched once; a second call reuses the first fetch) */
export function loadDetail(name: DetailFile): Promise<unknown> {
  let p = detailP.get(name);
  if (!p) {
    p = fetch(detailUrls[name]).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .catch((e) => { console.warn("data load failed", name + " details", e); report("data", e, { file: name + ".d" }); throw e; });
    detailP.set(name, p);
  }
  return p;
}
// Fetched once the map first appears, so it does not slow the first paint. Must list exactly the files in LATE_FILES
// (core/late.ts); vite.config.ts fails the build if one is missing here. A late file also listed above is skipped at
// startup by loadRaw, so the overlap costs nothing.
const lateUrls = import.meta.glob(["../../data/roadnet.json"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
export function loadLate(name: LateFile): Promise<unknown> {
  const url = Object.entries(lateUrls).find(([k]) => k.endsWith(`/${name}.json`))?.[1];
  if (!url) return Promise.reject(new Error(`no late data file ${name}`));
  return fetch(url).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .catch((e) => { console.warn("data load failed", name, e); report("data", e, { file: name }); throw e; });
}
export async function loadRaw(progress?: (p: number) => void): Promise<Record<string, unknown>> {
  const isLate = (k: string) => (LATE_FILES as readonly string[]).includes(k.replace(/^.*\/(.+)\.json$/, "$1"));
  const entries = Object.entries(urls).filter(([k]) => !isLate(k)); let done = 0;
  const out: Record<string, unknown> = {};
  await Promise.all(entries.map(async ([k, url]) => {
    const name = k.replace(/^.*\/(.+)\.json$/, "$1");
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      out[name] = await r.json();
    } catch (e) { console.warn("data load failed", name, e); report("data", e, { file: name }); }
    done++; progress?.(done / entries.length);
  }));
  return out;
}
