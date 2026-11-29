// Civilopedia: full-screen browsable encyclopedia of every dataset, with search, sorting and "Show on map".
import { app, emit, type Selection, type Layers } from "../state";
import { states, cities, wonders, resources, infra, routes, history, culture, nature, stateById, cityById, districts, military, hazards } from "../core/data";
import { projectLonLat } from "../core/geo";
import { stateIdAtLL, worldStates } from "../core/world";
import { RESOURCE_INFO, INFRA_LABEL } from "../core/lore";
import { fmtYear, llOf } from "../render/scene";
import { badgeURL, DISTRICT_COLOR, RESOURCE_COLOR, INFRA_COLOR, SITE_COLOR, PARK_COLOR, MIL_COLOR } from "../render/icons";
import { HAZARD_COLOR } from "../render/lens";
import { languageColor } from "../render/lens";
import { flyTo, fitScale, INDIA_BOX } from "../view";
import { $, esc, fmtBig } from "./hud";
import { select, setStateTab } from "./panel";

type Row = Record<string, unknown>;
interface Col { k: string; label: string; get: (r: Row) => string | number | undefined; num?: boolean; fmt?: (v: number) => string; wide?: boolean }
interface Cat { id: string; label: string; icon: string; rows: () => Row[]; cols: Col[]; show?: (r: Row) => void; iconOf?: (r: Row) => string; name: (r: Row) => string }

const n0 = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 0 });
const n1 = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 1 });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");
const stOf = (lon: number, lat: number) => { const id = stateIdAtLL(lon, lat); return stateById.get(id)?.name ?? worldStates.find((w) => w.id === id)?.name ?? ""; };
const ll = (r: Row) => r as unknown as { lon: number; lat: number };
const dc = (r: Row) => ((r.census2011 ?? {}) as Record<string, number | undefined>);
const dn = (r: Row) => ((r.nfhs5 ?? {}) as Record<string, number | undefined>);

function close() { $("pedia").hidden = true; }
function toMap(mode: "map" | "history") { if (app.mode !== mode) { app.mode = mode; emit("mode"); } }
function go(sel: Selection, mode: "map" | "history" = "map", year?: number) {
  close(); toMap(mode); if (year !== undefined) { app.year = year; app.yearTouched = true; emit("year"); } select(sel);
}
function layerOn(k: keyof Layers) { if (!app.layers[k]) { app.layers[k] = true; emit("layers"); } }
function flyLL(lon: number, lat: number, s?: number) { const [x, y] = projectLonLat(lon, lat); flyTo(x, y, s); }

const CATS: Cat[] = [
  { id: "states", label: "States & UTs", icon: badgeURL("heritage", "#3f7fb6", 20, "hex"), rows: () => states as unknown as Row[], name: (r) => String(r.name),
    cols: [
      { k: "name", label: "Name", get: (r) => String(r.name) }, { k: "type", label: "Type", get: (r) => (r.type === "ut" ? "UT" : "State") },
      { k: "capital", label: "Capital", get: (r) => String(r.capital) },
      { k: "pop", label: "Population", get: (r) => Number(r.populationProj2025 || r.population), num: true, fmt: fmtBig },
      { k: "area", label: "Area km²", get: (r) => Number(r.areaKm2), num: true, fmt: n0 },
      { k: "gsdp", label: "GSDP $bn", get: (r) => Number(r.gsdpUsdBn), num: true, fmt: n1 },
      { k: "pc", label: "Per capita $", get: (r) => Number(r.perCapitaUsd), num: true, fmt: n0 },
      { k: "lit", label: "Literacy %", get: (r) => Number(r.literacy), num: true, fmt: n1 },
      { k: "lang", label: "Languages", get: (r) => (r.languages as string[]).join(", ") },
    ], show: (r) => go({ kind: "state", id: String(r.id) }) },
  { id: "cities", label: "Cities", icon: badgeURL("government", "#14213a", 20), rows: () => cities as unknown as Row[], name: (r) => String(r.name),
    cols: [
      { k: "name", label: "Name", get: (r) => String(r.name) }, { k: "title", label: "Title (by rule)", get: (r) => String(r.title ?? "") },
      { k: "state", label: "State", get: (r) => stateById.get(String(r.state))?.name ?? String(r.state) },
      { k: "tier", label: "Tier", get: (r) => Number(r.tier), num: true, fmt: n0 },
      { k: "pop", label: "Population", get: (r) => Number(r.population), num: true, fmt: fmtBig },
      { k: "gdp", label: "Economy est. ₹ cr", get: (r) => ((r.counts as { gold: number | null } | undefined)?.gold ?? undefined), num: true, fmt: n0 },
      { k: "dist", label: "Districts", get: (r) => (r.districts as { name: string }[]).map((d) => d.name).join(", "), wide: true },
    ], show: (r) => go({ kind: "city", id: String(r.id) }) },
  { id: "districts", label: "Districts", icon: badgeURL("district", "#5a4a7a", 20, "hex"), rows: () => districts as unknown as Row[], name: (r) => String(r.name),
    cols: [
      { k: "name", label: "District", get: (r) => String(r.name) }, { k: "state", label: "State", get: (r) => stateById.get(String(r.state))?.name ?? String(r.state) },
      { k: "hq", label: "HQ", get: (r) => String(r.hq ?? "") }, { k: "formed", label: "Formed", get: (r) => (r.formed === "pre-2011" ? "≤2011" : String(r.formed ?? "")) },
      { k: "pop", label: "Pop. 2011", get: (r) => dc(r).population, num: true, fmt: fmtBig },
      { k: "area", label: "Area km²", get: (r) => r.areaKm2 as number | undefined, num: true, fmt: n0 },
      { k: "dens", label: "Density", get: (r) => dc(r).density, num: true, fmt: n0 },
      { k: "lit", label: "Literacy %", get: (r) => dc(r).literacy, num: true, fmt: n1 },
      { k: "sr", label: "Sex ratio", get: (r) => dc(r).sexRatio, num: true, fmt: n0 },
      { k: "csr", label: "Child SR", get: (r) => dc(r).childSexRatio, num: true, fmt: n0 },
      { k: "urb", label: "Urban %", get: (r) => dc(r).urbanPct, num: true, fmt: n1 },
      { k: "st", label: "ST %", get: (r) => dc(r).stPct, num: true, fmt: n1 },
      { k: "stunt", label: "Stunting %", get: (r) => dn(r).stunted_u5_pct, num: true, fmt: n1 },
      { k: "inst", label: "Inst. births %", get: (r) => dn(r).institutional_births_pct, num: true, fmt: n1 },
      { k: "imm", label: "Immunised %", get: (r) => dn(r).full_immunization_12_23m_pct, num: true, fmt: n1 },
      { k: "fuel", label: "Clean fuel %", get: (r) => dn(r).clean_cooking_fuel_pct, num: true, fmt: n1 },
      { k: "san", label: "Sanitation %", get: (r) => dn(r).improved_sanitation_pct, num: true, fmt: n1 },
      { k: "wlit", label: "Women literate %", get: (r) => dn(r).women_literate_pct, num: true, fmt: n1 },
      { k: "crops", label: "Main crops", get: (r) => (((r.economy as { mainCrops?: string[] }) ?? {}).mainCrops ?? []).join(", "), wide: true },
    ], show: (r) => { layerOn("admin"); go({ kind: "district", id: String(r.id) }); } },
  { id: "wonders", label: "Wonders", icon: badgeURL("monument", "#6a2a5a", 20, "diamond"), rows: () => wonders as unknown as Row[], name: (r) => String(r.name),
    iconOf: (r) => badgeURL(String(r.kind), "#6a2a5a", 20, "diamond"),
    cols: [{ k: "name", label: "Name", get: (r) => String(r.name) }, { k: "kind", label: "Kind", get: (r) => cap(String(r.kind)) }, { k: "year", label: "Year", get: (r) => String(r.year ?? "") },
      { k: "st", label: "State", get: (r) => stOf(ll(r).lon, ll(r).lat) }, { k: "blurb", label: "About", get: (r) => String(r.blurb ?? ""), wide: true }],
    show: (r) => go({ kind: "wonder", id: String(r.id) }) },
  { id: "empires", label: "Empires", icon: badgeURL("capital", "#7a2f3a", 20), rows: () => history.empires as unknown as Row[], name: (r) => String(r.name),
    iconOf: (r) => badgeURL("capital", String(r.color || "#7a2f3a"), 20),
    cols: [{ k: "name", label: "Name", get: (r) => String(r.name) }, { k: "start", label: "From", get: (r) => Number(r.start), num: true, fmt: fmtYear }, { k: "end", label: "To", get: (r) => Number(r.end), num: true, fmt: fmtYear },
      { k: "cap", label: "Capital", get: (r) => String(r.capital ?? "") }, { k: "rulers", label: "Rulers", get: (r) => ((r.rulers as string[]) ?? []).join(", ") }, { k: "blurb", label: "About", get: (r) => String(r.blurb ?? ""), wide: true }],
    show: (r) => go({ kind: "empire", id: String(r.id) }, "history", Math.round((Number(r.start) + Number(r.end)) / 2)) },
  { id: "eras", label: "Eras", icon: badgeURL("column", "#8a5a3a", 20), rows: () => history.eras as unknown as Row[], name: (r) => String(r.name),
    cols: [{ k: "name", label: "Era", get: (r) => String(r.name) }, { k: "start", label: "From", get: (r) => Number(r.start), num: true, fmt: fmtYear }, { k: "end", label: "To", get: (r) => Number(r.end), num: true, fmt: fmtYear }, { k: "blurb", label: "About", get: (r) => String(r.blurb ?? ""), wide: true }],
    show: (r) => { close(); select(null); toMap("history"); app.year = Math.round((Number(r.start) + Number(r.end)) / 2); app.yearTouched = true; emit("year"); flyTo((INDIA_BOX.x0 + INDIA_BOX.x1) / 2, (INDIA_BOX.y0 + INDIA_BOX.y1) / 2, fitScale()); } },
  { id: "sites", label: "Historic sites", icon: badgeURL("fort", "#8a6a4a", 20), rows: () => history.sites as unknown as Row[], name: (r) => String(r.name),
    iconOf: (r) => badgeURL(String(r.kind), SITE_COLOR[String(r.kind)] ?? "#7a5a3a", 20),
    cols: [{ k: "name", label: "Name", get: (r) => String(r.name) }, { k: "kind", label: "Kind", get: (r) => cap(String(r.kind)) }, { k: "period", label: "Period", get: (r) => String(r.period ?? "") },
      { k: "st", label: "State", get: (r) => stOf(ll(r).lon, ll(r).lat) }, { k: "blurb", label: "About", get: (r) => String(r.blurb ?? ""), wide: true }],
    show: (r) => { const er = history.eras.find((e) => e.id === r.era); go({ kind: "site", id: String(r.id) }, "history", er ? Math.round((er.start + er.end) / 2) : undefined); } },
  { id: "events", label: "Events", icon: badgeURL("freedom", "#2f8a4a", 20), rows: () => history.events as unknown as Row[], name: (r) => String(r.title),
    cols: [{ k: "year", label: "Year", get: (r) => Number(r.year), num: true, fmt: fmtYear }, { k: "title", label: "Event", get: (r) => String(r.title) }, { k: "blurb", label: "About", get: (r) => String(r.blurb ?? ""), wide: true }],
    show: (r) => { close(); select(null); toMap("history"); app.year = Number(r.year); app.yearTouched = true; emit("year"); if (typeof r.lon === "number" && typeof r.lat === "number") flyLL(r.lon, r.lat, Math.max(app.s, 0.6)); } },
  { id: "languages", label: "Languages", icon: badgeURL("tech", "#8e44ad", 20), rows: () => culture.languages as unknown as Row[], name: (r) => String(r.name),
    iconOf: (r) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20'><rect x='3' y='3' width='14' height='14' rx='3' fill='${languageColor(String(r.name))}' stroke='#3a2a10'/></svg>`)}`,
    cols: [{ k: "name", label: "Language", get: (r) => String(r.name) }, { k: "family", label: "Family", get: (r) => String(r.family ?? "") }, { k: "script", label: "Script", get: (r) => String(r.script ?? "") },
      { k: "sp", label: "Speakers (mn)", get: (r) => Number(r.speakersMn), num: true, fmt: n1 }],
    show: (r) => {
      close(); toMap("map"); app.lens = "language"; emit("lens");
      // open the state where this language has its largest share (People tab), else show all of India
      let best = "", bp = 0; for (const st of culture.states) for (const x of st.languagesSpoken ?? []) if (x.name === r.name && x.pct > bp) { bp = x.pct; best = st.state; }
      if (best) { setStateTab("people"); select({ kind: "state", id: best }); } else { select(null); flyTo((INDIA_BOX.x0 + INDIA_BOX.x1) / 2, (INDIA_BOX.y0 + INDIA_BOX.y1) / 2, fitScale()); }
    } },
  { id: "unesco", label: "UNESCO Intangible Heritage", icon: badgeURL("lotus", "#d9822b", 20), rows: () => culture.unescoIntangible as unknown as Row[], name: (r) => String(r.name),
    cols: [{ k: "name", label: "Element", get: (r) => String(r.name) }, { k: "year", label: "Inscribed", get: (r) => Number(r.year), num: true, fmt: String }, { k: "st", label: "State", get: (r) => (r.state ? stateById.get(String(r.state))?.name ?? String(r.state) : "Pan-India") }],
    show: (r) => { if (r.state) { setStateTab("culture"); go({ kind: "state", id: String(r.state) }); } else { close(); select(null); toMap("map"); flyTo((INDIA_BOX.x0 + INDIA_BOX.x1) / 2, (INDIA_BOX.y0 + INDIA_BOX.y1) / 2, fitScale()); } } },
  { id: "parks", label: "Parks & Reserves", icon: badgeURL("tiger-reserve", "#d07a1a", 20), rows: () => nature.parks as unknown as Row[], name: (r) => String(r.name),
    iconOf: (r) => badgeURL(String(r.kind), PARK_COLOR[String(r.kind)] ?? "#2f7a3a", 20),
    cols: [{ k: "name", label: "Name", get: (r) => String(r.name) }, { k: "kind", label: "Kind", get: (r) => cap(String(r.kind)) }, { k: "area", label: "Area km²", get: (r) => r.areaKm2 as number | undefined, num: true, fmt: n0 },
      { k: "st", label: "State", get: (r) => stOf(ll(r).lon, ll(r).lat) }, { k: "fl", label: "Flagship species", get: (r) => ((r.flagship as string[]) ?? []).join(", "), wide: true }],
    show: (r) => { layerOn("nature"); go({ kind: "park", id: String(r.id) }); } },
  { id: "peaks", label: "Peaks & Passes", icon: badgeURL("peak", "#6e6153", 20), rows: () => [...nature.peaks.map((p) => ({ ...p, kind: "Peak" })), ...nature.passes.map((p) => ({ ...p, kind: "Pass" }))] as unknown as Row[], name: (r) => String(r.name),
    iconOf: (r) => badgeURL(r.kind === "Pass" ? "pass" : "peak", r.kind === "Pass" ? "#8a7258" : "#6e6153", 20),
    cols: [{ k: "name", label: "Name", get: (r) => String(r.name) }, { k: "kind", label: "Kind", get: (r) => String(r.kind) }, { k: "el", label: "Elevation m", get: (r) => Number(r.elevationM), num: true, fmt: n0 }, { k: "st", label: "State", get: (r) => stOf(ll(r).lon, ll(r).lat) }],
    show: (r) => { layerOn("peaks"); go({ kind: "peak", id: String(r.name) }); } },
  { id: "resources", label: "Resources", icon: badgeURL("coal", "#3a3a3a", 20), rows: () => resources as unknown as Row[], name: (r) => String(r.label || r.kind),
    iconOf: (r) => badgeURL(String(r.kind), RESOURCE_COLOR[String(r.kind)] ?? "#777", 20),
    cols: [{ k: "kind", label: "Resource", get: (r) => RESOURCE_INFO[String(r.kind)]?.name ?? cap(String(r.kind)) }, { k: "cat", label: "Class", get: (r) => RESOURCE_INFO[String(r.kind)]?.cat ?? "" },
      { k: "label", label: "Region", get: (r) => String(r.label ?? "") }, { k: "st", label: "State", get: (r) => stOf(ll(r).lon, ll(r).lat) }],
    show: (r) => { layerOn("resources"); go({ kind: "resource", id: String(r.id) }); } },
  { id: "infra", label: "Infrastructure", icon: badgeURL("anchor", "#2b6c9e", 20, "diamond"), rows: () => infra as unknown as Row[], name: (r) => String(r.name),
    iconOf: (r) => badgeURL(String(r.kind), INFRA_COLOR[String(r.kind)] ?? "#556", 20, "diamond"),
    cols: [{ k: "name", label: "Name", get: (r) => String(r.name) }, { k: "kind", label: "Type", get: (r) => INFRA_LABEL[String(r.kind)] ?? String(r.kind) }, { k: "cap", label: "Capacity", get: (r) => String(r.capacity ?? "") }, { k: "st", label: "State", get: (r) => stOf(ll(r).lon, ll(r).lat) }],
    show: (r) => { layerOn("infra"); go({ kind: "infra", id: String(r.id) }); } },
  { id: "defence", label: "Defence sites", icon: badgeURL("military", "#4b5320", 20, "diamond"), rows: () => military as unknown as Row[], name: (r) => String(r.name),
    iconOf: (r) => badgeURL("military", MIL_COLOR[String(r.branch)] ?? "#4b5320", 20, "diamond"),
    cols: [{ k: "name", label: "Name", get: (r) => String(r.name) }, { k: "branch", label: "Branch", get: (r) => cap(String(r.branch)) }, { k: "kind", label: "Type", get: (r) => cap(String(r.kind)) },
      { k: "st", label: "State", get: (r) => stOf(ll(r).lon, ll(r).lat) }, { k: "blurb", label: "About", get: (r) => String(r.blurb ?? ""), wide: true }],
    show: (r) => { layerOn("defence"); go({ kind: "military", id: String(r.id) }); } },
  { id: "disasters", label: "Disasters", icon: badgeURL("hazard", "#7a1f1a", 20), rows: () => hazards.events as unknown as Row[], name: (r) => String(r.name),
    iconOf: (r) => badgeURL(String(r.kind), HAZARD_COLOR[String(r.kind)] ?? "#7a1f1a", 20),
    cols: [{ k: "name", label: "Event", get: (r) => String(r.name) }, { k: "kind", label: "Kind", get: (r) => cap(String(r.kind)) }, { k: "year", label: "Year", get: (r) => Number(r.year), num: true, fmt: String },
      { k: "deaths", label: "Deaths", get: (r) => r.deaths as number | undefined, num: true, fmt: n0 }, { k: "st", label: "State", get: (r) => stOf(ll(r).lon, ll(r).lat) }, { k: "blurb", label: "About", get: (r) => String(r.blurb ?? ""), wide: true }],
    show: (r) => { layerOn("hazards"); go({ kind: "hazard", id: String(r.id) }); } },
  { id: "routes", label: "Routes", icon: badgeURL("car", "#c4572b", 20), rows: () => routes.map((r) => ({ ...r, name: r.name || r.cities.map((c) => cityById.get(c)?.name ?? c).join(" – ") })) as unknown as Row[], name: (r) => String(r.name),
    iconOf: (r) => badgeURL(r.kind === "air" ? "plane" : r.kind === "rail" ? "steel" : "car", r.kind === "air" ? "#4a6d8c" : r.kind === "rail" ? "#3a2a1a" : "#c4572b", 20),
    cols: [{ k: "name", label: "Route", get: (r) => String(r.name) }, { k: "kind", label: "Kind", get: (r) => cap(String(r.kind)) }, { k: "n", label: "Stops", get: (r) => (r.cities as string[]).length, num: true, fmt: n0 },
      { k: "src", label: "Source", get: (r) => r.kind === "air" ? (r.src === "curated" ? "Curated (unverified)" : "OpenFlights 2014") : "" },
      { k: "via", label: "Via", get: (r) => (r.cities as string[]).map((c) => cityById.get(c)?.name ?? c).join(" → "), wide: true }],
    show: (r) => {
      close(); select(null); toMap("map"); layerOn(r.kind === "air" ? "air" : r.kind === "rail" ? "rail" : "expressway");
      const pts = (r.cities as string[]).map((c) => cityById.get(c)).filter(Boolean).map((c) => projectLonLat(c!.lon, c!.lat));
      if (!pts.length) return; const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const w = Math.max(...xs) - Math.min(...xs) + 120, h = Math.max(...ys) - Math.min(...ys) + 120;
      flyTo((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2, Math.min(app.W / w, (app.H - 120) / h) * 0.9);
    } },
];
void DISTRICT_COLOR; void llOf;

let cur = CATS[0], q = "", sortK = "", sortDir = 1;
function render() {
  const nav = $("pediaNav");
  nav.innerHTML = CATS.map((c) => `<button class="pnav ${c === cur ? "on" : ""}" data-cat="${c.id}" aria-pressed="${c === cur}"><img src="${c.icon}" alt="" width="20" height="20"><span>${esc(c.label)}</span><b>${c.rows().length}</b></button>`).join("");
  const qq = q.trim().toLowerCase();
  let rows = cur.rows().filter((r) => !qq || cur.cols.some((c) => String(c.get(r) ?? "").toLowerCase().includes(qq)));
  const sc = cur.cols.find((c) => c.k === sortK);
  if (sc) rows = [...rows].sort((a, b) => { const x = sc.get(a), y = sc.get(b); if (sc.num) return ((Number(x) || -1e18) - (Number(y) || -1e18)) * sortDir; return String(x ?? "").localeCompare(String(y ?? "")) * sortDir; });
  const fmt = (c: Col, v: unknown) => (v === undefined || v === "" || (c.num && !(Number(v) || v === 0)) ? "—" : c.num && c.fmt ? c.fmt(Number(v)) : String(v));
  $("pediaHead").innerHTML = `<h2>${esc(cur.label)}</h2><span class="muted">${rows.length} of ${cur.rows().length}</span>`;
  $("pediaBody").innerHTML = `<table class="ptable"><thead><tr><th></th>${cur.cols.map((c) => `<th class="${c.num ? "num" : ""}" data-sort="${c.k}" tabindex="0" aria-sort="${sortK === c.k ? (sortDir > 0 ? "ascending" : "descending") : "none"}">${esc(c.label)}${sortK === c.k ? (sortDir > 0 ? " ▲" : " ▼") : ""}</th>`).join("")}<th></th></tr></thead><tbody>${
    rows.slice(0, 1000).map((r, i) => `<tr data-i="${i}" class="${cur.show ? "rowlink" : ""}"><td class="ic">${cur.iconOf ? `<img src="${cur.iconOf(r)}" width="20" height="20" alt="">` : ""}</td>${cur.cols.map((c) => { const v = fmt(c, c.get(r)); return `<td class="${c.num ? "num" : ""}${c.wide ? " wide" : ""}" title="${c.wide ? esc(v) : ""}">${esc(v)}</td>`; }).join("")}<td>${cur.show ? `<button class="pbtn sm" data-i="${i}" aria-label="Show ${esc(cur.name(r))} on map">Show on map</button>` : ""}</td></tr>`).join("")
  }</tbody></table>`;
  ($("pediaBody") as HTMLElement & { _rows?: Row[] })._rows = rows;
}
export function openPedia(cat?: string) { if (cat) cur = CATS.find((c) => c.id === cat) ?? cur; $("pedia").hidden = false; render(); if (!matchMedia("(hover: none)").matches) ($("pediaSearch") as HTMLInputElement).focus(); }
export function initPedia() {
  const m = $("pedia");
  m.innerHTML = `<div class="pedia-box" role="dialog" aria-modal="true" aria-label="Civilopedia"><div class="mh"><span class="pedia-title">Civilopedia</span><input id="pediaSearch" type="search" placeholder="Filter entries…" aria-label="Filter entries"><button class="btn round x" aria-label="Close Civilopedia">✕</button></div>
    <div class="pedia-main"><nav id="pediaNav" aria-label="Categories"></nav><section class="pedia-content"><div id="pediaHead"></div><div id="pediaBody"></div></section></div></div>`;
  m.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === m || t.closest(".x")) { close(); return; }
    const c = t.closest<HTMLElement>("[data-cat]"); if (c) { cur = CATS.find((x) => x.id === c.dataset.cat) ?? cur; sortK = ""; render(); $("pediaBody").scrollTop = 0; return; }
    const th = t.closest<HTMLElement>("[data-sort]"); if (th) { const k = th.dataset.sort!; if (sortK === k) sortDir = -sortDir; else { sortK = k; sortDir = cur.cols.find((x) => x.k === k)?.num ? -1 : 1; } render(); return; }
    // the whole row (not just the button) opens the entry, which matters on phones where the button scrolls off-screen
    const b = t.closest<HTMLElement>("button[data-i]") ?? t.closest<HTMLElement>("tr[data-i]"); if (b) { const rows = ($("pediaBody") as HTMLElement & { _rows?: Row[] })._rows ?? []; const r = rows[+b.dataset.i!]; if (r && cur.show) cur.show(r); }
  });
  m.addEventListener("keydown", (e) => { const th = (e.target as HTMLElement).closest<HTMLElement>("[data-sort]"); if (th && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); th.click(); } });
  $("pediaSearch").addEventListener("input", (e) => { q = (e.target as HTMLInputElement).value; render(); });
  $("btnPedia").onclick = () => openPedia();
}
