// Almanac: the reference book — how the map is built, yields, states, terrain, lenses, resources, sources & credits, help.
import { states, cities, districts, sources, worldFile, wonders } from "../core/data";
import { OFFICIAL_DISTRICTS as OD } from "../core/official";

// source proof: the raw files each dataset was built from (URL, retrieval date, size, SHA-256). Only the Sources section
// shows it, so the web build fetches it as its own file once the map is up (warmAlmanac) instead of at startup (#74);
// until it is in, the Sources section says so in place of the proof column and fills in when it arrives.
interface ProvFile { file: string; url?: string; retrieved?: string; bytes?: number; sha256?: string; note?: string }
type Prov = { generated: string; note: string; datasets: { dataset: string; files: ProvFile[] }[] };
let PROV: Prov | null = null;
let provP: Promise<void> | null = null, provFailed = false;
function loadProv(): Promise<void> {
  if (!provP) provFailed = false;
  return (provP ??= import("../../data/provenance.json").then((m) => { PROV = m.default as Prov; refreshSources(); }, (e) => {
    provP = null; provFailed = true; // the next open tries again
    console.warn("data load failed", "provenance", e); report("data", e, { file: "provenance" });
    refreshSources();
  }));
}
/** redraw an open Sources section in place when the proof list arrives (or fails): same scroll, focus kept in the dialog */
function refreshSources() {
  if ($("almanac").hidden || cur !== "sources") return;
  const body = $("almBody"), st = body.scrollTop, had = body.contains(document.activeElement);
  body.innerHTML = SECTIONS.find((x) => x.id === "sources")!.html(); body.scrollTop = st; makeOperable(body, "[data-lens]");
  if (had) document.querySelector<HTMLElement>('#almNav [data-sec="sources"]')?.focus();
}
const PROV_FAILED = "The list of archived raw files could not be loaded; reopen the Almanac to try again.";
/** fetch the source-proof list in the background (app.ts, once the map is up) */
export function warmAlmanac() { void loadProv(); }
const kb = (b?: number) => (b === undefined ? "" : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} kB`);
function proofCell(dataset: string) {
  if (!PROV) return `<span class="muted">${provFailed ? "—" : "loading…"}</span>`;
  const fs = PROV.datasets.find((d) => d.dataset === dataset)?.files ?? [];
  if (!fs.length) return `<span class="noproof" title="No raw file was archived: the values were typed from the named publication">typed from publication</span>`;
  return `<details class="proof"><summary>${fs.length} file${fs.length > 1 ? "s" : ""}</summary>${fs.map((f) => `<div class="pf"><b>${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.file)}</a>` : esc(f.file)}</b><span>${esc(f.retrieved ?? "")}${f.bytes === undefined ? "" : ` · ${kb(f.bytes)}`}</span>${f.sha256 ? `<code title="SHA-256">${esc(f.sha256)}</code>` : ""}${f.note ? `<i>${esc(f.note)}</i>` : ""}</div>`).join("")}</details>`;
}
import { Terrain } from "../core/types";
import { YKEYS, YIELD_RULE, YIELD_YEAR, AREA_RULE, SCALE_RULE, DISTRICT_RULE, PEER_RULE, SRC_WORKERS, SRC_GSDP, SRC_WORSHIP } from "../core/yieldcalc";
import { COLS, ROWS, R, HW, worldDistricts, pointDistricts, districtGeo } from "../core/world";
import { BASE } from "../core/territory";
import { TERRAIN_NAME, TERRAIN_RGB, rgb } from "../render/palette";
import { drawGlyph } from "../render/glyphs";
import { LENSES, LENS_GROUPS } from "../render/lens";
import { RESOURCE_INFO } from "../core/lore";
import { badgeURL, RESOURCE_COLOR } from "../render/icons";
import { $, esc, fmtBig, fmtDate } from "./hud";
import { setLens } from "./hud";
import { select } from "./panel";
import { refreshStatus, liveNational } from "../core/live";
import { makeOperable, activateOnKey, dialogFocus } from "./a11y";
import { report } from "../core/report";
const ST_LABEL: Record<string, [string, string]> = { updated: ["Updated", "#3f8f6a"], unchanged: ["Unchanged", "#5b7fb0"], pending: ["Pending", "#c9a13a"], failed: ["Failed — last good data kept", "#b8492e"], disabled: ["Disabled", "#8a8170"] };
function refreshTable() {
  const rows = Object.entries(refreshStatus);
  if (!rows.length) return "";
  const last = rows.map(([, r]) => r.lastChecked).filter(Boolean).sort().pop();
  const live = liveNational ? Object.entries(liveNational.data).filter(([, v]) => v && typeof v.value === "number") : [];
  const fmtV = (k: string, v: number) => (/usd$/.test(k) && v > 1e9 ? "$" + fmtBig(v) : k === "population" ? fmtBig(v) : /pct$/.test(k) ? v.toFixed(1) + "%" : v.toLocaleString("en-IN", { maximumFractionDigits: 1 }));
  return `<h3>Automatic refresh</h3>
    <p class="muted">${last ? `Last checked ${esc(fmtDate(last))}.` : "Not checked yet."} A monthly job re-fetches open feeds; a feed replaces the compiled figure only when the fetch and validation both pass, otherwise the last good data stays.</p>
    <table class="atable"><thead><tr><th>Feed</th><th>Status</th><th>Last checked</th><th>Last updated</th><th>Note</th></tr></thead><tbody>${rows.map(([id, r]) => {
      const [lbl, col] = ST_LABEL[r.status] ?? [r.status, "#8a8170"];
      return `<tr><td><b>${esc(id)}</b><br><span class="muted small">${esc(r.dataset)}</span></td><td><span class="rf-st" style="background:${col}">${esc(lbl)}</span></td><td>${esc(fmtDate(r.lastChecked) || "—")}</td><td>${esc(fmtDate(r.lastUpdated) || "—")}</td><td class="small">${esc(r.message ?? "")}</td></tr>`;
    }).join("")}</tbody></table>
    ${live.length ? `<p class="muted small">Live national figures (World Bank, fetched ${esc(fmtDate(liveNational?.fetchedAt))}): ${live.map(([k, v]) => `${esc(k.replace(/_/g, " "))} <b>${esc(fmtV(k, v.value))}</b>${v.year ? ` (${esc(String(v.year))})` : ""}`).join(" · ")}. Population and GDP in the top bar use these.</p>` : ""}`;
}


export const CREDITS = {
  inspiration: "Inspired by Andrej Karpathy's \"USA civ\" map. Original implementation: all code and art here are procedurally drawn; no game assets, fonts, icons or text are used.",
  disclaimer: "Figures are simplified for a game-style view; empire extents are schematic sketches. Boundaries follow India's official depiction (J&K and Ladakh including PoK, Gilgit-Baltistan and Aksai Chin; Arunachal Pradesh in full), simplified to a hex grid — not a survey-grade map. Boundaries are not Survey of India data. Code is MIT-licensed; the OSM-derived district data is offered under the ODbL 1.0; other data keeps its source licenses.",
  required: [
    "District boundaries © OpenStreetMap contributors, available under the Open Database License (ODbL 1.0) — via the vardhan-maps package (GoI-depiction border patches). The derived district grid and districts.json geometry are offered under the ODbL 1.0.",
    "Boundaries are not Survey of India data: state lines are DataMeet's and district lines OpenStreetMap's, adjusted to India's official depiction; not an official or survey-grade map.",
    "State boundaries: DataMeet India community (datameet/maps), CC BY 4.0.",
    "Coastline, rivers, lakes and neighbouring countries: Natural Earth (public domain).",
    "Elevation & bathymetry: AWS Terrain Tiles (Mapzen terrarium). SRTM and GMTED2010 terrain data courtesy of the U.S. Geological Survey; global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration.",
    "Statistics: Census of India 2011, NFHS-5 and NFHS-6 (IIPS/MoHFW), MoSPI, RBI, CEA, MNRE, IMD, UNESCO and the other publishers listed under Sources.",
    "Air routes: OpenFlights 2014 plus curated additions (ODbL / DbCL); curated routes are drawn as amber dashes and are not verified against a schedule.",
  ],
};

type Sec = { id: string; label: string; html: () => string };
const n0 = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 0 });
const n1 = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 1 });

const terrainArt = new Map<number, string>();
function terrainIcon(t: number): string {
  let u = terrainArt.get(t); if (u) return u;
  const S = 56, cv = document.createElement("canvas"); cv.width = cv.height = S; const g = cv.getContext("2d")!;
  const r = S * 0.46; g.translate(S / 2, S / 2);
  g.beginPath(); for (let k = 0; k < 6; k++) { const a = ((60 * k - 30) * Math.PI) / 180; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath();
  g.fillStyle = rgb(TERRAIN_RGB[t] ?? [128, 128, 128]); g.fill(); g.strokeStyle = "rgba(40,25,10,.5)"; g.lineWidth = 1.2; g.stroke();
  g.save(); g.clip(); const sc = r / R; g.scale(sc, sc);
  try { drawGlyph(g, t, 0, 0, R, 1 / sc, 3, 5, t === Terrain.Mountains ? 3500 : 1500, 1); } catch { /* glyph-less terrain */ }
  g.restore();
  u = cv.toDataURL(); terrainArt.set(t, u); return u;
}
const TERRAIN_DESC: Partial<Record<number, string>> = {
  [Terrain.Grassland]: "Well-watered lowland meadow and mixed cover.", [Terrain.Plains]: "Dry open plains and savanna.", [Terrain.Farmland]: "Intensively cultivated alluvial plains (Indo-Gangetic belt, deltas).",
  [Terrain.Desert]: "The Thar and other arid sands.", [Terrain.SaltFlat]: "The Rann of Kutch salt marsh.", [Terrain.Scrub]: "Semi-arid thorn scrub.",
  [Terrain.Forest]: "Deciduous and montane forest.", [Terrain.Jungle]: "Tropical evergreen rainforest (Western Ghats, North-East).", [Terrain.Mangrove]: "Tidal mangroves such as the Sundarbans.",
  [Terrain.Marsh]: "Wetlands and floodplain marsh.", [Terrain.Hills]: "Uplands and plateau escarpments (~600–2,000 m or rugged).", [Terrain.Mountains]: "High ranges above ~2,000 m.",
  [Terrain.Snow]: "Glaciated peaks and permanent snow.", [Terrain.ColdDesert]: "High-altitude desert of Ladakh and Spiti.", [Terrain.Beach]: "Sandy coastal strips.",
  [Terrain.Ocean]: "Open sea, shaded by depth.", [Terrain.Coast]: "Shallow coastal waters.", [Terrain.Lake]: "Lakes and reservoirs.", [Terrain.OutsideLand]: "Neighbouring countries, drawn muted.",
};

const SECTIONS: Sec[] = [
  { id: "about", label: "About this map", html: () => {
    const m = worldFile.meta;
    return `<h2>About this map</h2>
    <p><b>indiaciv</b> renders India's real geography, people and economy as a 4X-strategy-style hex map. There is no gameplay: it is an atlas you explore.</p>
    <h3>How it is built</h3>
    <ul>
      <li><b>Projection.</b> An equal-ish "India km" plane: x = (lon − 82.5°) × 111.32 × cos 22°, y = −(lat − 22°) × 110.57. Distances read in kilometres; shapes stay recognisable across the subcontinent.</li>
      <li><b>Hex grid.</b> Pointy-top hexes in an odd-r offset layout, <b>${R} km corner radius</b> (${n1(HW)} km across the flats, ≈${n0(HW * HW * 0.866)} km² each), ${COLS} × ${ROWS} = ${n0(COLS * ROWS)} cells.</li>
      <li><b>Terrain.</b> Each hex samples the elevation model (SRTM / GMTED2010 / ETOPO1 via Terrarium terrain tiles), then rule-based classification by height, relief and hand-drawn climate regions (desert, jungle, farmland belts, cold desert…). Relief shading is lit from the north-west.</li>
      <li><b>States.</b> Each hex takes the state or UT covering its centre (DataMeet boundaries, post-2020: 36 states & UTs).</li>
      <li><b>Districts.</b> India officially has ${n0(OD.count)} districts (${esc(OD.source)}, ${esc(OD.asOf)}). ${esc(OD.note)} The map draws ${n0(worldDistricts.length)} districts from OpenStreetMap boundaries; each hex is assigned the district covering its centre, giving ${n0(districtGeo.length)} districts with hexes. Small ones (${pointDistricts.length}) are shown as point markers. ${n0(districts.length)} districts carry Census 2011 and/or NFHS-5 figures; districts created after 2011 are hatched on census lenses and say which parent they were carved from.</li>
      <li><b>Exact positions.</b> Every point marker — the ${cities.length} cities, ${wonders.length} wonders, resources, infrastructure (ports, airports, plants), parks, peaks and passes, historic sites, defence sites and disaster events — is drawn at its own projected latitude/longitude, not snapped to a hex centre. Selecting one rings its hex and marks the exact spot inside it.</li>
      <li><b>City "districts" are industries, by rule.</b> The badges around a city are the industries where its Census 2011 district(s) have at least 1.25× India's share of workers (up to 5). They sit on neighbouring hexes to keep them readable and are not surveyed sites. Administrative districts (borders, names, the district panel) are real boundaries.</li>
      <li><b>Wonder badges</b> use each monument's own silhouette and material colour — white marble for the Taj Mahal and Victoria Memorial, red sandstone for the Red Fort, Qutub Minar and Agra Fort, gold for the Golden Temple, Jaipur pink for the Hawa Mahal, bronze for the Statue of Unity.</li>
      <li><b>Rendering.</b> Plain TypeScript + Canvas 2D: terrain is drawn into cached 256-px chunks per zoom level; labels are laid out with collision avoidance every frame; the 3D diorama uses three.js and loads only when you open it.</li>
    </ul>
    <p class="muted">Grid generated ${esc(m.generated)}. ${esc(CREDITS.inspiration)}</p>
    <p class="muted">${esc(CREDITS.disclaimer)}</p>`;
  } },
  { id: "help", label: "Help & controls", html: () => `<h2>Help & controls</h2>
    <table class="atable"><tbody>
      <tr><td>Pan</td><td>Drag · arrow keys</td></tr><tr><td>Zoom</td><td>Wheel · pinch · + / − · double-click</td></tr>
      <tr><td>Select</td><td>Click a city, wonder or marker; click any hex to open its district (or its state on state-level lenses)</td></tr>
      <tr><td>Search</td><td><kbd>/</kbd> then type a city, district, state, wonder, language…</td></tr>
      <tr><td>Lenses</td><td>Quick bar at the bottom, or <b>Lenses ▾</b> for all ${LENSES.length} lenses grouped by theme</td></tr>
      <tr><td>Filter</td><td>Drag across a legend's colour scale to keep only places in that range; tap the selection again or “Show all” to clear</td></tr>
      <tr><td>Keys</td><td><kbd>L</kbd> cycles the quick-bar lenses, <kbd>R</kbd> toggles resources, <kbd>A</kbd> opens the Advisors</td></tr>
      <tr><td>History</td><td>⏳ History: drag the timeline, press play, click events</td></tr>
      <tr><td>3D</td><td>The 3D button flies into a three-dimensional diorama; “Back to 2D” returns to the same view</td></tr>
      <tr><td>Share</td><td>⤴ copies a link to exactly this view, or saves a picture</td></tr>
      <tr><td>Close</td><td><kbd>Esc</kbd> closes dialogs, then the side panel</td></tr>
    </tbody></table>
    <p class="muted">The address bar always holds your current view, lens and selection, so any link you copy reopens the same map.</p>` },
  { id: "yields", label: "Yields", html: () => {
    const rows = Object.entries(BASE).filter(([t]) => +t !== Terrain.OutsideLand).map(([t, y]) => `<tr><td><img src="${terrainIcon(+t)}" width="26" height="26" alt=""> ${esc(TERRAIN_NAME[+t])}</td><td class="num">${y[0]}</td><td class="num">${y[1]}</td><td class="num">${y[2]}</td></tr>`).join("");
    return `<h2>Yields</h2>
    <p>Like a strategy game, places produce six <b>yields</b>. They are an interpretation, not official statistics:</p>
    <ul class="ylist">
      <li><i class="yico" style="background:#6aa84f">F</i><b>Food</b> — farm output. Nationally: agriculture & allied GVA (each state's GSDP × its farm share). Per hex: the terrain table below (+1 next to a river).</li>
      <li><i class="yico" style="background:#b5653a">P</i><b>Production</b> — industry: mining, manufacturing, power and construction GVA. Per hex: forests and hills yield more.</li>
      <li><i class="yico" style="background:#d4a017">G</i><b>Gold</b> — money: GDP / GSDP. Per hex: coasts and rivers (trade) yield gold.</li>
      <li><i class="yico" style="background:#3d7fc4">S</i><b>Science</b> — knowledge work.</li>
      <li><i class="yico" style="background:#9b59b6">C</i><b>Culture</b> — arts and services.</li>
      <li><i class="yico" style="background:#efe6cc;color:#6a4a22">✦</i><b>Faith</b> — places of worship.</li>
    </ul>
    <h3>City yields: real counts, one rule each</h3>
    <p>Every city yield is a count for the city's Census 2011 district(s). Nothing is hand-set. A city shows it as a <b>score out of 30</b> (log scale of the count). Tap a yield in a city's panel to see the count, its parts, the source and year, and the arithmetic of the 1–30 scale.</p>
    <p>The top bar shows <b>India-wide counts</b> instead, with their own icons, and their names in each chip's tooltip, so they are not read as scores: 🎓 <b>IITs &amp; IIMs</b> (number of institutes), 🏰 <b>Heritage sites</b> (UNESCO World Heritage properties, each counted once) and 🛕 <b>Sacred sites</b> (temple wonders and historic temple and Buddhist sites on the map, each place once, in India only). A city's Faith score (at most 30) and India's Sacred sites count measure different things, so the two numbers cannot be compared. Click any chip in the top bar for its details: <b>Gold</b> for India's real GDP growth every year since 1950-51 and every quarter since 2023-24 (MoSPI); Population, Food and Production for every year since 1960 (World Bank); IITs &amp; IIMs and Heritage sites for how the count grew; Sacred sites for the eras they date from.</p>
    <table class="atable"><thead><tr><th>Yield</th><th>Rule</th><th>Year</th></tr></thead><tbody>
      ${YKEYS.map((k) => `<tr><td><b>${k[0].toUpperCase() + k.slice(1)}</b></td><td>${esc(YIELD_RULE[k])}</td><td>${YIELD_YEAR[k]}</td></tr>`).join("")}
    </tbody></table>
    <p><b>Area.</b> ${esc(AREA_RULE)}</p>
    <p><b>Scale.</b> ${esc(SCALE_RULE)}</p>
    <p><b>City districts and titles.</b> ${esc(DISTRICT_RULE)}</p>
    <p><b>Peers.</b> ${esc(PEER_RULE)}</p>
    <p class="muted">Sources: ${esc(SRC_WORKERS)}; ${esc(SRC_GSDP)}; ${esc(SRC_WORSHIP)}. The Census table used is the B-series industrial-category tables as collated by Mint (the Census site itself was unreachable when this was built). City population is the Census 2011 urban-agglomeration figure; no recent city estimate is shown because no official or UN projection could be fetched. Each raw file's address, date and SHA-256 is in data/provenance/cities.json.</p>
    <h3>Per-hex food · production · gold (yield pips at the closest zoom)</h3>
    <table class="atable"><thead><tr><th>Terrain</th><th class="num">Food</th><th class="num">Prod</th><th class="num">Gold</th></tr></thead><tbody>${rows}</tbody></table>`;
  } },
  { id: "states", label: "States", html: () => `<h2>States & union territories</h2>
    <table class="atable"><thead><tr><th>Name</th><th>Capital</th><th class="num">Population 2011</th><th class="num">GSDP $bn</th><th class="num">Literacy</th><th></th></tr></thead><tbody>${[...states].sort((a, b) => a.name.localeCompare(b.name)).map((s) => `<tr><td>${esc(s.name)}${s.type === "ut" ? ' <span class="muted">UT</span>' : ""}</td><td>${esc(s.capital)}</td><td class="num">${fmtBig(s.population)}</td><td class="num">${s.gsdpUsdBn ? n1(s.gsdpUsdBn) : "—"}</td><td class="num">${s.literacy ? n1(s.literacy) + "%" : "—"}</td><td><button class="pbtn sm" data-sel="state:${esc(s.id)}">Show</button></td></tr>`).join("")}</tbody></table>` },
  { id: "terrain", label: "Terrain", html: () => `<h2>Terrain</h2><div class="tgrid">${[Terrain.Grassland, Terrain.Plains, Terrain.Farmland, Terrain.Scrub, Terrain.Desert, Terrain.SaltFlat, Terrain.Forest, Terrain.Jungle, Terrain.Mangrove, Terrain.Marsh, Terrain.Hills, Terrain.Mountains, Terrain.Snow, Terrain.ColdDesert, Terrain.Beach, Terrain.Coast, Terrain.Ocean, Terrain.Lake, Terrain.OutsideLand].map((t) => `<div class="tcard"><img src="${terrainIcon(t)}" width="56" height="56" alt=""><div><b>${esc(TERRAIN_NAME[t])}</b><span>${esc(TERRAIN_DESC[t] ?? "")}</span></div></div>`).join("")}</div>
    <p class="muted">Borders: gold = international, dashed cream = state, thin = district. Rivers widen with their size class.</p>` },
  { id: "lenses", label: "Lenses", html: () => `<h2>Lenses</h2><p>${LENSES.length} ways to colour the map. <b>State</b> lenses colour whole states; <b>District</b> lenses colour each of India's districts (hatched where a district did not exist at the time of the survey); <b>Overlay</b> lenses add markers or zones.</p>
    ${LENS_GROUPS.map((g) => { const ls = LENSES.filter((l) => l.group === g); return ls.length ? `<h3>${esc(g)}</h3><table class="atable"><tbody>${ls.map((l) => `<tr><td><a class="link" data-lens="${esc(l.id)}">${esc(l.name)}</a>${l.approx ? ' <span class="approx">≈</span>' : ""}</td><td class="muted">${l.level}</td><td class="muted small">${esc(l.source ?? "")}</td></tr>`).join("")}</tbody></table>` : ""; }).join("")}` },
  { id: "resources", label: "Resources", html: () => `<h2>Resources</h2><table class="atable"><thead><tr><th>Resource</th><th>Class</th><th>About</th></tr></thead><tbody>${Object.entries(RESOURCE_INFO).map(([k, r]) => `<tr><td><img src="${badgeURL(k, RESOURCE_COLOR[k] ?? "#777", 22)}" width="22" height="22" alt="" style="vertical-align:middle"> ${esc(r.name)}</td><td>${r.cat}</td><td>${esc(r.desc)}</td></tr>`).join("")}</tbody></table>` },
  { id: "sources", label: "Sources", html: () => `<h2>Sources & credits</h2>
    <p class="compiled"><b>Compiled December 2026 — each figure reflects its source's vintage.</b> Census figures are from 2011 (India's latest census), health indicators from NFHS-6 (2023-24; NFHS-5 2019-21 for districts and three state indicators), state GDP from 2024-25, boundaries from November 2026.</p>
    <h3>Required credits</h3><ul>${CREDITS.required.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
    ${refreshTable()}
    <h3>Datasets (${sources.length})</h3>
    <p class="muted">${PROV ? `${esc(PROV.note)} Proof generated ${esc(PROV.generated)}: ${PROV.datasets.filter((d) => d.files.length).length} of ${sources.length} datasets have archived raw files.` : provFailed ? PROV_FAILED : "Loading the list of archived raw files…"}</p>
    <table class="atable src-table"><thead><tr><th>Dataset</th><th>Source</th><th>Vintage</th><th>License</th><th>Proof</th></tr></thead><tbody>${sources.map((s) => `<tr><td>${esc(s.dataset)}</td><td>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.source)}</a>` : esc(s.source)}</td><td>${esc(s.vintage)}</td><td>${esc(s.license ?? "—")}</td><td>${proofCell(s.dataset)}</td></tr>`).join("")}</tbody></table>
    <p class="muted">Map grid: ${(worldFile.meta.sources || []).map(esc).join(" · ")}</p>` },
];

let cur = "about";
function render() {
  const s = SECTIONS.find((x) => x.id === cur) ?? SECTIONS[0];
  $("almNav").innerHTML = SECTIONS.map((x) => `<button class="anav ${x.id === s.id ? "on" : ""}" data-sec="${x.id}" aria-current="${x.id === s.id}">${esc(x.label)}</button>`).join("");
  $("almBody").innerHTML = s.html(); $("almBody").scrollTop = 0;
  makeOperable($("almBody"), "[data-lens]");
}
export function openAlmanac(section = "about") {
  cur = section; $("almanac").hidden = false;
  void loadProv(); // first: a retry after a failure clears the failure note before the section is drawn
  render();
}
export function initAlmanac() {
  const m = $("almanac");
  m.innerHTML = `<div class="alm-box" role="dialog" aria-modal="true" aria-label="Almanac"><div class="mh"><span class="pedia-title">Almanac</span><button class="btn round x" aria-label="Close Almanac">✕</button></div><div class="alm-main"><nav id="almNav" aria-label="Almanac sections"></nav><div id="almBody"></div></div></div>`;
  m.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === m || t.closest(".x")) { m.hidden = true; return; }
    const b = t.closest<HTMLElement>("[data-sec]"); if (b) { cur = b.dataset.sec!; render(); return; }
    const l = t.closest<HTMLElement>("[data-lens]"); if (l) { m.hidden = true; setLens(l.dataset.lens!); return; }
    const sl = t.closest<HTMLElement>("[data-sel]"); if (sl) { m.hidden = true; const [k, id] = sl.dataset.sel!.split(":"); select({ kind: k, id } as never); }
  });
  activateOnKey(m);
  dialogFocus(m);
  $("btnAlmanac").onclick = () => openAlmanac("about");
  $("btnHelp").onclick = () => openAlmanac("help");
  $("asof").addEventListener("click", () => openAlmanac("sources"));
}
