import { report } from "./report";

// Web (hosted) build: data JSON ships as separate content-hashed assets (long-cacheable), fetched in parallel at boot.
const urls = import.meta.glob(
  ["../../data/world.json", "../../data/states.json", "../../data/cities.json", "../../data/wonders.json", "../../data/resources.json",
   "../../data/infra.json", "../../data/routes.json", "../../data/history.json", "../../data/culture.json", "../../data/nature.json",
   "../../data/districts.json", "../../data/sources.json", "../../data/indicators.json", "../../data/military.json", "../../data/hazards.json", "../../data/commerce.json", "../../data/railnet.json", "../../data/roadnet.json",
   "../../data/elections.json", "../../data/elhist.json", "../../data/monsoon.json", "../../data/layers.json"],
  { eager: true, query: "?url", import: "default" },
) as Record<string, string>;
export async function loadRaw(progress?: (p: number) => void): Promise<Record<string, unknown>> {
  const entries = Object.entries(urls); let done = 0;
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
