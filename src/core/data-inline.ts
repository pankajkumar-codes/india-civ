// Single-file build: every data JSON is bundled into the page.
const files = import.meta.glob(
  ["../../data/world.json", "../../data/states.json", "../../data/cities.json", "../../data/wonders.json", "../../data/resources.json",
   "../../data/infra.json", "../../data/routes.json", "../../data/history.json", "../../data/culture.json", "../../data/nature.json",
   "../../data/districts.json", "../../data/sources.json", "../../data/indicators.json", "../../data/military.json", "../../data/hazards.json", "../../data/commerce.json", "../../data/railnet.json", "../../data/roadnet.json",
   "../../data/elections.json", "../../data/elhist.json", "../../data/monsoon.json", "../../data/layers.json"],
  { eager: true, import: "default" },
) as Record<string, unknown>;
/** data available synchronously at module-evaluation time (the single-file build evaluates every module up front) */
export const inlineRaw: Record<string, unknown> | null = Object.fromEntries(Object.entries(files).map(([k, v]) => [k.replace(/^.*\/(.+)\.json$/, "$1"), v]));
