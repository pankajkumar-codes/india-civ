// Right-side panel (bottom sheet on phones) for selections + hex tooltip.
import { app, emit, type Selection } from "../state";
import { cities, wonders, resources, infra, history, nature, culture, stateById, cityById, cultureByState } from "../core/data";
import { projectLonLat } from "../core/geo";
import { terrain, elevation, stateIdx, riverCls, stateIdOf, stateNameOf, stateGeo, COLS, cellAt, inGrid, idx, cellX, cellY, stateIdAtLL } from "../core/world";
import { TERRAIN_NAME } from "../render/palette";
import { lensById, languageColor } from "../render/lens";
import { badgeURL, DISTRICT_COLOR, RESOURCE_COLOR, INFRA_COLOR, SITE_COLOR, PARK_COLOR } from "../render/icons";
import { cityGeoById, fmtYear, llOf } from "../render/scene";
import { flyTo } from "../view";
import { RESOURCE_INFO, INFRA_INFO, INFRA_LABEL } from "../core/lore";
import { $, esc, fmtBig } from "./hud";
import { openCompare } from "./compare";

const panel = () => $("panel");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");
const n0 = (v: number | undefined) => (v === undefined || !isFinite(v) ? "—" : v.toLocaleString("en-IN", { maximumFractionDigits: 0 }));
const n1 = (v: number | undefined) => (v === undefined || !isFinite(v) || v === 0 ? "—" : v.toLocaleString("en-IN", { maximumFractionDigits: 1 }));
const dist = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const stateOfLL = stateIdAtLL;
let stateTab = "economy";
export function setStateTab(t: string) { stateTab = t; }
function nearestCity(lon: number, lat: number) {
  const p = projectLonLat(lon, lat); let best: { c: (typeof cities)[number]; d: number } | null = null;
  for (const c of cities) { const d = dist(p, projectLonLat(c.lon, c.lat)); if (!best || d < best.d) best = { c, d }; }
  return best;
}

export function initPanel() {
  panel().addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest(".close")) { select(null); return; }
    const lk = t.closest<HTMLElement>("[data-sel]"); if (lk) { const [k, ...rest] = lk.dataset.sel!.split(":"); select({ kind: k, id: rest.join(":") } as Selection); return; }
    const tab = t.closest<HTMLElement>("[data-tab]"); if (tab) { stateTab = tab.dataset.tab!; render(); return; }
    const cmp = t.closest<HTMLElement>("[data-compare]"); if (cmp) { const [k, id] = cmp.dataset.compare!.split(":"); openCompare(k as "state" | "city", id); return; }
    const yr = t.closest<HTMLElement>("[data-year]"); if (yr) { app.yearTouched = true; app.year = parseInt(yr.dataset.year!, 10); if (app.mode !== "history") { app.mode = "history"; emit("mode"); } emit("year"); }
  });
}

export function select(sel: Selection, fly = true) {
  app.selection = sel; emit("select");
  if (!sel) { panel().hidden = true; return; }
  if (fly) {
    const p = selPos(sel);
    if (p) {
      const wide = app.W > 640; const offX = wide && app.W > 900 ? 185 : 0, offY = wide ? 0 : app.H * 0.22;
      let ss = sel.kind === "empire" ? Math.min(app.s, 0.35) : Math.max(app.s, 1.6);
      let tx = p[0], ty = p[1];
      if (sel.kind === "state") {
        // fit the whole state into the part of the screen not covered by the panel / bottom sheet
        const g = stateGeo.find((x) => x.id === sel.id);
        if (g) {
          const bw = g.x1 - g.x0 + 60, bh = g.y1 - g.y0 + 60;
          const aw = app.W - (wide && app.W > 900 ? 420 : 40), ah = wide ? app.H - 150 : app.H * 0.42 - 110;
          ss = Math.max(0.12, Math.min(2.2, aw / bw, ah / bh)); tx = (g.x0 + g.x1) / 2; ty = (g.y0 + g.y1) / 2;
        } else ss = Math.max(0.3, app.s);
      }
      flyTo(tx + offX / ss, ty + offY / ss, ss);
    }
  }
  render();
}
function selPos(sel: NonNullable<Selection>): [number, number] | null {
  const P = (o?: { lon: number; lat: number }) => (o ? projectLonLat(o.lon, o.lat) : null);
  switch (sel.kind) {
    case "city": { const g = cityGeoById.get(sel.id); return g ? [cellX(g.col, g.row), cellY(g.row)] : null; }
    case "state": { const g = stateGeo.find((s) => s.id === sel.id); return g ? [g.cx, g.cy] : null; }
    case "wonder": return P(wonders.find((w) => w.id === sel.id));
    case "site": return P(history.sites.find((w) => w.id === sel.id));
    case "park": return P(nature.parks.find((w) => w.id === sel.id));
    case "infra": return P(infra.find((w) => w.id === sel.id));
    case "resource": return P(resources.find((w) => w.id === sel.id));
    case "peak": return P([...nature.peaks, ...nature.passes].find((w) => w.name === sel.id));
    case "empire": { const e = history.empires.find((w) => w.id === sel.id); return e?.capitalLatLon ? projectLonLat(...llOf(e.capitalLatLon)) : null; }
  }
  return null;
}

function header(title: string, epi?: string, meta?: string, icon?: string) {
  return `<div class="ph"><h2>${icon ? `<img src="${icon}" width="26" height="26" alt="">` : ""}${esc(title)}</h2>${epi ? `<div class="epi">${esc(epi)}</div>` : ""}${meta ? `<div class="meta">${meta}</div>` : ""}<button class="close" title="Close (Esc)">✕</button></div>`;
}
const kv = (rows: [string, string][]) => `<dl class="kv">${rows.filter((r) => r[1] && r[1] !== "—").map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
const bars = (rows: { label: string; v: number; color?: string }[], unit = "%", max?: number) => {
  const m = max ?? Math.max(1, ...rows.map((r) => r.v));
  return rows.map((r) => `<div class="bar"><span>${esc(r.label)}</span><div class="tr"><div class="fi" style="width:${Math.max(1, (r.v / m) * 100)}%;${r.color ? `background:${r.color}` : ""}"></div></div><span class="v">${n1(r.v)}${unit}</span></div>`).join("");
};
const chips = (arr?: string[]) => (arr && arr.length ? `<div class="chips">${arr.map((a) => `<span class="chip">${esc(a)}</span>`).join("")}</div>` : `<div class="muted">No entries yet.</div>`);
function nearby(p: [number, number], km: number, exclude?: string) {
  const items: { d: number; html: string }[] = [];
  for (const w of wonders) { const d = dist(p, projectLonLat(w.lon, w.lat)); if (d < km && w.id !== exclude) items.push({ d, html: `<li class="link" data-sel="wonder:${esc(w.id)}"><img src="${badgeURL(w.kind, "#6a2a5a", 22, "diamond")}" alt="">${esc(w.name)}<span class="r">${Math.round(d)} km</span></li>` }); }
  for (const r of resources) { const d = dist(p, projectLonLat(r.lon, r.lat)); if (d < km) items.push({ d: d + 0.1, html: `<li class="link" data-sel="resource:${esc(r.id)}"><img src="${badgeURL(r.kind, RESOURCE_COLOR[r.kind] ?? "#777")}" alt="">${esc(r.label || cap(r.kind))}<span class="r">${Math.round(d)} km</span></li>` }); }
  for (const pk of nature.parks) { const d = dist(p, projectLonLat(pk.lon, pk.lat)); if (d < km && pk.id !== exclude) items.push({ d: d + 0.2, html: `<li class="link" data-sel="park:${esc(pk.id)}"><img src="${badgeURL(pk.kind, PARK_COLOR[pk.kind] ?? "#2f7a3a")}" alt="">${esc(pk.name)}<span class="r">${Math.round(d)} km</span></li>` }); }
  items.sort((a, b) => a.d - b.d);
  return items.slice(0, 10).map((i) => i.html).join("");
}
const YIELD = [["food", "#6aa84f", "F", "Food"], ["production", "#b5653a", "P", "Prod"], ["gold", "#d4a017", "G", "Gold"], ["science", "#3d7fc4", "S", "Sci"], ["culture", "#9b59b6", "C", "Cult"], ["faith", "#e8e0c8", "✦", "Faith"]] as const;

function render() {
  const sel = app.selection; const el = panel(); if (!sel) { el.hidden = true; return; }
  let html = "";
  if (sel.kind === "city") html = cityPanel(sel.id);
  else if (sel.kind === "state") html = statePanel(sel.id);
  else html = miscPanel(sel);
  if (!html) { el.hidden = true; app.selection = null; return; } // unknown id (e.g. stale link): drop it
  el.innerHTML = html; el.hidden = false;
}

function cityPanel(id: string) {
  const c = cityById.get(id); if (!c) return "";
  const st = stateById.get(c.state);
  const star = c.capital === "national" ? "★ National capital · " : c.capital === "state" ? "☆ State capital · " : "";
  let h = header(c.name, c.title, `${star}<a data-sel="state:${esc(c.state)}" style="color:#e8c36a;cursor:pointer">${esc(st?.name ?? c.state)}</a> · Tier ${c.tier}`);
  h += `<div class="pb"><div class="yields">${YIELD.map(([k, col, sym, short]) => `<div class="yield" title="${cap(k)}"><div class="yi" style="background:${col};${k === "faith" ? "color:#6a4a22" : ""}">${sym}</div><b>${c.yields[k] ?? 0}</b><span>${short}</span></div>`).join("")}</div>`;
  h += `<h3>Vital statistics</h3>` + kv([
    ["Population (2011 UA)", n0(c.population)], ["Population (recent est.)", c.populationEst ? n0(c.populationEst) : "—"],
    ["Metro GDP (gold)", c.gdpUsdBn ? `$${n1(c.gdpUsdBn)} bn` : "—"], ["Coordinates", `${c.lat.toFixed(2)}°N, ${c.lon.toFixed(2)}°E`],
  ]);
  const g = cityGeoById.get(id);
  if (c.districts.length) h += `<h3>Districts</h3><ul class="list">${c.districts.map((d) => `<li><img src="${badgeURL(d.type, DISTRICT_COLOR[d.type] ?? "#777", 22, "hex")}" alt="">${esc(d.name)}<span class="r">${cap(d.type)}</span></li>`).join("")}</ul>`;
  if (c.facts?.length) h += `<h3>Facts</h3><ul class="facts">${c.facts.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`;
  const nb = g ? nearby([g.x, g.y], 160) : ""; if (nb) h += `<h3>Nearby</h3><ul class="list">${nb}</ul>`;
  h += `<button class="pbtn" data-compare="city:${esc(id)}">Compare with…</button>`;
  return h + `</div>`;
}

function statePanel(id: string) {
  const s = stateById.get(id); const sg = stateGeo.find((g) => g.id === id);
  const name = s?.name ?? sg?.name ?? id;
  const cu = cultureByState.get(id);
  let h = header(name, s?.motto, s ? `${s.type === "ut" ? "Union territory" : "State"} · Capital: ${esc(s.capital)}` : "");
  h += `<div class="pb"><div class="tabs">${["economy", "people", "culture"].map((t) => `<button class="tab ${stateTab === t ? "on" : ""}" data-tab="${t}">${cap(t)}</button>`).join("")}</div>`;
  if (!s && stateTab !== "culture") h += `<p class="muted">No curated statistics for this region yet.</p>`;
  const top = cities.filter((c) => c.state === id).sort((a, b) => (b.populationEst || b.population) - (a.populationEst || a.population));
  if (stateTab === "economy" && s) {
    const pop = s.populationEst2024 || s.population;
    h += kv([
      ["Population (2011)", n0(s.population)], ["Population (2024 est.)", s.populationEst2024 ? n0(s.populationEst2024) : "—"],
      ["Area", `${n0(s.areaKm2)} km²`], ["Density", s.areaKm2 ? `${n0(pop / s.areaKm2)} /km²` : "—"],
      ["GSDP (gold)", s.gsdpUsdBn ? `$${n1(s.gsdpUsdBn)} bn <span class="muted">(${esc(s.gsdpYear)})</span>` : "—"],
      ["Per capita", s.perCapitaUsd ? `$${n0(s.perCapitaUsd)}` : "—"], ["Urban", s.urbanPct ? `${n1(s.urbanPct)}%` : "—"],
      ["Normal rainfall", s.rainfallMm ? `${n0(s.rainfallMm)} mm` : "—"],
    ]);
    if (top.length) h += `<h3>Top cities</h3><ul class="list">${top.slice(0, 10).map((c) => `<li class="link" data-sel="city:${esc(c.id)}">${c.capital ? "★ " : ""}${esc(c.name)}<span class="r">${fmtBig(c.populationEst || c.population)}</span></li>`).join("")}</ul>`;
    const res = resources.filter((r) => stateOfLL(r.lon, r.lat) === id);
    if (res.length) h += `<h3>Resources</h3><div class="chips">${[...new Set(res.map((r) => r.kind))].map((k) => `<span class="chip"><img src="${badgeURL(k, RESOURCE_COLOR[k] ?? "#777", 14)}" style="width:14px;height:14px;vertical-align:-2px" alt=""> ${cap(k)}</span>`).join("")}</div>`;
    const inf = infra.filter((r) => stateOfLL(r.lon, r.lat) === id);
    if (inf.length) h += `<h3>Infrastructure</h3><ul class="list">${inf.slice(0, 12).map((f) => `<li class="link" data-sel="infra:${esc(f.id)}"><img src="${badgeURL(f.kind, INFRA_COLOR[f.kind] ?? "#556", 22, "diamond")}" alt="">${esc(f.name)}<span class="r">${cap(f.kind)}</span></li>`).join("")}</ul>`;
  }
  if (stateTab === "people") {
    if (s) h += kv([["Literacy (2011)", s.literacy ? `${n1(s.literacy)}%` : "—"], ["Sex ratio", s.sexRatio ? `${n0(s.sexRatio)} ♀ / 1000 ♂` : "—"], ["Urban population", s.urbanPct ? `${n1(s.urbanPct)}%` : "—"]]);
    const langs = cu?.languagesSpoken?.length ? cu.languagesSpoken : null;
    h += `<h3>Languages</h3>`;
    if (langs) h += bars(langs.map((l) => ({ label: l.name, v: l.pct, color: languageColor(l.name) })), "%", 100);
    else if (s?.languages.length) h += chips(s.languages); else h += `<div class="muted">No data.</div>`;
    if (cu?.religionPct && Object.keys(cu.religionPct).length) {
      const RC: Record<string, string> = { Hindu: "#e67e22", Muslim: "#27ae60", Christian: "#2980b9", Sikh: "#d4a017", Buddhist: "#c0392b", Jain: "#8e44ad" };
      h += `<h3>Religion</h3>` + bars(Object.entries(cu.religionPct).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, v, color: RC[k] })), "%", 100);
    }
  }
  if (stateTab === "culture") {
    if (!cu) h += `<p class="muted">No culture entries for this state yet.</p>`;
    else for (const [k, label] of [["dances", "Dances"], ["festivals", "Festivals"], ["cuisine", "Cuisine"], ["crafts", "Crafts"], ["music", "Music"], ["attire", "Attire"], ["sports", "Sports"]] as const) {
      const v = cu[k]; if (v && v.length) h += `<h3>${label}</h3>${chips(v)}`;
    }
    const un = culture.unescoIntangible.filter((u) => u.state === id);
    if (un.length) h += `<h3>UNESCO intangible heritage</h3><ul class="list">${un.map((u) => `<li>◈ ${esc(u.name)}<span class="r">${u.year}</span></li>`).join("")}</ul>`;
  }
  h += `<button class="pbtn" data-compare="state:${esc(id)}">Compare with…</button>`;
  return h + `</div>`;
}

function miscPanel(sel: NonNullable<Selection>) {
  if (sel.kind === "wonder") {
    const w = wonders.find((x) => x.id === sel.id); if (!w) return "";
    return header(w.name, `${cap(w.kind)} wonder${w.year ? " · " + w.year : ""}`, stateNameLL(w.lon, w.lat), badgeURL(w.kind, "#6a2a5a", 26, "diamond")) +
      `<div class="pb"><p class="blurb">${esc(w.blurb)}</p><h3>Nearby</h3><ul class="list">${nearby(projectLonLat(w.lon, w.lat), 150, w.id) || "<li class='muted'>Nothing catalogued nearby.</li>"}</ul></div>`;
  }
  if (sel.kind === "site") {
    const s = history.sites.find((x) => x.id === sel.id); if (!s) return "";
    const era = history.eras.find((e) => e.id === s.era);
    return header(s.name, `${cap(s.kind)} · ${s.period}`, `${esc(era?.name ?? s.era)} · ${stateNameLL(s.lon, s.lat)}`, badgeURL(s.kind, SITE_COLOR[s.kind] ?? "#7a5a3a", 26)) +
      `<div class="pb"><p class="blurb">${esc(s.blurb)}</p>${era ? `<button class="pbtn" data-year="${Math.round((era.start + era.end) / 2)}">Jump timeline to the ${esc(era.name)}</button>` : ""}</div>`;
  }
  if (sel.kind === "park") {
    const p = nature.parks.find((x) => x.id === sel.id); if (!p) return "";
    return header(p.name, cap(p.kind), stateNameLL(p.lon, p.lat), badgeURL(p.kind, PARK_COLOR[p.kind] ?? "#2f7a3a", 26)) +
      `<div class="pb">${p.blurb ? `<p class="blurb">${esc(p.blurb)}</p>` : ""}${kv([["Area", p.areaKm2 ? `${n0(p.areaKm2)} km²` : "—"]])}${p.flagship?.length ? `<h3>Flagship species</h3>${chips(p.flagship)}` : ""}<h3>Nearby</h3><ul class="list">${nearby(projectLonLat(p.lon, p.lat), 150, p.id) || "<li class='muted'>—</li>"}</ul></div>`;
  }
  if (sel.kind === "peak") {
    const p = nature.peaks.find((x) => x.name === sel.id); const ps = nature.passes.find((x) => x.name === sel.id); const o = p ?? ps; if (!o) return "";
    return header(o.name, p ? "Mountain peak" : "Mountain pass", stateNameLL(o.lon, o.lat), badgeURL(p ? "peak" : "pass", "#6e6153", 26)) +
      `<div class="pb">${kv([["Elevation", `${n0(o.elevationM)} m`], ["Coordinates", `${o.lat.toFixed(2)}°N, ${o.lon.toFixed(2)}°E`]])}</div>`;
  }
  if (sel.kind === "infra") {
    const f = infra.find((x) => x.id === sel.id); if (!f) return "";
    const nc = nearestCity(f.lon, f.lat);
    return header(f.name, INFRA_LABEL[f.kind] ?? cap(f.kind), stateNameLL(f.lon, f.lat), badgeURL(f.kind, INFRA_COLOR[f.kind] ?? "#556", 26, "diamond")) +
      `<div class="pb"><p class="blurb">${esc(INFRA_INFO[f.kind] ?? "")}</p>${kv([["Type", esc(INFRA_LABEL[f.kind] ?? cap(f.kind))], ["Capacity", f.capacity ? esc(f.capacity) : "—"], ["State", stateNameLL(f.lon, f.lat) || "—"], ["Nearest city", nc ? `<a data-sel="city:${esc(nc.c.id)}" style="cursor:pointer;color:#6a3a10">${esc(nc.c.name)}</a> (${Math.round(nc.d)} km)` : "—"], ["Coordinates", `${f.lat.toFixed(2)}°N, ${f.lon.toFixed(2)}°E`]])}
      <h3>Other ${esc(INFRA_LABEL[f.kind] ?? f.kind)}s</h3><ul class="list">${infra.filter((x) => x.kind === f.kind && x.id !== f.id).slice(0, 12).map((x) => `<li class="link" data-sel="infra:${esc(x.id)}">${esc(x.name)}<span class="r">${stateNameLL(x.lon, x.lat)}</span></li>`).join("") || "<li class='muted'>—</li>"}</ul></div>`;
  }
  if (sel.kind === "resource") {
    const r = resources.find((x) => x.id === sel.id); if (!r) return "";
    const info = RESOURCE_INFO[r.kind]; const nc = nearestCity(r.lon, r.lat);
    const same = resources.filter((x) => x.kind === r.kind);
    const byState = new Map<string, number>(); for (const x of same) { const st = stateNameLL(x.lon, x.lat) || "—"; byState.set(st, (byState.get(st) ?? 0) + 1); }
    return header(r.label ? `${info?.name ?? cap(r.kind)} · ${r.label}` : info?.name ?? cap(r.kind), `${info?.cat ?? "Bonus"} resource`, stateNameLL(r.lon, r.lat), badgeURL(r.kind, RESOURCE_COLOR[r.kind] ?? "#777", 26)) +
      `<div class="pb">${info ? `<p class="blurb">${esc(info.desc)}</p>` : ""}${kv([["Resource", esc(info?.name ?? cap(r.kind))], ["Producing region", r.label ? esc(r.label) : "—"], ["State", stateNameLL(r.lon, r.lat) || "—"], ["Nearest city", nc ? `<a data-sel="city:${esc(nc.c.id)}" style="cursor:pointer;color:#6a3a10">${esc(nc.c.name)}</a> (${Math.round(nc.d)} km)` : "—"], ["Coordinates", `${r.lat.toFixed(2)}°N, ${r.lon.toFixed(2)}°E`]])}
      <h3>Where else (${same.length} deposits on map)</h3><div class="chips">${[...byState].sort((a, b) => b[1] - a[1]).map(([st, n]) => `<span class="chip">${st} ×${n}</span>`).join("")}</div>
      <ul class="list" style="margin-top:6px">${same.filter((x) => x.id !== r.id).slice(0, 12).map((x) => `<li class="link" data-sel="resource:${esc(x.id)}">${esc(x.label || cap(x.kind))}<span class="r">${stateNameLL(x.lon, x.lat)}</span></li>`).join("") || "<li class='muted'>—</li>"}</ul></div>`;
  }
  if (sel.kind === "empire") {
    const e = history.empires.find((x) => x.id === sel.id); if (!e) return "";
    return header(e.name, `${fmtYear(e.start)} – ${fmtYear(e.end)}`, `Capital: ${esc(e.capital)}`, badgeURL("capital", e.color || "#7a2f3a", 26)) +
      `<div class="pb"><p class="blurb">${esc(e.blurb)}</p>${e.rulers?.length ? `<h3>Notable rulers</h3>${chips(e.rulers)}` : ""}<button class="pbtn" data-year="${Math.round((e.start + e.end) / 2)}">Show on timeline</button></div>`;
  }
  return "";
}
function stateNameLL(lon: number, lat: number) { const id = stateOfLL(lon, lat); return esc(stateById.get(id)?.name ?? (id || "")); }

// ---- tooltip ----
export function showTooltip(x: number, y: number, i: number) {
  const tt = $("tooltip"); const t = terrain[i], k = stateIdx[i];
  const L = lensById(app.lens);
  const sid = stateIdOf(k);
  let h = `<b>${esc(TERRAIN_NAME[t] ?? "Unknown")}</b>`;
  h += `<div class="row"><span>Elevation</span><span>${elevation[i] > 0 ? elevation[i].toLocaleString() + " m" : "sea level"}</span></div>`;
  if (k) h += `<div class="row"><span>State</span><span>${esc(stateNameOf(k))}</span></div>`;
  if (riverCls[i]) h += `<div class="row"><span>River</span><span>${["", "stream", "river", "great river"][riverCls[i]]}</span></div>`;
  if (k && L.value) h += `<div class="row"><span>${esc(L.short)}</span><span>${esc(L.value(k))}</span></div>`;
  const c = i % COLS, r = Math.floor(i / COLS); h += `<div class="row"><span>Hex</span><span>${c}, ${r}</span></div>`;
  if (k && sid) h += `<a data-state="${esc(sid)}">Open ${esc(stateNameOf(k))} →</a>`;
  tt.innerHTML = h; tt.hidden = false;
  const w = tt.offsetWidth, hh = tt.offsetHeight;
  tt.style.left = Math.min(app.W - w - 8, x + 14) + "px"; tt.style.top = Math.min(app.H - hh - 8, Math.max(60, y + 10)) + "px";
  const a = tt.querySelector<HTMLElement>("a[data-state]"); if (a) a.onclick = () => { hideTooltip(); select({ kind: "state", id: a.dataset.state! }); };
  // political-ish lenses: click directly opens state
  if (k && sid && app.lens !== "terrain" && app.lens !== "elevation" && app.mode === "map") { hideTooltip(); select({ kind: "state", id: sid }, false); }
}
export function hideTooltip() { $("tooltip").hidden = true; }
