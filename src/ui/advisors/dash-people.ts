// People and land: Rolls (people), Preceptor (knowledge), Heritage (culture & wellbeing), Fields (land).
import { fmt, num, esc, indian } from "./format";
import { hbar, stacked, legend, donut, dots, kpis, timeline, type BarRow, type Ev } from "./charts";
import { card, indBars, indSwitch, indCap, stateLink, distLink, note } from "./ui";
import {
  indById, stateShort, stateName, culture, districts, infra, wonders, nature, hazardZones, hazardEvents, states, stateAt,
  populationWeight, nationalFromDesc,
} from "./adata";
import { terrain, stateIdx, N } from "../../core/world";
import { Terrain } from "../../core/types";
import type { Dash } from "./registry";

const add = (root: HTMLElement, ...els: (HTMLElement | null)[]) => els.forEach((e) => e && root.appendChild(e));
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const census = { source: "Census of India 2011, district tables (PCA)", vintage: "2011" };

function districtBars(title: string, sub: string, field: "population" | "density" | "literacy", o: { asc?: boolean; n?: number; unit: string; color?: string; lens?: string }) {
  const rows = districts.filter((d) => typeof d.census2011?.[field] === "number")
    .sort((a, b) => (o.asc ? a.census2011![field]! - b.census2011![field]! : b.census2011![field]! - a.census2011![field]!)).slice(0, o.n ?? 15);
  return card({
    title, sub, cap: { ...census, note: "post-2011 districts inherit no figures" }, lens: o.lens,
    render: () => hbar(rows.map((d) => ({ label: `${d.name}, ${d.state}`, value: d.census2011![field]!, link: { ...distLink(d.id, d.name), tip: `${d.name} (${stateName(d.state)}): ${fmt(d.census2011![field]!, o.unit)}` } })),
      { title, fmt: (v) => fmt(v, o.unit), rank: true, labelW: 150, color: o.color }),
  });
}

// ----------------------------------------------------------------- People
export const people: Dash = (root) => {
  const p11 = indById.get("population_2011"), p25 = indById.get("population_2025_proj");
  const tot11 = p11 ? sum(Object.entries(p11.values).filter(([k]) => k !== "IN").map(([, v]) => v)) : 0;
  const tot25 = p25 ? sum(Object.entries(p25.values).filter(([k]) => k !== "IN").map(([, v]) => v)) : 0;
  const tfr = nationalFromDesc(indById.get("tfr")), sr = nationalFromDesc(indById.get("sex_ratio_2011"));
  add(root, card({
    title: "The rolls at a glance", wide: true, cap: [indCap(p11), indCap(p25), indCap(indById.get("tfr"))],
    render: () => kpis([
      { label: "Counted in 2011", value: indian(tot11) },
      { label: "Projected, March 2025", value: tot25 ? `${num(tot25 / 10, 1)} cr` : "—", sub: tot25 ? `${num(tot25, 0)} million` : undefined },
      { label: "Children per woman", value: tfr != null ? tfr.toFixed(1) : "—", sub: "replacement ≈ 2.1" },
      { label: "Women per 1,000 men", value: sr != null ? num(sr, 0) : "—", sub: "Census 2011" },
    ]),
  }));
  add(root,
    indSwitch(["population_2025_proj", "population_2011"], { title: "How many live in each state", labels: ["2025 projected", "2011 census"] }),
    indSwitch(["density_2011", "decadal_growth_2001_11", "urban_pct_2011", "elderly_pct_2021"], { title: "Crowding, growth and towns", labels: ["Density", "Growth 2001–11", "Urban share", "Aged 60+"] }),
    indBars("tfr", { title: "Total fertility rate", sub: "children per woman · replacement level ≈ 2.1" }));
  const s11 = indById.get("sex_ratio_2011"), srb = indById.get("sex_ratio_at_birth");
  if (s11 && srb) {
    const ids = Object.keys(srb.values).filter((k) => k !== "IN").sort((a, b) => srb.values[a] - srb.values[b]);
    add(root, card({
      title: "Daughters and sons", sub: "Overall sex ratio (2011) vs sex ratio at birth (2019-21), girls/women per 1,000 · lowest at-birth ratio first",
      cap: [indCap(s11), indCap(srb)], limit: 14, total: ids.length,
      controls: [{ id: "m", value: "b", options: [["b", "Map at birth"], ["s", "Map overall"]] }],
      lens: (c) => (c.v.m === "b" ? "ind:sex_ratio_at_birth" : "ind:sex_ratio_2011"),
      render: (c) => dots((c.expanded ? ids : ids.slice(0, 14)).map((id) => ({ label: stateShort(id), a: s11.values[id], b: srb.values[id], link: stateLink(id) })),
        { title: "Sex ratios", aLabel: "Overall 2011", bLabel: "At birth 2019-21", min: 750, max: 1150, fmt: (v) => num(v, 0) }),
    }));
  }
  add(root,
    districtBars("Most populous districts", "Census 2011 population", "population", { unit: "persons", lens: "dist:population" }),
    districtBars("Most crowded districts", "Persons per km², Census 2011", "density", { unit: "persons/km²", color: "#8a5a2b", lens: "dist:density" }));
  // language families
  const fam = new Map<string, number>();
  for (const l of culture.languages) fam.set(l.family, (fam.get(l.family) ?? 0) + l.speakersMn);
  const famCol: Record<string, string> = { "Indo-Aryan": "#b0562e", Dravidian: "#2f6f5e", "Tibeto-Burman": "#7a5aa0", Austroasiatic: "#c79a2e", Germanic: "#4d6f9a" };
  const langs = [...culture.languages].sort((a, b) => b.speakersMn - a.speakersMn).slice(0, 12);
  add(root, card({
    title: "Tongues of the realm", sub: "Speakers by language family and the largest languages (millions; some dialects are also counted inside larger groupings, so totals overlap)",
    cap: { source: "Census 2011 language tables (C-16), via culture.json", vintage: "2011" },
    render: () => donut([...fam.entries()].sort((a, b) => b[1] - a[1]).map(([f, v]) => ({ label: f, value: v, color: famCol[f] ?? "#888" })), { title: "Language families", center: `${num(sum([...fam.values()]) / 10, 0)} cr`, sub: "speakers", fmt: (v) => num(v, v < 10 ? 1 : 0) + " mn", size: 130 }) +
      hbar(langs.map((l) => ({ label: l.name, value: l.speakersMn, color: famCol[l.family], link: { tip: `${l.name} (${l.family}, ${l.script} script): ${num(l.speakersMn, 1)} million`, label: l.name } })), { title: "Largest languages", fmt: (v) => num(v, 0) + " mn", labelW: 90, rowH: 16 }),
  }));
};

// ----------------------------------------------------------------- Knowledge
export const knowledge: Dash = (root) => {
  add(root, indBars("literacy_2011", { title: "Literacy by state", limit: 12 }));
  const lit = districts.filter((d) => typeof d.census2011?.literacy === "number");
  const hi = [...lit].sort((a, b) => b.census2011!.literacy! - a.census2011!.literacy!).slice(0, 8);
  const lo = [...lit].sort((a, b) => a.census2011!.literacy! - b.census2011!.literacy!).slice(0, 8);
  const bars = (xs: typeof lit, color: string) => hbar(xs.map((d) => ({ label: `${d.name}, ${d.state}`, value: d.census2011!.literacy!, link: { ...distLink(d.id, d.name), tip: `${d.name} (${stateName(d.state)}): ${num(d.census2011!.literacy!, 1)}%` } })), { title: "District literacy", fmt: (v) => num(v, 0) + "%", max: 100, labelW: 150, color });
  add(root, card({
    title: "District extremes in literacy", sub: "Highest and lowest literacy among districts (ages 7+)", lens: "dist:literacy", cap: census,
    render: () => `<h4 class="mini">Most literate</h4>${bars(hi, "#2f6f5e")}<h4 class="mini">Least literate</h4>${bars(lo, "#a8402e")}`,
  }));
  add(root, indSwitch(["ger_higher_ed", "colleges_per_lakh", "women_internet_use_pct"], { title: "Colleges and connection", labels: ["Higher-ed GER", "Colleges per lakh", "Women online"] }));
  const ids = ["iit_count", "iim_count", "aiims_count"].map((i) => indById.get(i));
  if (ids.every(Boolean)) {
    const [iit, iim, aiims] = ids as NonNullable<(typeof ids)[number]>[];
    const sts = Object.keys(iit.values).filter((k) => k !== "IN" && (iit.values[k] || 0) + (iim.values[k] || 0) + (aiims.values[k] || 0) > 0)
      .sort((a, b) => (iit.values[b] + iim.values[b] + (aiims.values[b] || 0)) - (iit.values[a] + iim.values[a] + (aiims.values[a] || 0)));
    const cats = ["IITs", "IIMs", "AIIMS"], cols = ["#2f5d8a", "#b0562e", "#2f6f5e"];
    add(root, card({
      title: "Seats of higher learning", sub: `${num(sum(Object.values(iit.values)), 0)} IITs · ${num(sum(Object.values(iim.values)), 0)} IIMs · ${num(sum(Object.values(aiims.values)), 0)} AIIMS — count by state`,
      cap: [indCap(iit), indCap(iim), indCap(aiims)], limit: 14, total: sts.length,
      render: (c) => stacked((c.expanded ? sts : sts.slice(0, 14)).map((id) => ({ label: stateShort(id), values: [iit.values[id] || 0, iim.values[id] || 0, aiims.values[id] || 0], link: stateLink(id) })), cats, cols, { title: "Institutes", unit: "", fmt: (v) => num(v, 0) }) + legend(cats, cols),
    }));
  }
  const inst = infra.filter((x) => x.kind === "iit" || x.kind === "iim").sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
  add(root, card({
    title: "The institutes, by name", sub: "Click to fly to a campus", wide: true,
    cap: { source: "India Civ infrastructure layer (infra.json); Ministry of Education lists", vintage: "2024" },
    render: () => `<div class="chips">${inst.map((x) => `<button type="button" class="chip mk k-${x.kind}" data-sk="infra" data-sid="${esc(x.id)}" data-fly="${x.lon},${x.lat},60" data-tip="${esc(x.name)}" aria-label="${esc(x.name)}"><i>${x.kind.toUpperCase()}</i>${esc(x.name.replace(/^(Indian Institute of (Technology|Management)|IIT|IIM)\s*/, ""))}</button>`).join("")}</div>`,
  }));
};

// ----------------------------------------------------------------- Culture & wellbeing
const HZ_COL: Record<string, string> = { earthquake: "#8a5a2b", cyclone: "#2f5d8a", flood: "#3b7fa8", drought: "#c79a2e", landslide: "#6a5a44", heatwave: "#c0502e", tsunami: "#1f4e79", industrial: "#555", famine: "#7a6a3a" };
const ROMAN = ["", "I", "II", "III", "IV", "V"];

export const culturePage: Dash = (root) => {
  add(root, indBars("unesco_whs_count", { title: "World Heritage Sites by state", limit: 12, ref: false }));
  const kinds: Record<string, string> = { monument: "Monuments", temple: "Temples & shrines", fort: "Forts & palaces", natural: "Natural wonders", modern: "Modern marvels" };
  add(root, card({
    title: "Wonders of the realm", sub: `${wonders.length} wonders on the map · hover for the story, click to visit`, wide: true,
    cap: { source: "India Civ wonders layer (wonders.json); UNESCO & ASI lists", vintage: "2024" },
    render: () => Object.entries(kinds).map(([k, lab]) => {
      const ws = wonders.filter((w) => w.kind === k);
      if (!ws.length) return "";
      return `<h4 class="mini">${esc(lab)} <em>${ws.length}</em></h4><div class="chips">${ws.map((w) => {
        const st = stateAt(w.lon, w.lat);
        return `<button type="button" class="chip mk w-${k}" data-sk="wonder" data-sid="${esc(w.id)}" data-fly="${w.lon},${w.lat},40"${st ? ` data-hk="state" data-hid="${st}"` : ""} data-tip="${esc(`${w.name}${w.year ? ` (${w.year})` : ""} — ${w.blurb}`)}" aria-label="${esc(w.name)}">${esc(w.name)}</button>`;
      }).join("")}</div>`;
    }).join(""),
  }));
  add(root, indBars("domestic_tourist_visits_mn", { title: "Where pilgrims and travellers go", sub: "Domestic tourist visits, millions (2023)" }));
  // religion, population-weighted
  const rel = new Map<string, number>();
  let wsum = 0;
  for (const s of culture.states) {
    if (!s.religionPct) continue;
    const w = populationWeight(s.state);
    wsum += w;
    for (const [k, v] of Object.entries(s.religionPct)) rel.set(k, (rel.get(k) ?? 0) + v * w);
  }
  const relCol: Record<string, string> = { Hindu: "#d0812e", Muslim: "#2f7a4a", Christian: "#3b6fa8", Sikh: "#c7a22e", Buddhist: "#a0522d", Jain: "#8a6aa0", Other: "#8a8378" };
  if (wsum) add(root, card({
    title: "Faiths of the people", sub: "Religion shares, national (state shares weighted by Census 2011 population)",
    cap: { source: "Census of India 2011, religion tables (C-1), via culture.json; weighting by India Civ", vintage: "2011" },
    render: () => donut([...rel.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v / wsum, color: relCol[k] ?? "#888" })), { title: "Religions", center: "India", sub: "2011", fmt: (v) => num(v, v < 1 ? 2 : 1) + "%", size: 130 }),
  }));
  add(root, indSwitch(["imr", "life_expectancy", "stunting_pct", "anaemia_women_pct", "institutional_births_pct", "full_immunization_pct"],
    { title: "Health of the people", labels: ["Infant mortality", "Life expectancy", "Child stunting", "Anaemia (women)", "Institutional births", "Full immunisation"] }));
  // hazards
  const hzKinds = [...new Set(hazardZones.map((z) => z.kind))];
  add(root, card({
    title: "Lands at risk", sub: "Hazard zones on the map · click to show one", wide: true,
    cap: { source: "BIS seismic zoning (IS 1893), IMD cyclone & heatwave atlases, NDMA / RBA flood & drought, GSI landslide zonation (hazards.json)", vintage: "2016–2023", approx: true, note: "outlines are simplified" },
    render: () => hzKinds.map((k) => `<h4 class="mini"><i class="sw" style="background:${HZ_COL[k] ?? "#888"}"></i>${esc(k[0].toUpperCase() + k.slice(1))}</h4><ul class="hz">${hazardZones.filter((z) => z.kind === k).sort((a, b) => b.severity - a.severity).map((z) => {
      const ll = z.polygon.length ? [sum(z.polygon.map((p) => p[0])) / z.polygon.length, sum(z.polygon.map((p) => p[1])) / z.polygon.length] : null;
      return `<li class="mk" tabindex="0" role="button" data-sk="hazard" data-sid="${esc(z.id)}"${ll ? ` data-fly="${ll[0].toFixed(2)},${ll[1].toFixed(2)},500"` : ""} aria-label="${esc(z.label)}"><span class="sev" aria-label="severity ${z.severity} of 5">${"●".repeat(z.severity)}<s>${"●".repeat(5 - z.severity)}</s></span>${esc(z.label)}</li>`;
    }).join("")}</ul>`).join(""),
  }));
  if (hazardEvents.length) {
    const lanes = [...new Set(hazardEvents.map((e) => e.kind))].sort((a, b) => hazardEvents.filter((e) => e.kind === b).length - hazardEvents.filter((e) => e.kind === a).length);
    const from = Math.floor(Math.min(...hazardEvents.map((e) => e.year)) / 25) * 25, to = Math.max(2025, ...hazardEvents.map((e) => e.year));
    const evs: Ev[] = hazardEvents.map((e) => ({
      year: e.year, lane: lanes.indexOf(e.kind), color: HZ_COL[e.kind] ?? "#888", size: 3 + Math.min(9, Math.sqrt((e.deaths ?? 0) / 300)),
      label: `${e.name}, ${e.year}${e.deaths ? ` — ~${num(e.deaths, 0)} deaths` : ""}. ${e.blurb}`,
      link: { fly: [e.lon, e.lat, 250], sk: "hazard", sid: e.id, hk: "state", hid: stateAt(e.lon, e.lat) || undefined },
    }));
    const famine = hazardEvents.filter((e) => e.kind === "famine" && e.deaths);
    const lethal = [...hazardEvents].filter((e) => e.deaths && e.kind !== "famine").sort((a, b) => (b.deaths ?? 0) - (a.deaths ?? 0)).slice(0, 8);
    add(root, card({
      title: "A century of calamities", sub: `${hazardEvents.length} major disasters, ${Math.min(...hazardEvents.map((e) => e.year))}–${Math.max(...hazardEvents.map((e) => e.year))} · circle size ∝ lives lost · click to fly there`, wide: true,
      cap: { source: "NDMA, IMD, EM-DAT and historical records (hazards.json)", vintage: "1897–2024", approx: true },
      render: () => timeline(evs, { title: "Disaster timeline", lanes: lanes.map((l) => l[0].toUpperCase() + l.slice(1)), from, to }) +
        `<h4 class="mini">Deadliest</h4>` + hbar(lethal.map((e) => ({ label: `${e.name} (${e.year})`, value: e.deaths!, color: HZ_COL[e.kind], link: { fly: [e.lon, e.lat, 250], sk: "hazard", sid: e.id, tip: `${e.name}: ~${num(e.deaths!, 0)} deaths. ${e.blurb}`, label: e.name } })), { title: "Deadliest", fmt: (v) => indian(v), labelW: 170, rowH: 16 }) +
        (famine.length ? `<p class="hint">Not drawn to scale: ${famine.map((e) => `${esc(e.name)} (${e.year}), ~${indian(e.deaths!)} lives`).join("; ")}.</p>` : ""),
    }));
  }
  const sz = indById.get("seismic_zone_max");
  if (sz) add(root, card({
    title: "Highest earthquake zone in each state", sub: "BIS seismic zones: II = least severe, V = most severe", lens: "ind:seismic_zone_max", cap: indCap(sz),
    render: () => [5, 4, 3, 2].map((z) => {
      const ids = Object.keys(sz.values).filter((k) => k !== "IN" && Math.round(sz.values[k]) === z).sort((a, b) => stateName(a).localeCompare(stateName(b)));
      if (!ids.length) return "";
      return `<h4 class="mini"><i class="sw" style="background:${["", "", "#d8c79a", "#c79a5e", "#a8653a", "#7a3a22"][z]}"></i>Zone ${ROMAN[z]} <em>${ids.length} states & UTs</em></h4><div class="chips">${ids.map((id) =>
        `<button type="button" class="chip mk" data-hk="state" data-hid="${id}" data-sk="state" data-sid="${id}" aria-label="${esc(stateName(id))}">${esc(stateShort(id))}</button>`).join("")}</div>`;
    }).join(""),
  }));
};

// ----------------------------------------------------------------- Land
const TERRAIN_NAMES: Partial<Record<Terrain, [string, string]>> = {
  [Terrain.Grassland]: ["Grassland", "#7da34a"], [Terrain.Plains]: ["Plains", "#c2b05a"], [Terrain.Farmland]: ["Farmland", "#a8b846"], [Terrain.Desert]: ["Desert", "#e0c27a"],
  [Terrain.SaltFlat]: ["Salt flat", "#e8e2d0"], [Terrain.Scrub]: ["Scrub", "#a99a5e"], [Terrain.Forest]: ["Forest", "#3f7a3a"], [Terrain.Jungle]: ["Jungle", "#2a5e2e"],
  [Terrain.Mangrove]: ["Mangrove", "#3d6e57"], [Terrain.Marsh]: ["Marsh", "#6a8a6a"], [Terrain.Hills]: ["Hills", "#9a7a4a"], [Terrain.Mountains]: ["Mountains", "#7a6a5e"],
  [Terrain.Snow]: ["Snow & ice", "#dfe6ec"], [Terrain.ColdDesert]: ["Cold desert", "#b8a690"], [Terrain.Beach]: ["Beach", "#e6d39a"], [Terrain.Lake]: ["Lakes", "#4a7fb0"],
  [Terrain.Coast]: ["Coastal water", "#5e94c0"],
};

export const land: Dash = (root) => {
  add(root, indSwitch(["forest_cover_pct", "net_sown_area_pct", "net_irrigated_pct"], { title: "Forest, field and water", labels: ["Forest cover", "Net sown area", "Irrigated cropland"] }));
  // terrain composition of India hexes
  const counts = new Map<number, number>();
  let tot = 0;
  for (let i = 0; i < N; i++) {
    if (!stateIdx[i]) continue;
    const t = terrain[i];
    if (t === Terrain.Ocean || t === Terrain.OutsideLand) continue;
    counts.set(t, (counts.get(t) ?? 0) + 1); tot++;
  }
  const tr: BarRow[] = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t, c]) => ({
    label: TERRAIN_NAMES[t as Terrain]?.[0] ?? Terrain[t] ?? String(t), value: (c / tot) * 100, color: TERRAIN_NAMES[t as Terrain]?.[1],
    link: { tip: `${TERRAIN_NAMES[t as Terrain]?.[0] ?? Terrain[t]}: ${num(c, 0)} hexes (${num((c / tot) * 100, 1)}%)`, label: Terrain[t] },
  }));
  add(root, card({
    title: "The lie of the land", sub: `Terrain of India's ${num(tot, 0)} map hexes, % of hexes`, lens: "terrain", lensLabel: "Terrain lens",
    cap: { source: "India Civ world grid (world.json): rule-based from Terrarium elevation (SRTM, GMTED2010, ETOPO1), Natural Earth and hand-drawn regions", vintage: "pipeline build", note: "a game-map classification, not an official land-use survey" },
    render: () => hbar(tr, { title: "Terrain composition", fmt: (v) => num(v, 1) + "%", labelW: 100, rowH: 16 }),
  }));
  add(root, indBars("area_km2", { title: "Area by state", limit: 12 }));
  // parks by state
  const pk = ["tiger-reserve", "national-park", "biosphere", "ramsar"], pkL = ["Tiger reserves", "National parks", "Biosphere reserves", "Ramsar wetlands"], pkC = ["#c0702e", "#3f7a3a", "#7a5aa0", "#3b7fa8"];
  const by = new Map<string, number[]>();
  for (const p of nature.parks) {
    const s = stateAt(p.lon, p.lat); if (!s) continue;
    const k = pk.indexOf(p.kind); if (k < 0) continue;
    const v = by.get(s) ?? [0, 0, 0, 0]; v[k]++; by.set(s, v);
  }
  const ids = [...by.keys()].sort((a, b) => sum(by.get(b)!) - sum(by.get(a)!));
  add(root, card({
    title: "Wild places by state", sub: `${nature.parks.length} parks & reserves on the map (marked sites; a state's count is by the site's centre point)`, limit: 14, total: ids.length,
    cap: { source: "NTCA tiger reserves, WII national parks, MoEFCC biosphere reserves, Ramsar list (nature.json)", vintage: "2024" },
    render: (c) => stacked((c.expanded ? ids : ids.slice(0, 14)).map((id) => ({ label: stateShort(id), values: by.get(id)!, link: stateLink(id) })), pkL, pkC, { title: "Parks by state", unit: "", fmt: (v) => num(v, 0) }) + legend(pkL, pkC),
  }));
  add(root, indBars("coastline_km", { title: "Coastline by state", sub: "km, 2023-24 re-measurement" }));
  void states;
};

export { note };
