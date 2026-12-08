// Search-friendly pages (#101). The map draws everything on a canvas, so search engines see one page with a short
// description. This writes, at build time, a plain HTML page for every state and union territory and for every city on
// the map with a million or more people (Census 2011), an index page listing them, and sitemap.xml. Each page holds the
// facts as text with their source and date, a drawing of the state's shape, and a link that opens the same place on the map.
// Run by `npm run build:web` after Vite (it writes into dist-web/). Usage: node scripts/pages/build.mjs [outDir]
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const SITE = "https://indiaciv.3yp.workers.dev";
/** a city gets its own page from this population (Census 2011) */
export const CITY_MIN = 1_000_000;
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const json = (f) => JSON.parse(readFileSync(join(root, "data", f), "utf8"));

// ---------- helpers ----------
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const slug = (s) => String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const int = (v) => Math.round(v).toLocaleString("en-IN");
/** a number with Indian digit grouping, as precise as the source gives it (up to two decimals) */
export function num(v, maxDec = 2) {
  if (typeof v !== "number" || !isFinite(v)) return "";
  return v.toLocaleString("en-IN", { maximumFractionDigits: maxDec, minimumFractionDigits: 0 });
}
const ord = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
/** a value in words, the way the indicator's unit reads (data/indicators.json units): "₹46.22 lakh crore",
 *  "US$547 billion", "41.3% of households", "₹4,145 a month". Values keep the source's precision. */
export function withUnit(v, unit) {
  const n = num(v);
  if (unit === "count" || unit === "persons") return n;
  if (unit === "%" || /^% /.test(unit)) return `${n}%${unit.length > 1 ? " " + unit.slice(2) : ""}`;
  switch (unit) {
    case "USD bn": return `US$${n} billion`;
    case "₹ lakh crore": return `₹${n} lakh crore`;
    case "₹ thousand": return `₹${num(v * 1000, 0)}`;
    case "₹ thousand crore": return `₹${num(v * 1000, 0)} crore`;
    case "₹/month": return `₹${n} a month`;
    case "kWh/yr": return `${n} kWh a year`;
    case "zone (II–V)": return `zone ${["", "", "II", "III", "IV", "V"][Math.round(v)] ?? n}`;
    default: return `${n} ${unit}`;
  }
}
/** the first title that fits in 70 characters with " | indiaciv" (search results cut longer ones) */
const fit = (...t) => (t.find((x) => x.length + 11 <= 70) ?? t[t.length - 1]) + " | indiaciv";
const mapLink = (kind, id) => `/#sel=${kind}:${encodeURIComponent(id)}`;

// ---------- the grid (same maths as src/core/world.ts) ----------
const world = json("world.json");
const { hexR: R, cols: COLS, rows: ROWS, originX: OX, originY: OY } = world.meta;
const HW = Math.sqrt(3) * R, RS = 1.5 * R, N = COLS * ROWS;
const stateCells = new Uint8Array(Buffer.from(world.state, "base64")).subarray(0, N);
const cellX = (c, r) => OX + HW * (c + 0.5 * (r & 1)), cellY = (r) => OY + RS * r;
const COS22 = Math.cos((22 * Math.PI) / 180);
const project = (lon, lat) => [(lon - 82.5) * 111.32 * COS22, -(lat - 22) * 110.57];
function cellAt(x, y) {
  const px = x - OX, py = y - OY;
  const q = ((Math.sqrt(3) / 3) * px - py / 3) / R, r = ((2 / 3) * py) / R;
  let rx = Math.round(q), rz = Math.round(r); const ry0 = -q - r; const ry = Math.round(ry0);
  const dx = Math.abs(rx - q), dz = Math.abs(rz - r), dy = Math.abs(ry - ry0);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dz > dy) rz = -rx - ry;
  return [rx + (rz - (rz & 1)) / 2, rz];
}
const kOf = new Map(world.states.map((s, i) => [s.id, i + 1]));
/** state id at a point: its own cell, else the nearest cell with a state within 3 cells (a coastal landmark such as
 *  the Gateway of India sits on a cell the grid counts as sea); "" when none is that close (outside India) */
export function stateAt(lon, lat) {
  const [x, y] = project(lon, lat), [c0, r0] = cellAt(x, y);
  let best = "", bd = Infinity;
  for (let r = r0 - 3; r <= r0 + 3; r++) for (let c = c0 - 3; c <= c0 + 3; c++) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) continue;
    const k = stateCells[r * COLS + c]; if (!k) continue;
    const d = (cellX(c, r) - x) ** 2 + (cellY(r) - y) ** 2;
    if (d < bd && d <= (3 * HW) ** 2) { bd = d; best = world.states[k - 1].id; }
  }
  return best;
}

/** an SVG of a state's hexes, with its big cities as dots. Each row of the grid becomes a few rectangles (one per run of
 *  cells), which keeps the file small; at this size the hex edges are not visible anyway. */
export function stateSvg(stateId, dots = [], title = "") {
  const k = kOf.get(stateId); if (!k) return "";
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const runs = [];
  for (let r = 0; r < ROWS; r++) {
    let start = -1;
    for (let c = 0; c <= COLS; c++) {
      const on = c < COLS && stateCells[r * COLS + c] === k;
      if (on && start < 0) start = c;
      if (!on && start >= 0) {
        const xa = cellX(start, r) - HW / 2, xb = cellX(c - 1, r) + HW / 2, y = cellY(r) - RS / 2 - 0.4;
        runs.push([xa, y, xb - xa, RS + 0.8]); x0 = Math.min(x0, xa); x1 = Math.max(x1, xb); y0 = Math.min(y0, y); y1 = Math.max(y1, y + RS + 0.8); start = -1;
      }
    }
  }
  if (!runs.length) return "";
  const pad = 6, w = x1 - x0 + 2 * pad, h = y1 - y0 + 2 * pad, s = Math.max(w, h) / 320; // dot size in map km
  const f = (v) => (Math.round(v * 10) / 10).toString();
  const rects = runs.map(([x, y, rw, rh]) => `<rect x="${f(x - x0 + pad)}" y="${f(y - y0 + pad)}" width="${f(rw)}" height="${f(rh)}"/>`).join("");
  const pts = dots.map((d) => { const [x, y] = project(d.lon, d.lat); return `<circle cx="${f(x - x0 + pad)}" cy="${f(y - y0 + pad)}" r="${f(d.big ? 6 * s : 4 * s)}" class="${d.big ? "big" : ""}"><title>${esc(d.name)}</title></circle>`; }).join("");
  return `<svg class="shape" viewBox="0 0 ${f(w)} ${f(h)}" role="img" aria-label="${esc(title)}"><g class="land" shape-rendering="crispEdges">${rects}</g><g class="dots">${pts}</g></svg>`;
}

// ---------- page frame ----------
const CSS = `:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#0d1626;color:#efe6cf;font:16px/1.55 Georgia,"Times New Roman",serif}
a{color:#e8c36a}a:focus-visible{outline:3px solid #fbf3dc;outline-offset:2px}header.top{display:flex;align-items:center;gap:10px;padding:10px 16px;background:#111d33;border-bottom:2px solid #b08d57}
header.top img{width:32px;height:32px}header.top .brand{font-size:22px;color:#e8c36a;text-decoration:none;font-weight:bold}header.top .tag{color:#cfc4a8;font-style:italic;font-size:14px}
main{max-width:920px;margin:0 auto;padding:12px 16px 40px}nav.crumbs{font-size:14px;color:#a99f86;margin:6px 0 2px}h1{color:#e8c36a;font-size:2rem;margin:6px 0 2px;line-height:1.2}
h2{color:#e8c36a;font-size:1.3rem;margin:28px 0 8px;border-bottom:1px solid #3a4a66;padding-bottom:4px}.lead{color:#d9d2bd;font-size:1.1rem;margin:4px 0 14px}
figure{margin:0}.hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:20px;align-items:start}.shape{width:100%;max-height:360px;background:#142238;border:1px solid #3a4a66;border-radius:10px}
.shape .land{fill:#b8862e}.shape .dots circle{fill:#fbf3dc;stroke:#142238;stroke-width:1}.shape .dots circle.big{fill:#e8c36a}
.cta{display:inline-block;margin:6px 0 10px;padding:11px 22px;border-radius:8px;background:#e8c36a;color:#142238;font-weight:bold;text-decoration:none;font-family:system-ui,sans-serif}
.cta:hover{background:#f3d27e}.key{margin:0;padding:0;list-style:none}.key li{padding:3px 0;border-bottom:1px dashed #33425c}.key b{color:#fbf3dc}
table{width:100%;border-collapse:collapse;font-size:15px;font-family:system-ui,sans-serif}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #2a3852;vertical-align:top}
th{color:#e8c36a;font-weight:600}td.v{white-space:nowrap;color:#fbf3dc;font-weight:600}td.s{font-size:13px;color:#b4aa92}td.s a{color:#cfae62}
ul.cols{columns:3 200px;padding-left:18px;font-family:system-ui,sans-serif;font-size:15px}.note{font-size:13px;color:#a99f86;font-family:system-ui,sans-serif}
footer{max-width:920px;margin:0 auto;padding:16px;border-top:1px solid #3a4a66;font-size:13px;color:#a99f86;font-family:system-ui,sans-serif}
@media (max-width:640px){.hero{grid-template-columns:1fr}h1{font-size:1.6rem}td.s{font-size:12px}.tag{display:none}}`;

function page({ path, title, description, h1, crumbs, body, ld }) {
  const url = SITE + path;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="indiaciv">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/india/pages.css">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>\n` : ""}</head>
<body>
<header class="top"><img src="/icon.svg" alt=""><a class="brand" href="/">indiaciv</a><span class="tag">India as a strategy map, from real data</span></header>
<main>
<nav class="crumbs" aria-label="Breadcrumb">${crumbs.map(([t, h]) => (h ? `<a href="${h}">${esc(t)}</a>` : esc(t))).join(" › ")}</nav>
<h1>${esc(h1)}</h1>
${body}
</main>
<footer>indiaciv is an interactive hex map of India built from public data. Figures carry the source and year they come from; the map's Almanac lists every source in full (<a href="/">open the map</a>, then Almanac, Sources). Map data © OpenStreetMap contributors, DataMeet.</footer>
</body>
</html>
`;
}

// ---------- data ----------
const states = json("states.json"), districts = json("districts.json"), cities = json("cities.json"), wonders = json("wonders.json");
const sources = json("sources.json"), { indicators } = json("indicators.json");
const src = (prefix) => sources.find((s) => s.dataset.startsWith(prefix));
export const srcCell = (s, vintage) => { const name = shortSource(s?.source ?? ""), yr = /\d{4}/.exec(vintage ?? "")?.[0]; if (vintage && (name.includes(vintage) || (yr && name.includes(yr)))) vintage = ""; return `${s?.url ? `<a href="${esc(s.url)}" rel="nofollow">${esc(name)}</a>` : esc(name)}${vintage ? `, ${esc(vintage)}` : ""}`; };
/** a source line without its trailing notes in brackets ("Census of India 2011 (AP/TG and J&K/Ladakh splits
 *  reconstructed)" -> "Census of India 2011"); a bracket that names a survey or a year, "(NFHS-6)" or "(May 2026)", stays */
export function shortSource(s) {
  // (a bracket that is a repository path or a file name goes too: the link already points there)
  // a cross-reference to the Almanac's list ("(above)") or a pipeline note after the first sentence means nothing here
  let t = String(s).replace(/\s*\(above\)/g, "").replace(/\. City = .*$/, "").replace(/; same values as [\w.]+ [\w]+$/, "").trim();
  for (;;) { const m = /\s*\(([^()]*)\)$/.exec(t); if (!m || (!/[\w-]+\/[\w-]+|\.(csv|json|py)\b/.test(m[1]) && /\b[A-Z]{3,}|\d{4}/.test(m[1]))) return t; t = t.slice(0, m.index); }
}
const indById = new Map(indicators.map((i) => [i.id, i]));

/** facts shown on a state page, by theme: indicator ids from data/indicators.json */
export const STATE_FACTS = [
  ["People", ["population_2011", "population_2025_proj", "density_2011", "decadal_growth_2001_11", "urban_pct_2011", "literacy_2011", "sex_ratio_2011", "tfr", "life_expectancy", "imr"]],
  ["Economy", ["gsdp_lakh_cr", "gsdp_usd_bn", "gdp_share_pct", "nsdp_per_capita", "mpce_rural", "mpce_urban", "unemployment_rate", "female_lfpr", "mpi_headcount_pct", "gst_collection_k_cr", "merch_exports_usd_bn"]],
  ["Land and infrastructure", ["area_km2", "forest_cover_pct", "coastline_km", "national_highway_km", "rail_route_km", "installed_capacity_mw", "solar_capacity_mw", "rural_tap_water_pct", "per_capita_electricity_kwh"]],
  ["Education, health and heritage", ["ger_higher_ed", "iit_count", "iim_count", "aiims_count", "stunting_pct", "institutional_births_pct", "unesco_whs_count", "domestic_tourist_visits_mn"]],
];

/** "3rd of 36": where a state's value falls among the states that have one (highest first) */
export function rankOf(ind, id) {
  const vals = Object.values(ind.values).filter((v) => typeof v === "number").sort((a, b) => b - a), v = ind.values[id];
  if (vals.length < 2 || typeof v !== "number") return "";
  const ties = vals.filter((x) => x === v).length;
  return `${ties > 1 ? "joint " : ""}${ord(vals.indexOf(v) + 1)} of ${vals.length}`;
}

const bigCities = cities.filter((c) => c.population >= CITY_MIN).sort((a, b) => b.population - a.population);
const cityPage = new Set(bigCities.map((c) => c.id));
const stateSlug = new Map(states.map((s) => [s.id, slug(s.name)]));
const stateName = new Map(states.map((s) => [s.id, s.name]));
const popRank = new Map([...cities].sort((a, b) => b.population - a.population).map((c, i) => [c.id, i + 1]));
/** wonders whose own hex the grid gives to another state: Chandigarh is a single hex, and the Capitol Complex's cell is Haryana's */
export const WONDER_STATE = { "capitol-complex": "CH" };
export const wonderState = (w) => WONDER_STATE[w.id] ?? stateAt(w.lon, w.lat);
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const rankWord = (n) => (n === 1 ? "" : ord(n) + " ");
/** search results show about 155 characters of a description */
const clip = (t) => (t.length <= 155 ? t : t.slice(0, t.lastIndexOf(" ", 152)).replace(/[,;:]$/, "") + "…");
const kindWord = (s) => (s.type === "ut" || /union/i.test(s.type ?? "") ? "union territory" : "state");

function statePage(s) {
  const path = `/india/${stateSlug.get(s.id)}/`;
  const ds = districts.filter((d) => d.state === s.id).sort((a, b) => a.name.localeCompare(b.name));
  const cs = cities.filter((c) => c.state === s.id).sort((a, b) => b.population - a.population);
  const ws = wonders.filter((w) => typeof w.lat === "number" && wonderState(w) === s.id);
  const kind = kindWord(s);
  const census = src("State population, literacy"), langs = src("Languages (states");
  const facts = STATE_FACTS.map(([theme, ids]) => {
    const rows = ids.map((id) => indById.get(id)).filter((i) => i && typeof i.values[s.id] === "number").map((i) =>
      `<tr><td>${esc(i.label)}</td><td class="v">${esc(withUnit(i.values[s.id], i.unit))}</td><td>${esc(rankOf(i, s.id))}</td><td class="s">${srcCell({ source: i.source, url: i.sourceUrl }, i.vintage)}</td></tr>`);
    return rows.length ? `<h2>${esc(theme)}</h2><table><thead><tr><th scope="col">Figure</th><th scope="col">Value</th><th scope="col">Rank (highest first)</th><th scope="col">Source and date</th></tr></thead><tbody>${rows.join("")}</tbody></table>` : "";
  }).join("\n");
  const pop = indById.get("population_2011")?.values[s.id] ?? s.population, gsdp = indById.get("gsdp_usd_bn")?.values[s.id];
  const head = `${s.name}, ${kind} of India: ${int(pop)} people (Census 2011)${gsdp ? `, GSDP US$${num(gsdp)} billion (${indById.get("gsdp_usd_bn").vintage})` : ""}, ${plural(ds.length, "district")}`;
  // the longest that fits: two cities, one, or none (never cut in the middle of a name)
  const description = [cs.slice(0, 2), cs.slice(0, 1), []].map((l) => `${head}${l.length ? `, cities including ${l.map((c) => c.name).join(" and ")}` : ""}.`).find((t) => t.length <= 155) ?? clip(head + ".");
  const dots = cs.map((c) => ({ lon: c.lon, lat: c.lat, name: c.name, big: cityPage.has(c.id) }));
  const body = `${s.motto ? `<p class="lead">${esc(s.motto)} <span class="note">(the map's motto for ${esc(s.name)})</span></p>` : ""}
<div class="hero">
<figure>${stateSvg(s.id, dots, `Shape of ${s.name} on the indiaciv hex map, with its cities`)}<figcaption class="note">${esc(s.name)} on the indiaciv hex map; dots are cities on the map, gold ones have their own page.</figcaption></figure>
<div>
<a class="cta" href="${mapLink("state", s.id)}">Open ${esc(s.name)} on the map</a>
<ul class="key">
${s.capital ? `<li>Capital: <b>${esc(s.capital)}</b></li>` : ""}
<li>Population: <b>${int(pop)}</b> (Census 2011)${s.populationProj2025 ? `; about <b>${num(s.populationProj2025 / 1e6)} million</b> projected for 2025` : ""}</li>
${s.areaKm2 ? `<li>Area: <b>${int(s.areaKm2)} km²</b></li>` : ""}
<li>Districts: <b>${ds.length}</b>${cs.length ? `; cities on the map: <b>${cs.length}</b>` : ""}</li>
${s.languages?.length ? `<li>Main languages: <b>${esc(s.languages.join(", "))}</b> (${srcCell(langs, "")})</li>` : ""}
${ws.length ? `<li>Wonders on the map: <b>${ws.length}</b></li>` : ""}
</ul>
<p class="note">Population (2011): ${srcCell(census, census?.vintage)}${s.areaKm2 && indById.get("area_km2") ? `; area: ${srcCell({ source: indById.get("area_km2").source, url: indById.get("area_km2").sourceUrl }, indById.get("area_km2").vintage)}` : ""}${s.populationProj2025 ? `; 2025 projection: ${srcCell(src("State population projections"), "")}` : ""}.</p>
</div>
</div>
${facts}
${cs.length ? `<h2>Cities</h2><ul class="cols">${cs.map((c) => `<li>${cityPage.has(c.id) ? `<a href="/india/city/${c.id}/">${esc(c.name)}</a>` : `<a href="${mapLink("city", c.id)}">${esc(c.name)}</a>`} <span class="note">${int(c.population)}</span></li>`).join("")}</ul><p class="note">Population at the 2011 Census (city or urban agglomeration). Cities of a million or more have their own page; the others open on the map.</p>` : ""}
${ws.length ? `<h2>Wonders</h2><ul class="cols">${ws.map((w) => `<li><a href="${mapLink("wonder", w.id)}">${esc(w.name)}</a></li>`).join("")}</ul>` : ""}
<h2>Districts</h2>
<ul class="cols">${ds.map((d) => `<li><a href="${mapLink("district", d.id)}">${esc(d.name)}</a></li>`).join("")}</ul>
<p class="note">Each district opens on the map with its Census 2011 and NFHS-5 figures. District list: ${srcCell(src("District list"), "as of Nov 2026")}.</p>`;
  return {
    path, html: page({
      path, title: fit(`${s.name}: population, economy and districts`, `${s.name}: facts and districts`, s.name), description, h1: s.name,
      crumbs: [["indiaciv", "/"], ["States and cities", "/india/"], [s.name, ""]], body,
      ld: { "@context": "https://schema.org", "@type": "AdministrativeArea", name: s.name, url: SITE + path, containedInPlace: { "@type": "Country", name: "India" } },
    }),
  };
}

const SECTOR_SRC = src("City yields: worker counts"), CITY_POP = src("City populations"), LORE = src("History, culture and flavour text");
function cityPageOf(c) {
  const path = `/india/city/${c.id}/`, st = stateName.get(c.state) ?? c.state;
  const area = c.area?.districts ?? [];
  const sectors = (c.districts ?? []).filter((x) => typeof x.share === "number");
  const peers = (c.peers ?? []).map((p) => cities.find((x) => x.id === p.id)).filter(Boolean);
  const capital = c.capital === "national" ? "National capital" : c.capital === "state" ? `Capital of ${st}` : "";
  const description = clip(`${c.name}, ${st}: ${int(c.population)} people at the 2011 Census, the ${rankWord(popRank.get(c.id))}largest city on the indiaciv map, and what its workers do.`);
  const body = `<p class="lead">${[capital, c.title ? `on the map: ${c.title}` : ""].filter(Boolean).map((x, i) => esc(i === 0 ? x.charAt(0).toUpperCase() + x.slice(1) : x)).join(" · ")}</p>
<div class="hero">
<figure>${stateSvg(c.state, [{ lon: c.lon, lat: c.lat, name: c.name, big: true }], `Where ${c.name} is in ${st}, on the indiaciv hex map`)}<figcaption class="note">${esc(c.name)} in ${esc(st)} on the indiaciv hex map.</figcaption></figure>
<div>
<a class="cta" href="${mapLink("city", c.id)}">Open ${esc(c.name)} on the map</a>
<ul class="key">
<li>State: <b><a href="/india/${stateSlug.get(c.state)}/">${esc(st)}</a></b></li>
<li>Population: <b>${int(c.population)}</b> (${srcCell(CITY_POP, "Census 2011")})</li>
<li>Rank by population: <b>${ord(popRank.get(c.id))}</b> of ${cities.length} cities on the map</li>
${area.length ? `<li>Counted from the district${area.length > 1 ? "s" : ""}: <b>${esc(area.map((d) => d.name).join(", "))}</b>${c.area.pop2011 ? ` (${int(c.area.pop2011)} people in 2011)` : ""}</li>` : ""}
</ul>
</div>
</div>
${(c.facts ?? []).length ? `<h2>Known for</h2><ul>${c.facts.map((f) => `<li>${esc(f)}</li>`).join("")}</ul><p class="note">${srcCell(LORE, "")}.</p>` : ""}
${sectors.length ? `<h2>What its workers do</h2>
<table><thead><tr><th scope="col">Sector</th><th scope="col">Share of workers</th><th scope="col">India</th><th scope="col">Times the national share</th></tr></thead><tbody>
${sectors.map((x) => `<tr><td>${esc(x.name)}</td><td class="v">${num(x.share)}%</td><td>${num(x.natShare)}%</td><td>${num(x.lq)}×</td></tr>`).join("")}
</tbody></table>
<p class="note">The sectors where ${esc(c.name)}'s home district${area.length > 1 ? "s" : ""} employ the most people compared with India as a whole. Source: ${srcCell(SECTOR_SRC, "Census 2011")}.</p>` : ""}
${area.length && c.area.why ? `<p class="note">${esc(c.area.why)}</p>` : ""}
${peers.length ? `<h2>Most similar cities</h2><ul>${peers.map((p) => `<li>${cityPage.has(p.id) ? `<a href="/india/city/${p.id}/">${esc(p.name)}</a>` : `<a href="${mapLink("city", p.id)}">${esc(p.name)}</a>`}, ${esc(stateName.get(p.state) ?? "")}</li>`).join("")}</ul><p class="note">Closest by the mix of work their people do (Census 2011 worker shares).</p>` : ""}`;
  return {
    path, html: page({
      path, title: fit(`${c.name}, ${st}: population and economy`, `${c.name}: population and economy`, c.name), description, h1: c.name,
      crumbs: [["indiaciv", "/"], ["States and cities", "/india/"], [st, `/india/${stateSlug.get(c.state)}/`], [c.name, ""]], body,
      ld: { "@context": "https://schema.org", "@type": "City", name: c.name, url: SITE + path, geo: { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lon }, containedInPlace: { "@type": "AdministrativeArea", name: st } },
    }),
  };
}

function indexPage() {
  const path = "/india/";
  const sorted = [...states].sort((a, b) => a.name.localeCompare(b.name));
  const body = `<p class="lead">Every state and union territory of India, and every city of a million or more people, with facts and their sources. Each one opens on the indiaciv hex map.</p>
<a class="cta" href="/">Open the map of India</a>
<h2>States and union territories (${states.length})</h2>
<ul class="cols">${sorted.map((s) => `<li><a href="/india/${stateSlug.get(s.id)}/">${esc(s.name)}</a></li>`).join("")}</ul>
<h2>Cities of a million or more (${bigCities.length})</h2>
<ul class="cols">${bigCities.map((c) => `<li><a href="/india/city/${c.id}/">${esc(c.name)}</a> <span class="note">${esc(stateName.get(c.state) ?? "")}</span></li>`).join("")}</ul>
<p class="note">City populations: ${srcCell(CITY_POP, "Census 2011")}.</p>`;
  return { path, html: page({ path, title: "States and cities of India: facts and sources | indiaciv", description: `All ${states.length} states and union territories of India and its ${bigCities.length} cities of a million or more, with population, economy and districts, each with sources.`, h1: "States and cities of India", crumbs: [["indiaciv", "/"], ["States and cities", ""]], body }) };
}

/** every page: [{ path, html }] */
export function buildPages() {
  // duplicate slugs would make two pages share an address
  const seen = new Set();
  for (const p of [...states.map((s) => stateSlug.get(s.id)), ...bigCities.map((c) => "city/" + c.id)]) { if (seen.has(p) || p === "city") throw new Error(`pages: duplicate address /india/${p}/`); seen.add(p); }
  return [indexPage(), ...states.map(statePage), ...bigCities.map(cityPageOf)];
}
export function sitemap(pages) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["/", ...pages.map((p) => p.path)].map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join("\n")}\n</urlset>\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = join(root, process.argv[2] ?? "dist-web");
  rmSync(join(out, "india"), { recursive: true, force: true });
  const pages = buildPages();
  for (const p of pages) { const f = join(out, p.path, "index.html"); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, p.html); }
  writeFileSync(join(out, "india", "pages.css"), CSS + "\n");
  writeFileSync(join(out, "sitemap.xml"), sitemap(pages));
  console.log(`pages: ${pages.length} pages (${states.length} states and UTs, ${bigCities.length} cities, 1 index) and sitemap.xml in ${out}`);
}
