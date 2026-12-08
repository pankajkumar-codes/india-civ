// Right-side panel (bottom sheet on phones) for selections + hex clicks.
import { app, emit, type Selection } from "../state";
import { cities, wonders, resources, infra, history, nature, culture, stateById, cityById, cultureByState, districts, districtById, military, hazards, indicatorById, commerce, detailsLoaded, loadDetails } from "../core/data";
import { yieldBreakdown, YIELD_RULE, YIELD_UNIT, YIELD_YEAR, SCALE_RULE, AREA_RULE, DISTRICT_RULE, PEER_RULE, SRC_WORKERS, SRC_GSDP, SRC_WORSHIP, type YKey } from "../core/yieldcalc";
import { fmt } from "./advisors/format";
import { projectLonLat } from "../core/geo";
import { terrain, elevation, stateIdx, riverCls, stateIdOf, stateNameOf, stateGeo, COLS, cellAt, inGrid, idx, cellX, cellY, stateIdAtLL, districtIdx, districtIdOf, districtGeoById, worldDistricts } from "../core/world";
import { TERRAIN_NAME } from "../render/palette";
import { lensById, languageColor, NFHS_META, RELIGION_COLOR, HAZARD_COLOR, zonesAtCell, hazardZonePts } from "../render/lens";
import { badgeURL, DISTRICT_COLOR, RESOURCE_COLOR, INFRA_COLOR, SITE_COLOR, PARK_COLOR, MIL_COLOR } from "../render/icons";
import { cityGeoById, fmtYear, llOf } from "../render/scene";
import { flyTo } from "../view";
import { RESOURCE_INFO, INFRA_INFO, INFRA_LABEL } from "../core/lore";
import { $, esc, fmtBig, srcCap, srcOf, setLens } from "./hud";
import { openCompare } from "./compare";
import { follow3D } from "./view3dctl";
import type { Focus3D } from "../view3d/index";
import { panelInsets } from "./mobile";
import { isPhone } from "./device";
import { makeOperable, activateOnKey } from "./a11y";
import { ehParties, aeHistory, lsHistory } from "../core/elhist";
import { pcAtCell, pcsInCells, parties, seatsBy, monsoonAt, monsoonState, monsoonInfo, pm25At, pm25State, pm25Info, cropsAt, cropsState, cropsInfo, motherTongueAt, digitalState, groundwaterAt, groundwaterState, groundwaterInfo, gwCategory, migrationAt, migrationState, migrationInfo, type Pc } from "../core/layers";
import { N } from "../core/world";

const panel = () => $("panel");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");
const n0 = (v: number | undefined) => (v === undefined || !isFinite(v) ? "—" : v.toLocaleString("en-IN", { maximumFractionDigits: 0 }));
const n1 = (v: number | undefined) => (v === undefined || !isFinite(v) || v === 0 ? "—" : v.toLocaleString("en-IN", { maximumFractionDigits: 1 }));
const dist = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const stateOfLL = stateIdAtLL;
let stateTab = "economy";
/** city yield tile whose breakdown is open (cleared when the selection changes) */
let openYield: { city: string; k: YKey } | null = null;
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
    if (t.closest(".pshare")) { document.getElementById("btnShare")?.click(); return; } // the address already names this place (#97)
    const yb = t.closest<HTMLElement>("[data-yield]"); if (yb && app.selection?.kind === "city") {
      const k = yb.dataset.yield as YKey, id = app.selection.id;
      openYield = openYield && openYield.city === id && openYield.k === k ? null : { city: id, k }; render();
      if (openYield) panel().querySelector(".ydet")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      return;
    }
    const ds = t.closest<HTMLElement>("[data-dsort]"); if (ds) { dSort = ds.dataset.dsort as typeof dSort; render(); return; }
    const ll = t.closest<HTMLElement>("[data-lens]"); if (ll) { setLens(ll.dataset.lens!); return; }
    const lk = t.closest<HTMLElement>("[data-sel]"); if (lk) { if (lk.dataset.statetab) stateTab = lk.dataset.statetab; const [k, ...rest] = lk.dataset.sel!.split(":"); select({ kind: k, id: rest.join(":") } as Selection); return; }
    const tab = t.closest<HTMLElement>("[data-tab]"); if (tab) { stateTab = tab.dataset.tab!; render(); return; }
    const cmp = t.closest<HTMLElement>("[data-compare]"); if (cmp) { const [k, id] = cmp.dataset.compare!.split(":"); openCompare(k as "state" | "city", id); return; }
    const yr = t.closest<HTMLElement>("[data-year]"); if (yr) { app.yearTouched = true; app.year = parseInt(yr.dataset.year!, 10); if (app.mode !== "history") { app.mode = "history"; emit("mode"); } emit("year"); }
  });
  activateOnKey(panel());
}

let keepZoomForHex = false;
export function select(sel: Selection, fly = true) {
  if (!sel || sel.kind !== "city" || openYield?.city !== sel.id) openYield = null;
  app.selection = sel; emit("select");
  if (!sel) {
    // closing from the keyboard: hand focus to search, the keyboard way back into places, not to the top of the page
    // (after the current key handler, since Escape blurs whatever has focus). The phone layout hides the search field
    // until its button opens it, so focus that button there.
    const kb = !!panel().querySelector(":focus-visible");
    panel().hidden = true;
    if (kb) queueMicrotask(() => { const s = $("search"); (s.getClientRects().length ? s : $("btnSearch")).focus(); });
    return;
  }
  if (fly && app.view3d) { const f = selFocus(sel); if (f) follow3D(f); }
  else if (fly) {
    const p = selPos(sel);
    if (p) {
      const ins = panelInsets(); const { offX, offY } = ins;
      let ss = sel.kind === "empire" ? Math.min(app.s, 0.35) : Math.max(app.s, 1.6);
      let tx = p[0], ty = p[1];
      const dg = sel.kind === "district" ? districtGeoById.get(sel.id) : undefined;
      if (dg) {
        const bw = dg.x1 - dg.x0 + 50, bh = dg.y1 - dg.y0 + 50;
        const { aw, ah } = ins;
        ss = Math.max(0.5, Math.min(6, aw / bw, ah / bh)); tx = (dg.x0 + dg.x1) / 2; ty = (dg.y0 + dg.y1) / 2;
        if (keepZoomForHex) { ss = Math.max(app.s, Math.min(ss, app.s * 1.6)); tx = app.cx - offX / ss; ty = app.cy - offY / ss; }
      } else if (sel.kind === "military" || (sel.kind === "hazard" && hazards.events.some((e) => e.id === sel.id))) ss = Math.max(app.s, 1.2);
      else if (sel.kind === "hazard") ss = Math.min(Math.max(app.s, 0.3), 0.7);
      if (sel.kind === "state") {
        // fit the whole state into the part of the screen not covered by the panel / bottom sheet
        const g = stateGeo.find((x) => x.id === sel.id);
        if (g) {
          const bw = g.x1 - g.x0 + 60, bh = g.y1 - g.y0 + 60;
          const { aw, ah } = ins;
          ss = Math.max(0.12, Math.min(2.2, aw / bw, ah / bh)); tx = (g.x0 + g.x1) / 2; ty = (g.y0 + g.y1) / 2;
        } else ss = Math.max(0.3, app.s);
      }
      flyTo(tx + offX / ss, ty + offY / ss, ss);
    }
  }
  render();
}
/** where a selection is and what to call it, for the 3D view */
export function selFocus(sel: Selection): Focus3D | null {
  if (!sel) return null;
  const p = selPos(sel); if (!p) return null;
  const by = <T extends { name: string }>(l: T[], k: keyof T) => l.find((o) => o[k] === sel.id)?.name;
  const name = sel.kind === "wonder" ? by(wonders, "id") : sel.kind === "infra" ? by(infra, "id") : sel.kind === "site" ? by(history.sites, "id")
    : sel.kind === "park" ? by(nature.parks, "id") : sel.kind === "military" ? by(military, "id") : sel.kind === "resource" ? (resources.find((r) => r.id === sel.id)?.label ?? undefined)
    : sel.kind === "peak" ? sel.id : sel.kind === "city" ? cityById.get(sel.id)?.name
    : sel.kind === "hazard" ? ((e) => (e ? `${e.name} ${e.year}` : undefined))(hazards.events.find((e) => e.id === sel.id)) : undefined;
  return { x: p[0], y: p[1], kind: sel.kind, name };
}
/** "12.34°N, 56.78°E" from an item's own lat/lon */
const llText = (o: { lat: number; lon: number }) => `${o.lat.toFixed(2)}°N, ${o.lon.toFixed(2)}°E`;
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
    case "district": { const g = districtGeoById.get(sel.id); if (g) return [g.cx, g.cy]; return P(districtById.get(sel.id)); }
    case "military": return P(military.find((w) => w.id === sel.id));
    case "hazard": {
      const e = hazards.events.find((w) => w.id === sel.id); if (e) return P(e);
      const z = hazards.zones.find((w) => w.id === sel.id); if (!z) return null;
      const pts = hazardZonePts(z); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      return [(x0 + x1) / 2, (y0 + y1) / 2];
    }
  }
  return null;
}

function header(title: string, epi?: string, meta?: string, icon?: string) {
  return `<div class="ph"><h2>${icon ? `<img src="${icon}" width="26" height="26" alt="">` : ""}${esc(title)}</h2>${epi ? `<div class="epi">${esc(epi)}</div>` : ""}${meta ? `<div class="meta">${meta}</div>` : ""}<button class="pshare" data-track="panel-share" title="Share this place: link, WhatsApp, picture" aria-label="Share ${esc(title)}">⤴&#xFE0E;</button><button class="close" title="Close (Esc)" aria-label="Close">✕</button></div>`;
}
const kv = (rows: [string, string][]) => `<dl class="kv">${rows.filter((r) => r[1] && r[1] !== "—").map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
const bars = (rows: { label: string; v: number; color?: string }[], unit = "%", max?: number) => {
  const m = max ?? Math.max(1, ...rows.map((r) => r.v));
  return rows.map((r) => `<div class="bar"><span>${esc(r.label)}</span><div class="tr"><div class="fi" style="width:${Math.max(1, (r.v / m) * 100)}%;${r.color ? `background:${r.color}` : ""}"></div></div><span class="v">${n1(r.v)}${unit}</span></div>`).join("");
};
const chips = (arr?: string[]) => (arr && arr.length ? `<div class="chips">${arr.map((a) => `<span class="chip">${esc(a)}</span>`).join("")}</div>` : `<div class="muted">No entries yet.</div>`);
function nearby(p: [number, number], km: number, exclude?: string) {
  const items: { d: number; html: string }[] = [];
  for (const w of wonders) { const d = dist(p, projectLonLat(w.lon, w.lat)); if (d < km && w.id !== exclude) items.push({ d, html: `<li><button type="button" class="link" data-sel="wonder:${esc(w.id)}"><img src="${badgeURL(w.kind, "#6a2a5a", 22, "diamond")}" alt="">${esc(w.name)}<span class="r">${Math.round(d)} km</span></button></li>` }); }
  for (const r of resources) { const d = dist(p, projectLonLat(r.lon, r.lat)); if (d < km) items.push({ d: d + 0.1, html: `<li><button type="button" class="link" data-sel="resource:${esc(r.id)}"><img src="${badgeURL(r.kind, RESOURCE_COLOR[r.kind] ?? "#777")}" alt="">${esc(r.label || cap(r.kind))}<span class="r">${Math.round(d)} km</span></button></li>` }); }
  for (const pk of nature.parks) { const d = dist(p, projectLonLat(pk.lon, pk.lat)); if (d < km && pk.id !== exclude) items.push({ d: d + 0.2, html: `<li><button type="button" class="link" data-sel="park:${esc(pk.id)}"><img src="${badgeURL(pk.kind, PARK_COLOR[pk.kind] ?? "#2f7a3a")}" alt="">${esc(pk.name)}<span class="r">${Math.round(d)} km</span></button></li>` }); }
  items.sort((a, b) => a.d - b.d);
  return items.slice(0, 10).map((i) => i.html).join("");
}
const YIELD = [["food", "#6aa84f", "F", "Food"], ["production", "#b5653a", "P", "Prod"], ["gold", "#d4a017", "G", "Gold"], ["science", "#3d7fc4", "S", "Sci"], ["culture", "#9b59b6", "C", "Cult"], ["faith", "#e8e0c8", "✦", "Faith"]] as const;

function render() {
  const sel = app.selection; const el = panel(); if (!sel) { el.hidden = true; return; }
  // city, state and district panels show detail fields (census, NFHS-5, city ranks...): one picked in the moment
  // before they arrive opens once they have (#74). Other places read none and open at once.
  if ((sel.kind === "city" || sel.kind === "state" || sel.kind === "district") && !detailsLoaded()) { void loadDetails().then(render); return; }
  let html = "";
  if (sel.kind === "city") html = cityPanel(sel.id);
  else if (sel.kind === "state") html = statePanel(sel.id);
  else if (sel.kind === "district") html = districtPanel(sel.id);
  else html = miscPanel(sel);
  if (!html) { el.hidden = true; app.selection = null; return; } // unknown id (e.g. stale link): drop it
  // a re-render replaces the focused control: keep keyboard focus on the same control, or on the new panel's close button
  const a = document.activeElement as HTMLElement | null, had = !!a && el.contains(a);
  const same = had ? ["data-tab", "data-dsort", "data-yield"].find((k) => a!.hasAttribute(k)) : undefined;
  const key = same ? `[${same}="${CSS.escape(a!.getAttribute(same)!)}"]` : "";
  el.innerHTML = html; el.hidden = false;
  makeOperable(el, "[data-sel], [data-lens]");
  if (had) (el.querySelector<HTMLElement>(key || ".close") ?? el.querySelector<HTMLElement>(".close"))?.focus();
}

const YIELD_WHAT: Record<YKey, string> = {
  food: "Farm, livestock, forestry and fishing workers.",
  production: "Mining, manufacturing, utilities and construction workers.",
  gold: "An estimate of the size of the economy.",
  science: "IT, communication, finance and professional workers.",
  culture: "Arts, entertainment and other service workers.",
  faith: "Places of worship on the map.",
};
/** state indicators that put more real numbers next to each yield */
const YIELD_IND: Record<YKey, string[]> = {
  food: ["net_sown_area_pct", "net_irrigated_pct"],
  production: ["installed_capacity_mw", "coal_production_mt", "merch_exports_usd_bn"],
  gold: ["gsdp_usd_bn", "nsdp_per_capita", "startups_dpiit"],
  science: ["literacy_2011", "ger_higher_ed", "iit_count"],
  culture: ["unesco_whs_count", "domestic_tourist_visits_mn"],
  faith: ["domestic_tourist_visits_mn"],
};
const RANK_LABEL: Record<string, string> = {
  population: "Population (2011 UA)", workers: "Workers in its district(s)", food: "Farm workers (Food)", production: "Production workers",
  science: "Science workers", culture: "Culture workers", gold: "Economy estimate (Gold)", faith: "Places of worship (Faith)",
};
const yv = (v: number | undefined) => (v ? String(v) : "–");
const fmtCount = (k: YKey, v: number | null | undefined) => (v == null ? "no data" : k === "gold" ? `₹${n0(v)} cr` : n0(v));
const areaNames = (c: (typeof cities)[number]) => (c.area?.districts ?? []).map((d) => d.name).join(" + ");
function yieldDetail(c: (typeof cities)[number], k: YKey): string {
  const b = yieldBreakdown(c, k, cities), meta = YIELD.find((y) => y[0] === k)!;
  const rk = c.ranks?.[k];
  const top = [...cities].filter((x) => x.counts?.[k] != null).sort((a, z) => (z.counts?.[k] ?? 0) - (a.counts?.[k] ?? 0)).slice(0, 5);
  const st = stateById.get(c.state);
  let h = `<div class="ydet" role="region" aria-label="${cap(k)} breakdown">`;
  h += `<div class="ydh"><span class="yi" style="background:${meta[1]};${k === "faith" ? "color:#6a4a22" : ""}">${meta[2]}</span><b>${cap(k)} ${yv(b.value)}${b.value ? `<small class="yof"> / 30</small>` : ""}</b><span class="ydr">${rk ? `#${rk[0]} of ${rk[1]} cities by count` : "no count"}</span></div>`;
  h += `<p class="ydw"><b>${esc(YIELD_WHAT[k])}</b> ${esc(YIELD_RULE[k])}</p>`;
  h += `<table class="ydt"><tbody>`;
  if (k === "gold") {
    if (c.gsdpEst) h += b.parts.map((p) => `<tr><td>${esc(p.label)}</td><td>${n0(p.v)}</td></tr>`).join("");
    else h += `<tr class="round"><td>No GSDP for ${esc(st?.name ?? c.state)} in the RBI table (it covers 33 states and UTs)</td><td>–</td></tr>`;
  } else if (k === "faith") h += `<tr><td>Places of worship in ${esc(areaNames(c))} (Overture)</td><td>${n0(b.count ?? 0)}</td></tr>`;
  else h += b.parts.map((p) => `<tr><td>${esc(p.label)}</td><td>${n0(p.v)}</td></tr>`).join("");
  h += `</tbody><tfoot><tr><td>Count, ${esc(YIELD_UNIT[k])} (${YIELD_YEAR[k]})</td><td>${fmtCount(k, b.count)}</td></tr>`;
  if (b.count) h += `<tr class="scl"><td>Scale: 1 + 29 × (ln ${n0(b.count)} − ln ${n0(b.lo)}) ÷ (ln ${n0(b.hi)} − ln ${n0(b.lo)})</td><td>${b.computed}</td></tr>`;
  h += `</tfoot></table>`;
  h += `<p class="ynote">Area counted: ${esc(areaNames(c))} (Census 2011 district${(c.area?.districts.length ?? 0) > 1 ? "s" : ""}, whole district). Source: ${esc(k === "gold" ? SRC_GSDP + "; Census 2011 population" : k === "faith" ? SRC_WORSHIP : SRC_WORKERS)}. ${esc(SCALE_RULE)}</p>`;
  const rows: [string, string][] = [];
  for (const iid of YIELD_IND[k]) { const ind = indicatorById.get(iid); const v = ind?.values?.[c.state]; if (ind && typeof v === "number") rows.push([`${esc(ind.label)} (${esc(st?.name ?? c.state)}${ind.vintage ? ", " + esc(ind.vintage) : ""})`, fmt(v, ind.unit)]); }
  if (rows.length) h += `<h4>State context</h4>` + kv(rows);
  h += `<h4>Top cities for ${cap(k)}</h4><ol class="ytop">${top.map((x) => `<li><a data-sel="city:${esc(x.id)}">${esc(x.name)}</a><span>${fmtCount(k, x.counts?.[k])}</span></li>`).join("")}</ol>`;
  return h + `</div>`;
}

function cityPanel(id: string) {
  const c = cityById.get(id); if (!c) return "";
  const st = stateById.get(c.state);
  const star = c.capital === "national" ? "★ National capital · " : c.capital === "state" ? "☆ State capital · " : "";
  let h = header(c.name, c.title, `${star}<a data-sel="state:${esc(c.state)}" style="color:#e8c36a;cursor:pointer">${esc(st?.name ?? c.state)}</a> · Tier ${c.tier}`);
  const oy = openYield && openYield.city === id ? openYield.k : null;
  h += `<div class="pb"><div class="yields">${YIELD.map(([k, col, sym, short]) => `<button type="button" class="yield${oy === k ? " on" : ""}" data-yield="${k}" aria-expanded="${oy === k}" title="${cap(k)} score out of 30: tap for the count and rule" aria-label="${cap(k)}: ${c.yields[k] ? `${c.yields[k]} out of 30` : "no count"}. Show the count and rule"><div class="yi" style="background:${col};${k === "faith" ? "color:#6a4a22" : ""}">${sym}</div><b>${yv(c.yields[k])}</b><span>${short}</span></button>`).join("")}</div>`;
  h += oy ? yieldDetail(c, oy) : `<div class="yhint">Scores out of 30. Tap one to see the count and the rule behind it.</div>`;
  h += `<h3>Vital statistics</h3>` + kv([
    ["Population (2011 urban agglomeration)", n0(c.population)],
    ["Population of its district(s), 2011", c.area ? n0(c.area.pop2011) : "—"],
    ["Workers in its district(s), 2011", c.workers ? n0(c.workers.total) : "—"],
    ["Economy of its district(s), est. 2023-24", c.gsdpEst ? `₹${n0(c.gsdpEst.value)} crore` : "—"],
    ["Coordinates", `${c.lat.toFixed(2)}°N, ${c.lon.toFixed(2)}°E`],
  ]);
  if (c.area) {
    h += `<h3>Area counted</h3><ul class="list">${c.area.districts.map((d) => `<li data-dist2011="${esc(d.code)}">${esc(d.name)}<span class="r">${esc(stateById.get(d.state)?.name ?? d.state)} · 2011 district</span></li>`).join("")}</ul>`;
    let note = c.area.rule === "metro" ? esc(c.area.why ?? "") : `Counts are for ${esc(c.name)}'s home Census 2011 district.`;
    if (c.area.sharedWith.length) note += ` Shares this district, and so its counts, with ${c.area.sharedWith.map((s) => `<a data-sel="city:${esc(s)}">${esc(cityById.get(s)?.name ?? s)}</a>`).join(", ")}.`;
    h += `<p class="muted small">${note}</p><details class="rule"><summary>The rule</summary><p>${esc(AREA_RULE)}</p></details>`;
  }
  h += `<h3>Districts</h3>`;
  if (c.districts.length) h += `<ul class="list">${c.districts.map((d) => `<li><img src="${badgeURL(d.type, DISTRICT_COLOR[d.type] ?? "#777", 22, "hex")}" alt="">${esc(d.name)}<span class="r">${d.lq != null ? `${d.lq.toFixed(2)}× India · ${d.share?.toFixed(1)}% of workers vs ${d.natShare?.toFixed(1)}%` : cap(d.type)}</span></li>`).join("")}</ul>`;
  else h += `<p class="muted small">No industry reaches 1.25× its national share of workers here, so the city has no district.</p>`;
  h += `<details class="rule"><summary>The rule</summary><p>${esc(DISTRICT_RULE)}</p></details>`;
  if (c.ranks) {
    h += `<h3>Ranks among ${cities.length} cities</h3>` + kv(Object.entries(c.ranks).map(([m, r]) => [RANK_LABEL[m] ?? m, r ? `#${r[0]} <span class="muted">of ${r[1]}</span>` : "no data"]));
  }
  if (c.peers?.length) {
    h += `<h3>Most similar cities</h3><ul class="list">${c.peers.map((p) => { const x = cityById.get(p.id); return x ? `<li><button type="button" class="link" data-sel="city:${esc(x.id)}">${esc(x.name)}<span class="r">${esc(x.title ?? "")} · distance ${p.d.toFixed(2)}</span></button></li>` : ""; }).join("")}</ul>`;
    h += `<details class="rule"><summary>The rule</summary><p>${esc(PEER_RULE)}</p></details>`;
  }
  const g = cityGeoById.get(id);
  if (c.facts?.length) h += `<h3>Facts</h3><ul class="facts">${c.facts.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`;
  const nb = g ? nearby([g.x, g.y], 160) : ""; if (nb) h += `<h3>Nearby</h3><ul class="list">${nb}</ul>`;
  h += `<button class="pbtn" data-compare="city:${esc(id)}">Compare with…</button>`;
  return h + `</div>`;
}

function statePanel(id: string) {
  const s = stateById.get(id); const sg = stateGeo.find((g) => g.id === id);
  if (!s && !sg) return ""; // unknown code (hand-edited link): no panel, like other unknown ids (#68)
  const name = s?.name ?? sg?.name ?? id;
  const cu = cultureByState.get(id);
  let h = header(name, s?.motto, s ? `${s.type === "ut" ? "Union territory" : "State"} · Capital: ${esc(s.capital)}` : "");
  h += `<div class="pb"><div class="tabs">${["economy", "people", "districts", "culture"].map((t) => `<button class="tab ${stateTab === t ? "on" : ""}" data-tab="${t}">${cap(t)}</button>`).join("")}</div>`;
  if (!s && stateTab !== "culture" && stateTab !== "districts") h += `<p class="muted">No curated statistics for this region yet.</p>`;
  const top = cities.filter((c) => c.state === id).sort((a, b) => b.population - a.population);
  if (stateTab === "economy" && s) {
    const pop = s.populationProj2025 || s.population;
    h += kv([
      ["Population (2011)", n0(s.population)], ["Population (2025 proj.)", s.populationProj2025 ? n0(s.populationProj2025) : "—"],
      ["Area", `${n0(s.areaKm2)} km²`], ["Density", s.areaKm2 ? `${n0(pop / s.areaKm2)} /km²` : "—"],
      ["GSDP (gold)", s.gsdpUsdBn ? `$${n1(s.gsdpUsdBn)} bn <span class="muted">(${esc(s.gsdpYear)})</span>` : "—"],
      ["Per capita", s.perCapitaUsd ? `$${n0(s.perCapitaUsd)}` : "—"], ["Urban", s.urbanPct ? `${n1(s.urbanPct)}%` : "—"],
      ["Normal rainfall", s.rainfallMm ? `${n0(s.rainfallMm)} mm` : "—"],
    ]);
    if (top.length) h += `<h3>Top cities</h3><ul class="list">${top.slice(0, 10).map((c) => `<li><button type="button" class="link" data-sel="city:${esc(c.id)}">${c.capital ? "★ " : ""}${esc(c.name)}<span class="r">${fmtBig(c.population)}</span></button></li>`).join("")}</ul>`;
    const res = resources.filter((r) => stateOfLL(r.lon, r.lat) === id);
    if (res.length) h += `<h3>Resources</h3><div class="chips">${[...new Set(res.map((r) => r.kind))].map((k) => `<span class="chip"><img src="${badgeURL(k, RESOURCE_COLOR[k] ?? "#777", 14)}" style="width:14px;height:14px;vertical-align:-2px" alt=""> ${cap(k)}</span>`).join("")}</div>`;
    const inf = infra.filter((r) => stateOfLL(r.lon, r.lat) === id);
    h += stateLayers(id);
    if (inf.length) h += `<h3>Infrastructure</h3><ul class="list">${inf.slice(0, 12).map((f) => `<li><button type="button" class="link" data-sel="infra:${esc(f.id)}"><img src="${badgeURL(f.kind, INFRA_COLOR[f.kind] ?? "#556", 22, "diamond")}" alt="">${esc(f.name)}<span class="r">${cap(f.kind)}</span></button></li>`).join("")}</ul>`;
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
  if (stateTab === "districts") h += stateDistricts(id);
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
      `<div class="pb"><p class="blurb">${esc(w.blurb)}</p>${kv([["Coordinates", llText(w)]])}<h3>Nearby</h3><ul class="list">${nearby(projectLonLat(w.lon, w.lat), 150, w.id) || "<li class='muted'>Nothing catalogued nearby.</li>"}</ul></div>`;
  }
  if (sel.kind === "site") {
    const s = history.sites.find((x) => x.id === sel.id); if (!s) return "";
    const era = history.eras.find((e) => e.id === s.era);
    return header(s.name, `${cap(s.kind)} · ${s.period}`, `${esc(era?.name ?? s.era)} · ${stateNameLL(s.lon, s.lat)}`, badgeURL(s.kind, SITE_COLOR[s.kind] ?? "#7a5a3a", 26)) +
      `<div class="pb"><p class="blurb">${esc(s.blurb)}</p>${kv([["Coordinates", llText(s)]])}${era ? `<button class="pbtn" data-year="${Math.round((era.start + era.end) / 2)}">Jump timeline to the ${esc(era.name)}</button>` : ""}</div>`;
  }
  if (sel.kind === "park") {
    const p = nature.parks.find((x) => x.id === sel.id); if (!p) return "";
    return header(p.name, cap(p.kind), stateNameLL(p.lon, p.lat), badgeURL(p.kind, PARK_COLOR[p.kind] ?? "#2f7a3a", 26)) +
      `<div class="pb">${p.blurb ? `<p class="blurb">${esc(p.blurb)}</p>` : ""}${kv([["Area", p.areaKm2 ? `${n0(p.areaKm2)} km²` : "—"], ["Coordinates", llText(p)]])}${p.flagship?.length ? `<h3>Flagship species</h3>${chips(p.flagship)}` : ""}<h3>Nearby</h3><ul class="list">${nearby(projectLonLat(p.lon, p.lat), 150, p.id) || "<li class='muted'>—</li>"}</ul></div>`;
  }
  if (sel.kind === "peak") {
    const p = nature.peaks.find((x) => x.name === sel.id); const ps = nature.passes.find((x) => x.name === sel.id); const o = p ?? ps; if (!o) return "";
    return header(o.name, p ? "Mountain peak" : "Mountain pass", stateNameLL(o.lon, o.lat), badgeURL(p ? "peak" : "pass", "#6e6153", 26)) +
      `<div class="pb">${kv([["Elevation", `${n0(o.elevationM)} m`], ["Coordinates", `${o.lat.toFixed(2)}°N, ${o.lon.toFixed(2)}°E`]])}</div>`;
  }
  if (sel.kind === "infra") {
    const f = infra.find((x) => x.id === sel.id); if (!f) return "";
    const nc = nearestCity(f.lon, f.lat);
    // passengers / cargo from the commerce layer (matched to this point within ~6 km), with its rank
    let tr: [string, string] | null = null;
    { let best: (typeof commerce.traffic)[number] | null = null, bd = 0.06;
      for (const t of commerce.traffic) { if (t.kind !== f.kind) continue; const d = Math.hypot(t.lat - f.lat, (t.lon - f.lon) * 0.92); if (d < bd) { bd = d; best = t; } }
      if (best) { const same = commerce.traffic.filter((t) => t.kind === best!.kind), rk = 1 + same.filter((t) => t.value > best!.value).length;
        tr = [f.kind === "airport" ? "Passengers" : "Cargo", `${best.value.toLocaleString("en-IN")} ${esc(best.unit)} · #${rk} of ${same.length} on the map <span class="muted">(${esc(best.vintage)})</span>`]; } }
    return header(f.name, INFRA_LABEL[f.kind] ?? cap(f.kind), stateNameLL(f.lon, f.lat), badgeURL(f.kind, INFRA_COLOR[f.kind] ?? "#556", 26, "diamond")) +
      `<div class="pb"><p class="blurb">${esc(INFRA_INFO[f.kind] ?? "")}</p>${kv([["Type", esc(INFRA_LABEL[f.kind] ?? cap(f.kind))], ...(tr ? [tr] : []), ["Capacity", f.capacity ? esc(f.capacity) : "—"], ["State", stateNameLL(f.lon, f.lat) || "—"], ["Nearest city", nc ? `<a data-sel="city:${esc(nc.c.id)}" style="cursor:pointer;color:#6a3a10">${esc(nc.c.name)}</a> (${Math.round(nc.d)} km)` : "—"], ["Coordinates", `${f.lat.toFixed(2)}°N, ${f.lon.toFixed(2)}°E`]])}
      <h3>Other ${esc(INFRA_LABEL[f.kind] ?? f.kind)}s</h3><ul class="list">${infra.filter((x) => x.kind === f.kind && x.id !== f.id).slice(0, 12).map((x) => `<li><button type="button" class="link" data-sel="infra:${esc(x.id)}">${esc(x.name)}<span class="r">${stateNameLL(x.lon, x.lat)}</span></button></li>`).join("") || "<li class='muted'>—</li>"}</ul></div>`;
  }
  if (sel.kind === "resource") {
    const r = resources.find((x) => x.id === sel.id); if (!r) return "";
    const info = RESOURCE_INFO[r.kind]; const nc = nearestCity(r.lon, r.lat);
    const same = resources.filter((x) => x.kind === r.kind);
    const byState = new Map<string, number>(); for (const x of same) { const st = stateNameLL(x.lon, x.lat) || "—"; byState.set(st, (byState.get(st) ?? 0) + 1); }
    return header(r.label ? `${info?.name ?? cap(r.kind)} · ${r.label}` : info?.name ?? cap(r.kind), `${info?.cat ?? "Bonus"} resource`, stateNameLL(r.lon, r.lat), badgeURL(r.kind, RESOURCE_COLOR[r.kind] ?? "#777", 26)) +
      `<div class="pb">${info ? `<p class="blurb">${esc(info.desc)}</p>` : ""}${kv([["Resource", esc(info?.name ?? cap(r.kind))], ["Producing region", r.label ? esc(r.label) : "—"], ["State", stateNameLL(r.lon, r.lat) || "—"], ["Nearest city", nc ? `<a data-sel="city:${esc(nc.c.id)}" style="cursor:pointer;color:#6a3a10">${esc(nc.c.name)}</a> (${Math.round(nc.d)} km)` : "—"], ["Coordinates", `${r.lat.toFixed(2)}°N, ${r.lon.toFixed(2)}°E`]])}
      <h3>Where else (${same.length} deposits on map)</h3><div class="chips">${[...byState].sort((a, b) => b[1] - a[1]).map(([st, n]) => `<span class="chip">${st} ×${n}</span>`).join("")}</div>
      <ul class="list" style="margin-top:6px">${same.filter((x) => x.id !== r.id).slice(0, 12).map((x) => `<li><button type="button" class="link" data-sel="resource:${esc(x.id)}">${esc(x.label || cap(x.kind))}<span class="r">${stateNameLL(x.lon, x.lat)}</span></button></li>`).join("") || "<li class='muted'>—</li>"}</ul></div>`;
  }
  if (sel.kind === "empire") {
    const e = history.empires.find((x) => x.id === sel.id); if (!e) return "";
    return header(e.name, `${fmtYear(e.start)} – ${fmtYear(e.end)}`, `Capital: ${esc(e.capital)}`, badgeURL("capital", e.color || "#7a2f3a", 26)) +
      `<div class="pb"><p class="blurb">${esc(e.blurb)}</p>${e.rulers?.length ? `<h3>Notable rulers</h3>${chips(e.rulers)}` : ""}<button class="pbtn" data-year="${Math.round((e.start + e.end) / 2)}">Show on timeline</button></div>`;
  }
  if (sel.kind === "military") {
    const m = military.find((x) => x.id === sel.id); if (!m) return "";
    const nc = nearestCity(m.lon, m.lat);
    return header(m.name, `${cap(m.branch)} · ${cap(m.kind)}`, stateNameLL(m.lon, m.lat), badgeURL("military", MIL_COLOR[m.branch] ?? "#4b5320", 26, "diamond")) +
      `<div class="pb">${m.blurb ? `<p class="blurb">${esc(m.blurb)}</p>` : ""}${kv([["Branch", esc(cap(m.branch))], ["Type", esc(cap(m.kind))], ["State", stateNameLL(m.lon, m.lat) || "—"], ["Nearest city", nc ? `<a data-sel="city:${esc(nc.c.id)}" class="ilink">${esc(nc.c.name)}</a> (${Math.round(nc.d)} km)` : "—"]])}
      <h3>Others of this branch</h3><ul class="list">${military.filter((x) => x.branch === m.branch && x.id !== m.id).slice(0, 12).map((x) => `<li><button type="button" class="link" data-sel="military:${esc(x.id)}">${esc(x.name)}<span class="r">${stateNameLL(x.lon, x.lat)}</span></button></li>`).join("")}</ul>${srcCap(srcOf("military.json"))}</div>`;
  }
  if (sel.kind === "hazard") {
    const ev = hazards.events.find((x) => x.id === sel.id);
    if (!ev) {
      const z = hazards.zones.find((x) => x.id === sel.id); if (!z) return "";
      const others = hazards.zones.filter((x) => x.kind === z.kind && x.id !== z.id).sort((a, b) => b.severity - a.severity);
      const evs = hazards.events.filter((x) => x.kind === z.kind || (z.kind === "flood" && x.kind === "tsunami")).sort((a, b) => b.year - a.year).slice(0, 8);
      return header(z.label, `${cap(z.kind)} hazard zone`, `Severity ${z.severity} of 5`, badgeURL("hazard", HAZARD_COLOR[z.kind] ?? "#7a1f1a", 26)) +
        `<div class="pb">${kv([["Hazard", esc(cap(z.kind))], ["Severity", `${"●".repeat(z.severity)}${"○".repeat(5 - z.severity)} (${z.severity}/5)`]])}
        <p class="muted small">Zones are simplified outlines of official hazard maps, drawn for orientation only.</p>
        <p><a class="ilink" data-lens="hz:${esc(z.kind)}">Show the ${esc(z.kind)} hazard lens</a></p>
        ${others.length ? `<h3>Other ${esc(z.kind)} zones</h3><ul class="list">${others.map((x) => `<li><button type="button" class="link" data-sel="hazard:${esc(x.id)}">${esc(x.label)}<span class="r">${x.severity}/5</span></button></li>`).join("")}</ul>` : ""}
        ${evs.length ? `<h3>Past ${esc(z.kind)} disasters</h3><ul class="list">${evs.map((x) => `<li><button type="button" class="link" data-sel="hazard:${esc(x.id)}">${esc(x.name)}<span class="r">${x.year}</span></button></li>`).join("")}</ul>` : ""}
        ${srcCap(srcOf("hazards.json: zones", "hazard"), true)}</div>`;
    }
    return header(ev.name, `${cap(ev.kind)} · ${ev.year}`, stateNameLL(ev.lon, ev.lat), badgeURL("hazard", HAZARD_COLOR[ev.kind] ?? "#7a1f1a", 26)) +
      `<div class="pb"><p class="blurb">${esc(ev.blurb)}</p>${kv([["Year", String(ev.year)], ["Deaths (approx.)", ev.deaths ? n0(ev.deaths) : "—"], ["Where", stateNameLL(ev.lon, ev.lat) || "—"]])}
      <h3>Other ${esc(ev.kind)} disasters</h3><ul class="list">${hazards.events.filter((x) => x.kind === ev.kind && x.id !== ev.id).sort((a, b) => b.year - a.year).slice(0, 10).map((x) => `<li><button type="button" class="link" data-sel="hazard:${esc(x.id)}">${esc(x.name)}<span class="r">${x.year}</span></button></li>`).join("")}</ul>${srcCap(srcOf("hazards.json: events"), true)}</div>`;
  }
  return "";
}

// ---- data layers (Lok Sabha 2024, monsoon, PM2.5, crops, mother tongue, digital) ----
const pShort = (k: number | null) => (k === null ? "—" : parties[k]?.short ?? "?");
const pColor = (k: number) => parties[k]?.color ?? "#a89f91";
const tonnes = (t: number) => (t >= 1e6 ? `${(t / 1e6).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Mt` : `${Math.round(t / 1e3).toLocaleString("en-IN")} kt`);
const pcLine = (p: Pc) => `<span class="dot" style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${pColor(p.party)};margin-right:4px"></span><b>${esc(p.name)}</b>: ${esc(p.winner)} (${esc(pShort(p.party))})${p.unopposed ? " · elected unopposed" : ` · ${n1(p.share ?? undefined)}% of votes · margin ${n0(p.margin ?? undefined)} (${n1(p.marginPct ?? undefined)} pts) over ${esc(pShort(p.runner))}`}${p.approx ? ' <span class="muted">(pre-delimitation outline)</span>' : ""}`;
function districtLayers(id: string, k: number): string {
  let h = "";
  const rows: [string, string][] = [];
  const mo = monsoonAt(id);
  if (mo && monsoonInfo) { const [a, nm, dep] = mo.v; rows.push([`Monsoon ${monsoonInfo.season} rain`, `${dep > 0 ? "+" : ""}${dep}% vs normal <span class="muted">(${n0(a)} of ${n0(nm)} mm${mo.from ? `, ${esc(districtById.get(mo.from)?.name ?? "parent")} figure` : ""})</span>`]); }
  const pm = pm25At(id);
  if (pm !== undefined && pm25Info) rows.push([`PM2.5 (${pm25Info.year} mean)`, `${n1(pm)} µg/m³`]);
  const cr = cropsAt(id);
  if (cr && cropsInfo) rows.push([`Foodgrains ${cropsInfo.year}`, `${tonnes(cr.foodgrain)} <span class="muted">(rice ${tonnes(cr.rice)}, wheat ${tonnes(cr.wheat)})</span>`]);
  const mt = motherTongueAt(id);
  if (mt) rows.push(["Largest mother tongue (2011)", `${esc(mt.top)} ${n1(mt.share)}%${mt.second ? ` · ${esc(mt.second)} ${n1(mt.share2)}%` : ""}${mt.from ? ` <span class="muted">(${esc(districtById.get(mt.from)?.name ?? "parent")}, 2011)</span>` : ""}`]);
  const gw = groundwaterAt(id);
  if (gw && groundwaterInfo) rows.push([`Groundwater use (${groundwaterInfo.year})`, `${n1(gw.v)}% extracted · ${gwCategory(gw.v)}${gw.from ? ` <span class="muted">(${esc(districtById.get(gw.from)?.name ?? "parent")} figure)</span>` : ""}`]);
  const mg = migrationAt(id);
  if (mg && migrationInfo) rows.push([`Migrants (${migrationInfo.year})`, `${n1(mg.v[0])}% of residents · ${n1(mg.v[1])}% from other states${mg.from ? ` <span class="muted">(${esc(districtById.get(mg.from)?.name ?? "parent")}, ${migrationInfo.year})</span>` : ""}`]);
  if (rows.length) h += `<h3>Data layers</h3>` + kv(rows) + srcCap([mo && "Monsoon rainfall departure", pm !== undefined && "Air quality: PM2.5", cr && "Crop production by district", mt && "Mother tongue by district", gw && "Groundwater: stage of extraction", mg && "Migration (layers.json"].filter(Boolean).map((x) => srcOf(x as string)).filter(Boolean).join(" | "));
  if (k > 0 && parties.length) {
    const cells: number[] = []; for (let i = 0; i < N; i++) if (districtIdx[i] === k) cells.push(i);
    const list = pcsInCells(cells);
    const here = lastHex >= 0 && districtIdx[lastHex] === k ? pcAtCell(lastHex) : undefined;
    if (list.length) {
      h += `<h3>Lok Sabha 2024</h3><div class="pcl">${(here ? [{ pc: here, n: 0 }, ...list.filter((x) => x.pc !== here)] : list).slice(0, 6).map(({ pc }) => `<div style="margin:5px 0;line-height:1.35">${pcLine(pc)}${pc === here ? ' <span class="muted">· this hex</span>' : ""}</div>`).join("")}</div>`;
      h += srcCap(srcOf("Lok Sabha 2024 results"));
    }
  }
  return h;
}
// every Lok Sabha and assembly election that covered this state, newest first (state as it was then where it differs)
const ehDot = (k: number) => `<span class="dot" style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${ehParties[k]?.color ?? "#a89f91"};margin-right:4px"></span>`;
function ehRows(rows: [number, number, number | null][], max = 3) {
  const won = rows.filter((r) => r[1] > 0);
  return won.slice(0, max).map((r, j) => `${j === 0 ? ehDot(r[0]) : ""}<span title="${esc(ehParties[r[0]]?.name ?? "")}">${esc(ehParties[r[0]]?.code ?? "?")} ${r[1]}</span>`).join(", ");
}
function electionHistory(id: string): string {
  const name = stateById.get(id)?.name ?? id;
  const ae = aeHistory(id).reverse(), ls = lsHistory(id).reverse();
  if (!ae.length && !ls.length) return "";
  const then = (u: string, also: string[] = []) => (u === name && !also.length ? "" : ` <span class="muted">(${esc([u, ...also].filter((x) => x !== name || also.length).join(", "))})</span>`);
  let h = `<details class="ehist"><summary><h3 style="display:inline">Election history since 1951</h3> <span class="muted">${ae.length} assembly · ${ls.length} Lok Sabha</span></summary>`;
  if (ae.length) h += `<h4>State assembly (most seats first)</h4><table class="ydt eht"><tbody>${ae.map(({ unit, e, also }) => `<tr><td>${e[0]}${then(unit, also)}${e[1] ? `<br><span class="muted">${e[1]} seats</span>` : ""}</td><td>${e[3].length ? ehRows(e[3]) : `<span class="muted">${esc(e[4] || "no results")}</span>`}</td></tr>`).join("")}</tbody></table>`;
  if (ls.length) h += `<h4>Lok Sabha seats won here</h4><table class="ydt eht"><tbody>${ls.map(({ e, unit, rows, seats, also }) => `<tr><td>${e.y}${then(unit, also)}<br><span class="muted">${seats} seat${seats === 1 ? "" : "s"}</span></td><td>${ehRows(rows)}</td></tr>`).join("")}</tbody></table>`;
  h += `<p class="muted" style="margin:6px 0 0">Most seats is not always who formed the government. Before a state was created, its area voted as part of the state named in brackets; where several are named, the results shown are for the first, the largest.</p>`;
  return h + srcCap(srcOf("Election history")) + `</details>`;
}
function stateLayers(id: string): string {
  let h = "";
  const seats = seatsBy(id);
  if (seats.length) {
    const tot = seats.reduce((a, x) => a + x.seats, 0);
    h += `<h3>Lok Sabha 2024 · ${tot} seat${tot > 1 ? "s" : ""}</h3>` + bars(seats.map((x) => ({ label: `${pShort(x.party)} · ${parties[x.party]?.name ?? ""}`, v: x.seats, color: pColor(x.party) })), "", Math.max(...seats.map((x) => x.seats)));
    h += srcCap(srcOf("Lok Sabha 2024 results"));
  }
  h += electionHistory(id);
  const rows: [string, string][] = [];
  const mo = monsoonState(id);
  if (mo && monsoonInfo) rows.push([`Monsoon ${monsoonInfo.season} rain`, `${mo[2] > 0 ? "+" : ""}${mo[2]}% vs normal <span class="muted">(${n0(mo[0])} of ${n0(mo[1])} mm)</span>`]);
  const pm = pm25State(id);
  if (pm !== undefined && pm25Info) rows.push([`PM2.5 (${pm25Info.year}, pop.-weighted)`, `${n1(pm)} µg/m³`]);
  const cr = cropsState(id);
  if (cr && cropsInfo) rows.push([`Foodgrains ${cropsInfo.year}`, `${tonnes(cr.foodgrain)} <span class="muted">(rice ${tonnes(cr.rice)}, wheat ${tonnes(cr.wheat)}; sum of ${cr.districts} districts)</span>`]);
  const dg = digitalState(id);
  if (dg) {
    if (dg.womenInternet !== undefined || dg.menInternet !== undefined) rows.push(["Ever used internet (NFHS-5)", `women ${n1(dg.womenInternet)}% · men ${n1(dg.menInternet)}%`]);
    if (dg.womenMobile !== undefined) rows.push(["Women with own mobile (NFHS-5)", `${n1(dg.womenMobile)}%`]);
    if (dg.womenBank !== undefined) rows.push(["Women with bank account (NFHS-5)", `${n1(dg.womenBank)}%`]);
  }
  const gw = groundwaterState(id);
  if (gw !== undefined && groundwaterInfo) rows.push([`Groundwater use (${groundwaterInfo.year})`, `${n1(gw)}% extracted · ${gwCategory(gw)}`]);
  const mg = migrationState(id);
  if (mg && migrationInfo) rows.push([`Migrants (${migrationInfo.year})`, `${n1(mg[0])}% of residents · ${n1(mg[1])}% from other states`]);
  if (rows.length) h += `<h3>Data layers</h3>` + kv(rows) + srcCap([mo && "Monsoon rainfall departure", pm !== undefined && "Air quality: PM2.5", cr && "Crop production by district", dg && "Digital inclusion by state", gw !== undefined && "Groundwater: stage of extraction", mg && "Migration (layers.json"].filter(Boolean).map((x) => srcOf(x as string)).filter(Boolean).join(" | "));
  return h;
}

function stateNameLL(lon: number, lat: number) { const id = stateOfLL(lon, lat); return esc(stateById.get(id)?.name ?? (id || "")); }

// ---- districts ----
let lastHex = -1;
const pctBar = (label: string, v: number, good?: boolean, src?: string, avg?: number) => {
  // With a national average, colour relative to it (better / about the same / worse); otherwise by absolute share.
  const rel = avg !== undefined && good !== undefined && avg > 0 ? (good ? v / avg : avg / Math.max(v, 0.01)) : null;
  const col = good === undefined ? "#8a6a3a" : rel !== null ? (rel > 1.1 ? "#3f8f6a" : rel < 0.9 ? "#b8492e" : "#c9a13a") : (good ? v / 100 : 1 - v / 100) > 0.66 ? "#3f8f6a" : (good ? v / 100 : 1 - v / 100) > 0.4 ? "#c9a13a" : "#b8492e";
  if (avg !== undefined) src = `${src ?? ""}${src ? " · " : ""}All-district average ${n1(avg)}%`;
  return `<div class="bar" title="${esc(src ?? "")}"><span>${esc(label)}</span><div class="tr"><div class="fi" style="width:${Math.max(1, Math.min(100, v))}%;background:${col}"></div></div><span class="v">${n1(v)}%</span></div>`;
};
const _nfAvg: Record<string, number> = {};
function nfhsAvg(k: string): number | undefined {
  if (k in _nfAvg) return _nfAvg[k];
  let s = 0, n = 0;
  for (const d of districts) { const v = (d.nfhs5 as Record<string, number> | undefined)?.[k]; if (typeof v === "number") { s += v; n++; } }
  return (_nfAvg[k] = n ? s / n : NaN), n ? _nfAvg[k] : undefined;
}
function districtCities(id: string) {
  const out: (typeof cities)[number][] = [];
  for (const c of cities) { const [x, y] = projectLonLat(c.lon, c.lat); const [cc, rr] = cellAt(x, y); if (inGrid(cc, rr) && districtIdOf(districtIdx[idx(cc, rr)]) === id) out.push(c); }
  return out;
}
function districtPanel(id: string) {
  const d = districtById.get(id); const g = districtGeoById.get(id); const wd = worldDistricts.find((w) => w.id === id);
  if (!d && !wd) return "";
  const name = d?.name ?? wd!.name, stId = d?.state ?? wd!.state, st = stateById.get(stId);
  const c = d?.census2011, nf = d?.nfhs5;
  const formed = d?.formed && d.formed !== "pre-2011" ? d.formed : "";
  const parent = d?.parent ? districtById.get(d.parent) : undefined;
  let h = header(name, `District of ${st?.name ?? stId}`, `${d?.hq ? `HQ: ${esc(d.hq)} · ` : ""}<a data-sel="state:${esc(stId)}" class="ilink gold">${esc(st?.name ?? stId)}</a>`);
  h += `<div class="pb">`;
  if (formed || d?.dataNote || parent) {
    h += `<div class="banner">${formed ? `<b>Formed ${esc(formed)}</b>${parent ? ` from <a data-sel="district:${esc(parent.id)}" class="ilink">${esc(parent.name)}</a>` : ""}. ` : parent ? `Carved from <a data-sel="district:${esc(parent.id)}" class="ilink">${esc(parent.name)}</a>. ` : ""}${d?.dataNote ? esc(d.dataNote) : formed ? "Census 2011 figures belong to its parent district." : ""}</div>`;
  }
  if (lastHex >= 0 && districtIdOf(districtIdx[lastHex]) === id) {
    const t = terrain[lastHex];
    h += `<div class="hexrow" title="The hex you clicked">⬡ Hex ${lastHex % COLS}, ${Math.floor(lastHex / COLS)} · ${esc(TERRAIN_NAME[t] ?? "")} · ${elevation[lastHex] > 0 ? elevation[lastHex].toLocaleString() + " m" : "sea level"}${riverCls[lastHex] ? " · " + ["", "stream", "river", "great river"][riverCls[lastHex]] : ""}</div>`;
    const zs = zonesAtCell(lastHex).slice(0, 3);
    if (zs.length) h += `<div class="hexrow hz">⚠ ${zs.map((z) => `<span style="color:${HAZARD_COLOR[z.kind] ?? "#7a1f1a"}">${esc(z.label)}</span>`).join(" · ")}</div>`;
  }
  h += kv([["State", `<a data-sel="state:${esc(stId)}" class="ilink">${esc(st?.name ?? stId)}</a>`], ["Headquarters", d?.hq ? esc(d.hq) : "—"], ["Formed", d?.formed ? esc(d.formed) : "—"],
    ["Area", d?.areaKm2 ? `${n0(d.areaKm2)} km²` : "—"], ["Hexes on the map", g ? n0(g.cells) : "point only"]]);
  h += srcCap(srcOf("District list"));
  if (c) {
    h += `<h3>Census 2011</h3>` + kv([
      ["Population", n0(c.population)], ["Men · women", c.male && c.female ? `${n0(c.male)} · ${n0(c.female)}` : "—"],
      ["Density", c.density ? `${n0(c.density)} /km²` : "—"], ["Literacy", c.literacy ? `${n1(c.literacy)}%` : "—"],
      ["Sex ratio", c.sexRatio ? `${n0(c.sexRatio)} ♀ / 1000 ♂` : "—"], ["Child sex ratio (0–6)", c.childSexRatio ? `${n0(c.childSexRatio)} ♀ / 1000 ♂` : "—"],
      ["Urban", c.urbanPct !== undefined ? `${n1(c.urbanPct) === "—" ? "0" : n1(c.urbanPct)}%` : "—"], ["Scheduled Castes", c.scPct !== undefined ? `${n1(c.scPct) === "—" ? "0" : n1(c.scPct)}%` : "—"],
      ["Scheduled Tribes", c.stPct !== undefined ? `${n1(c.stPct) === "—" ? "0" : n1(c.stPct)}%` : "—"], ["Households", c.households ? n0(c.households) : "—"], ["Workers", c.workersPct ? `${n1(c.workersPct)}%` : "—"],
    ]);
    h += srcCap(srcOf("District population"));
    if (c.religion && Object.keys(c.religion).length) {
      h += `<h3>Religion (2011)</h3>` + bars(Object.entries(c.religion).filter(([, v]) => v > 0.05).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, v, color: RELIGION_COLOR[k] })), "%", 100);
      h += srcCap(srcOf("District religion"));
    }
  } else h += `<h3>Census 2011</h3><p class="muted">${formed ? "This district did not exist in 2011; see its parent district for census figures." : "No census figures for this district."}</p>`;
  h += districtLayers(id, g?.k ?? 0);
  if (nf && Object.keys(nf).length) {
    h += `<h3>Health & household (NFHS-5)</h3><div class="nfb">`;
    const keys = Object.keys(NFHS_META).filter((k) => typeof nf[k] === "number");
    for (const k of keys) { const m = NFHS_META[k]; const v = nf[k]; if (m.unit.includes("1000")) h += `<div class="bar"><span>${esc(m.label)}</span><div class="tr"><div class="fi" style="width:${Math.max(1, Math.min(100, (v - 800) / 3))}%;background:#8a6a3a"></div></div><span class="v">${n0(v)}</span></div>`; else h += pctBar(m.label, v, m.good, undefined, nfhsAvg(k)); }
    h += `</div>` + srcCap(srcOf("District health"));
  }
  const ec = d?.economy;
  if (ec?.mainCrops?.length || ec?.industries?.length || d?.notes?.length || ec?.gddpUsdBn) {
    h += `<h3>Economy & character</h3>`;
    if (ec?.gddpUsdBn) h += kv([["District GDP", `$${n1(ec.gddpUsdBn)} bn${ec.gddpYear ? ` <span class="muted">(${esc(ec.gddpYear)})</span>` : ""}`]]);
    if (ec?.mainCrops?.length) h += `<div class="sub">Main crops</div>${chips(ec.mainCrops.map(cap))}`;
    if (ec?.industries?.length) h += `<div class="sub">Industries</div>${chips(ec.industries.map(cap))}`;
    if (d?.notes?.length) h += `<ul class="facts">${d.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`;
    h += srcCap(srcOf("District notes"), true);
  }
  const inside = districtCities(id);
  const p = g ? [g.cx, g.cy] as [number, number] : d ? projectLonLat(d.lon, d.lat) : null;
  const near = p ? cities.filter((x) => !inside.includes(x)).map((x) => ({ x, d: dist(p, projectLonLat(x.lon, x.lat)) })).sort((a, b) => a.d - b.d).slice(0, 5) : [];
  if (inside.length || near.length) h += `<h3>Cities</h3><ul class="list">${inside.map((x) => `<li><button type="button" class="link" data-sel="city:${esc(x.id)}">★ ${esc(x.name)}<span class="r">in district · ${fmtBig(x.population)}</span></button></li>`).join("")}${near.map(({ x, d: dd }) => `<li><button type="button" class="link" data-sel="city:${esc(x.id)}">${esc(x.name)}<span class="r">${Math.round(dd)} km</span></button></li>`).join("")}</ul>`;
  const sib = districts.filter((x) => x.state === stId && x.id !== id).length;
  h += `<button class="pbtn" data-sel="state:${esc(stId)}" data-statetab="districts">All ${sib + 1} districts of ${esc(st?.name ?? stId)}</button>`;
  return h + `</div>`;
}
let dSort: "name" | "pop" | "lit" | "density" = "pop";
function stateDistricts(id: string) {
  const ds = districts.filter((d) => d.state === id);
  if (!ds.length) return `<p class="muted">No districts listed.</p>`;
  const val = (d: (typeof ds)[number]) => dSort === "pop" ? d.census2011?.population ?? -1 : dSort === "lit" ? d.census2011?.literacy ?? -1 : dSort === "density" ? d.census2011?.density ?? -1 : 0;
  const rows = [...ds].sort((a, b) => dSort === "name" ? a.name.localeCompare(b.name) : val(b) - val(a));
  const mx = Math.max(1, ...rows.map((d) => (dSort === "name" ? d.census2011?.population ?? 0 : val(d))));
  const fmt = (d: (typeof ds)[number]) => dSort === "lit" ? (d.census2011?.literacy ? n1(d.census2011.literacy) + "%" : "—") : dSort === "density" ? (d.census2011?.density ? n0(d.census2011.density) + "/km²" : "—") : (d.census2011?.population ? fmtBig(d.census2011.population) : d.formed && d.formed !== "pre-2011" ? `new ${esc(d.formed)}` : "—");
  return `<div class="dsort">Sort: ${(["pop", "density", "lit", "name"] as const).map((k) => `<button class="chip ${dSort === k ? "on" : ""}" data-dsort="${k}">${{ pop: "Population", density: "Density", lit: "Literacy", name: "A–Z" }[k]}</button>`).join("")}</div>
    <ul class="list dlist">${rows.map((d) => { const v = dSort === "name" ? d.census2011?.population ?? 0 : val(d); return `<li><button type="button" class="link" data-sel="district:${esc(d.id)}"><span class="dn">${esc(d.name)}${d.formed && d.formed !== "pre-2011" ? ' <i class="newd" title="Formed after 2011">new</i>' : ""}</span><span class="mini"><i style="width:${Math.max(0, (v / mx) * 100)}%"></i></span><span class="r">${fmt(d)}</span></button></li>`; }).join("")}</ul>${srcCap(srcOf("District population"))}`;
}

// ---- hex click ----
/** click on an empty hex: open its district (or its state on state-level lenses) */
export function selectHex(i: number) {
  const k = stateIdx[i]; const sid = stateIdOf(k);
  if (!k || !sid) { select(null); return; }
  const L = lensById(app.lens);
  const did = districtIdOf(districtIdx[i]);
  lastHex = i;
  keepZoomForHex = true;
  try {
    if (app.mode === "map" && (L.level === "state" || app.lens === "political") || !did) select({ kind: "state", id: sid }, false);
    else select({ kind: "district", id: did }, isPhone());
  } finally { keepZoomForHex = false; }
}
/** small floating label for hover (desktop) */
export function hoverInfo(i: number): string {
  const k = stateIdx[i]; if (!k) return "";
  const L = lensById(app.lens);
  const did = districtIdOf(districtIdx[i]); const d = did ? districtById.get(did) : undefined;
  let h = `<b>${esc(d?.name ?? worldDistricts[districtIdx[i] - 1]?.name ?? stateNameOf(k))}</b>${did ? `<span>${esc(stateNameOf(k))}</span>` : ""}`;
  if (app.mode === "map") {
    const v = L.cellValue ? L.cellValue(i) : L.value ? L.value(k) : "";
    if (v) h += `<em>${esc(L.short)}: ${esc(v)}</em>`;
    else h += `<em>${esc(TERRAIN_NAME[terrain[i]] ?? "")}${elevation[i] > 0 ? " · " + elevation[i].toLocaleString() + " m" : ""}</em>`;
  }
  return h;
}
