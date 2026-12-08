// Preview cards for shared links (#99): writes og/views.json, the title, description and picture the Worker puts in
// the page's preview tags for a link to a state, city, district, wonder, lens, the history map or the quiz
// (worker/preview.js). States and the key views have their own 1200 x 630 picture in public/og/ (made by
// scripts/og/make.mjs); a city, district or wonder uses its state's picture, and any other view the site's own og.jpg.
// Run by `npm run build:web` after Vite. Usage: node scripts/og/views.mjs [outDir]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { stateAt } from "../pages/build.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const json = (f) => JSON.parse(readFileSync(join(root, f), "utf8"));
const TAG = "India as a strategy map, from real data";

/** 4,96,00,000 -> "4.96 crore", 3,68,42 -> "36,842" (Indian units, as the map shows them) */
export function people(n) {
  if (!(n > 0)) return "";
  if (n >= 1e7) return `${(n / 1e7).toFixed(n >= 1e9 ? 0 : 2).replace(/\.?0+$/, "")} crore`;
  if (n >= 1e5) return `${(n / 1e5).toFixed(1).replace(/\.0$/, "")} lakh`;
  return Math.round(n).toLocaleString("en-IN");
}
const join2 = (...p) => p.filter(Boolean).join(" · ");
/** a description, kept short enough that previews show it whole */
const clip = (s, n = 190) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…");

/** The lens list as of this build: lenses.json is a snapshot from the map, but the indicator lenses (one per
 *  data/indicators.json entry) and the monsoon lenses (named for the season in data/monsoon.json) change with the
 *  monthly data refresh, so their names and descriptions are taken from the data files here. */
export function lensesNow(lenses, indicators = [], monsoon = null) {
  const ind = new Map(indicators.map((i) => [i.id, i]));
  const out = lenses.filter((l) => !l.id.startsWith("ind:") || ind.has(l.id.slice(4).replace(/:state$/, "")))
    .map((l) => {
      if (l.id.startsWith("ind:")) { const i = ind.get(l.id.slice(4)); return i ? { id: l.id, name: i.label, desc: i.description } : l; }
      if (l.id.startsWith("monsoon") && monsoon?.season) return { ...l, name: l.name.replace(/Monsoon \d{4}/, `Monsoon ${monsoon.season}`) };
      return l;
    });
  for (const i of indicators) if (!out.some((l) => l.id === "ind:" + i.id)) out.push({ id: "ind:" + i.id, name: i.label, desc: i.description });
  return out;
}

export function buildViews({ states, cities, districts, wonders, lenses, indicators = [], monsoon = null, hasImage }) {
  const img = (name) => (hasImage(name) ? `/og/${name}.jpg` : "/og.jpg");
  const stateImg = (id) => img(`state-${id}`);
  const stateName = new Map(states.map((s) => [s.id, s.name]));
  const v = {};
  for (const s of states) {
    const kind = s.type === "state" ? "state" : "union territory";
    v[`state:${s.id}`] = {
      t: `${s.name} on the map`,
      d: clip(join2(`The ${kind} of ${s.name}`, s.capital && `capital ${s.capital}`, s.population && `${people(s.population)} people (2011)`, s.literacy && `literacy ${s.literacy}%`) + `. Its districts, cities and data on indiaciv, ${TAG}.`),
      img: stateImg(s.id), alt: `${s.name} highlighted on a hex map of India`,
    };
  }
  for (const c of cities) {
    const st = stateName.get(c.state) ?? "";
    v[`city:${c.id}`] = {
      t: `${c.name}${st ? ", " + st : ""}`,
      d: clip(join2(c.title, c.population && `${people(c.population)} people (2011)`, st) + `. ${c.name} on indiaciv, ${TAG}.`),
      img: stateImg(c.state), alt: `${st || c.name} on a hex map of India`,
    };
  }
  for (const d of districts) {
    const st = stateName.get(d.state) ?? "", c = d.census2011 ?? {};
    v[`district:${d.id}`] = {
      t: `${d.name} district${st ? ", " + st : ""}`,
      d: clip(join2(d.hq && `Headquarters ${d.hq}`, c.population && `${people(c.population)} people (2011)`, c.literacy && `literacy ${c.literacy}%`) + `. ${d.name} on indiaciv, ${TAG}.`),
      img: stateImg(d.state), alt: `${st || d.name} on a hex map of India`,
    };
  }
  for (const w of wonders) {
    const s = stateAt(w.lon, w.lat);
    v[`wonder:${w.id}`] = { t: w.name, d: clip(`${w.blurb ?? ""} ${w.name} on indiaciv, ${TAG}.`.trim()), img: s ? stateImg(s) : "/og.jpg", alt: `${stateName.get(s) ?? "India"} on a hex map of India` };
  }
  for (const l of lensesNow(lenses, indicators, monsoon)) {
    v[`lens:${l.id}`] = { t: `India: ${l.name}`, d: clip(`${l.desc ? l.desc + " " : ""}Every state and district on a hex map. On indiaciv, ${TAG}.`), img: img(`lens-${l.id.replace(/[^a-z0-9-]/gi, "_")}`), alt: `${l.name} on a hex map of India` };
  }
  v["mode:history"] = { t: "4,600 years of India on one map", d: "Watch empires rise and fall from 2600 BCE to today, year by year, on a hex map of India. On indiaciv, " + TAG + ".", img: img("history"), alt: "Empires of India on a hex map" };
  v["quiz"] = { t: "Guess the district: a daily India map quiz", d: "One district a day, the same for everyone. Six guesses, with distance, direction and clues. On indiaciv, " + TAG + ".", img: img("quiz"), alt: "A district's shape on a hex map of India" };
  return v;
}

export function loadInputs(pub = join(root, "public", "og")) {
  return {
    states: json("data/states.json"), cities: json("data/cities.json"), districts: json("data/districts.json"), wonders: json("data/wonders.json"),
    lenses: JSON.parse(readFileSync(join(root, "scripts", "og", "lenses.json"), "utf8")),
    indicators: json("data/indicators.json").indicators, monsoon: json("data/monsoon.json").data,
    hasImage: (name) => existsSync(join(pub, name + ".jpg")),
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = join(resolve(root, process.argv[2] ?? "dist-web"), "og");
  const views = buildViews(loadInputs());
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "views.json"), JSON.stringify(views));
  const own = Object.values(views).filter((x) => x.img !== "/og.jpg").length;
  console.log(`og: ${Object.keys(views).length} preview cards (${own} with a state's or view's own picture) in ${join(out, "views.json")}`);
}
