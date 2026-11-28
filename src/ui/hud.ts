// Top bar stats, lens bar, layer toggles, legend, zoom buttons.
import { app, emit, on, type Layers } from "../state";
import { states, cities, wonders, history, nature, culture } from "../core/data";
import { worldStates } from "../core/world";
import { LENSES, lensById } from "../render/lens";
import type { LensId } from "../core/types";

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const fmtBig = (v: number) => (v >= 1e12 ? (v / 1e12).toFixed(2) + "T" : v >= 1e9 ? (v / 1e9).toFixed(2) + "B" : v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? (v / 1e3).toFixed(0) + "k" : String(Math.round(v)));

export function nationalTotals() {
  const pop = states.reduce((a, s) => a + (s.populationEst2024 || s.population || 0), 0);
  const gdp = states.reduce((a, s) => a + (s.gsdpUsdBn || 0), 0) * 1e9;
  return { pop: pop || 1.43e9, gdp: gdp || 3.9e12, popReal: pop > 0, gdpReal: gdp > 0 };
}

export function initHud(z: { zoomIn: () => void; zoomOut: () => void; home: () => void }) {
  const t = nationalTotals();
  const stat = (color: string, label: string, val: string, title: string, opt = false) =>
    `<div class="stat${opt ? " opt" : ""}" title="${esc(title)}"><i class="ico" style="background:${color}"></i><span class="lbl">${label}</span><b>${val}</b></div>`;
  $("stats").innerHTML =
    stat("radial-gradient(#9fd0ff,#2b6c9e)", "Turn", `<span id="turnYear">2024 CE</span>`, "Flavour: the current turn is the present day") +
    stat("radial-gradient(#ffb0a0,#b5523a)", "Pop", fmtBig(t.pop), t.popReal ? "Total population (sum of states, latest estimates where available)" : "Approximate national population") +
    stat("radial-gradient(#fff1a8,#b8862e)", "Gold", "$" + fmtBig(t.gdp), t.gdpReal ? "National GDP as the sum of state GSDPs (nominal USD)" : "Approximate national GDP") +
    stat("radial-gradient(#d9e8c8,#5b9a54)", "States", String(worldStates.length || states.length), "States & union territories on the map", true) +
    stat("radial-gradient(#f2ead8,#8a6a3a)", "Cities", String(cities.length), "Cities on the map", true) +
    stat("radial-gradient(#e0c0f0,#6a2a5a)", "Wonders", String(wonders.length), "Wonders on the map", true);
  // Responsive top bar: hide the lowest-priority chips (right-most first) until the rest fit without clipping.
  const statsEl = $("stats");
  const fitStats = () => {
    const chips = Array.from(statsEl.children) as HTMLElement[];
    chips.forEach((c) => (c.style.display = ""));
    for (let k = chips.length - 1; k >= 1 && statsEl.scrollWidth > statsEl.clientWidth + 1; k--) chips[k].style.display = "none";
  };
  if (typeof ResizeObserver === "function") new ResizeObserver(fitStats).observe(statsEl);
  window.addEventListener("resize", fitStats); requestAnimationFrame(fitStats);
  on("year", () => { const el = document.getElementById("turnYear"); if (el) el.textContent = app.mode === "history" ? (app.year < 0 ? `${-app.year} BCE` : `${app.year} CE`) : "2024 CE"; });
  on("mode", () => emit("year"));

  // lens bar
  const lb = $("lensbar");
  const modeBtns = `<button class="btn mode" data-mode="map" title="Present-day map">Map</button><button class="btn mode" data-mode="history" title="History: empires through time">History</button><span class="sep"></span>`;
  const swatch: Record<string, string> = { terrain: "#7aa646", political: "#c4553f", population: "#e3934d", gdp: "#e2b847", literacy: "#6fb28a", rainfall: "#2c7fa8", language: "#8e44ad", elevation: "#b07a48" };
  lb.innerHTML = modeBtns + LENSES.map((l) => `<button class="btn lens" data-lens="${l.id}" title="${esc(l.name)} lens"><i class="sw" style="background:${swatch[l.id]}"></i>${esc(l.short)}</button>`).join("");
  lb.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("button"); if (!b) return;
    if (b.dataset.lens) { app.lens = b.dataset.lens as LensId; if (app.mode !== "map") { app.mode = "map"; emit("mode"); } emit("lens"); }
    if (b.dataset.mode) { app.mode = b.dataset.mode as typeof app.mode; emit("mode"); }
  });
  const sync = () => {
    lb.querySelectorAll<HTMLElement>(".lens").forEach((b) => b.classList.toggle("on", app.mode === "map" && b.dataset.lens === app.lens));
    lb.querySelectorAll<HTMLElement>(".mode").forEach((b) => b.classList.toggle("on", b.dataset.mode === app.mode));
    renderLegend();
  };
  on("lens", sync); on("mode", sync);

  // layers
  const groups: [string, [keyof Layers, string, number][]][] = [
    ["Map", [["cities", "Cities", cities.length], ["districts", "Districts", 1], ["wonders", "Wonders", wonders.length], ["resources", "Resources", 1], ["infra", "Infrastructure", 1], ["labels", "Labels", 1]]],
    ["Routes", [["rail", "Railways", 1], ["expressway", "Expressways", 1], ["air", "Air routes", 1]]],
    ["Nature", [["rivers", "Rivers", 1], ["nature", "Parks & reserves", nature.parks.length], ["peaks", "Peaks & passes", nature.peaks.length + nature.passes.length]]],
    ["History mode", [["empires", "Empires", history.empires.length], ["sites", "Historic sites", history.sites.length]]],
    ["Display", [["territory", "City territories", 1], ["yields", "Yield pips (close zoom)", 1], ["units", "Animated trains, ships & planes", 1], ["weather", "Water shimmer & clouds", 1], ["grid", "Hex grid lines", 1]]],
  ];
  $("layers").innerHTML = groups.map(([g, items]) => `<h4>${g}</h4>` + items.map(([k, label]) => `<label><input type="checkbox" data-layer="${k}" ${app.layers[k] ? "checked" : ""}/> ${label}</label>`).join("")).join("");
  $("layers").addEventListener("change", (e) => { const i = e.target as HTMLInputElement; const k = i.dataset.layer as keyof Layers; if (k) { app.layers[k] = i.checked; emit("layers"); } });
  $("btnLayers").addEventListener("click", (e) => { e.stopPropagation(); $("layers").hidden = !$("layers").hidden; });
  document.addEventListener("pointerdown", (e) => { if (!$("layersWrap").contains(e.target as Node)) $("layers").hidden = true; });

  $("legend").addEventListener("click", () => $("legend").classList.toggle("open"));
  $("zin").onclick = z.zoomIn; $("zout").onclick = z.zoomOut; $("zhome").onclick = z.home;
  sync();
  void culture;
}

export function renderLegend() {
  const el = $("legend");
  if (app.mode === "history") {
    el.innerHTML = `<h5>History</h5><div class="note" style="margin:0">Drag the timeline or press play. Coloured areas are approximate empire extents; dashed borders fade near their rise and fall.</div>`;
    return;
  }
  const L = lensById(app.lens).legend();
  let h = `<h5>${esc(L.title)}</h5>`;
  if (L.kind === "ramp" && L.stops) h += `<div class="ramp" style="background:linear-gradient(90deg,${L.stops.join(",")})"></div><div class="rl"><span>${esc(L.min)}</span><span>${esc(L.max)}</span></div>`;
  if (L.cats?.length) h += `<div class="cats">${L.cats.map((c) => `<div class="cat" title="${esc(c.label)}"><i style="background:${c.color}"></i>${esc(c.label)}</div>`).join("")}</div>`;
  if (L.note) h += `<div class="note">${esc(L.note)}</div>`;
  if (app.lens === "terrain") h += `<div class="note">Gold line: international border · dashed: state borders</div>`;
  el.innerHTML = h;
}
