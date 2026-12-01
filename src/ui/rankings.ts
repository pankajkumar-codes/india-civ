// Rankings / Demographics: strategy-game style leaderboards + national summary.
import { app, emit } from "../state";
import { states, cities, wonders, history, culture, nature, infra, routes, railnet, resources, stateById, districts, military, hazards, whenDetails } from "../core/data";
import { worldStates } from "../core/world";
import { $, esc, fmtBig, nationalTotals, srcCap, srcOf } from "./hud";
import { select } from "./panel";
import { OFFICIAL_DISTRICTS as OD } from "../core/official";
import { dialogFocus } from "./a11y";

type Tab = "cities" | "states" | "districts" | "india";
let tab: Tab = "india", metric = "", lowFirst = false;
interface Metric { k: string; label: string; get: (r: never) => number | undefined; fmt: (v: number) => string; color: string; low?: boolean }
const n0 = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 0 });
const n1 = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 1 });
type CityT = (typeof cities)[number]; type StateT = (typeof states)[number]; type DistT = (typeof districts)[number];
const CM: Metric[] = [
  { k: "pop", label: "Population", get: (c: CityT) => c.population, fmt: fmtBig, color: "#c4553a" },
  { k: "gdp", label: "Economy est. (₹ cr)", get: (c: CityT) => c.counts?.gold ?? undefined, fmt: (v: number) => "₹" + n0(v) + " cr", color: "#d4a017" },
  { k: "gold", label: "Gold score (out of 30)", get: (c: CityT) => c.yields.gold, fmt: n0, color: "#d4a017" },
  { k: "science", label: "Science score (out of 30)", get: (c: CityT) => c.yields.science, fmt: n0, color: "#3d7fc4" },
  { k: "culture", label: "Culture score (out of 30)", get: (c: CityT) => c.yields.culture, fmt: n0, color: "#9b59b6" },
  { k: "faith", label: "Faith score (out of 30)", get: (c: CityT) => c.yields.faith, fmt: n0, color: "#b8a77a" },
  { k: "production", label: "Production score (out of 30)", get: (c: CityT) => c.yields.production, fmt: n0, color: "#b5653a" },
  { k: "food", label: "Food score (out of 30)", get: (c: CityT) => c.yields.food, fmt: n0, color: "#6aa84f" },
] as unknown as Metric[];
const SM: Metric[] = [
  { k: "gsdp", label: "GSDP", get: (s: StateT) => s.gsdpUsdBn, fmt: (v: number) => "$" + n1(v) + " bn", color: "#d4a017" },
  { k: "pc", label: "Per capita", get: (s: StateT) => s.perCapitaUsd, fmt: (v: number) => "$" + n0(v), color: "#e2b847" },
  { k: "lit", label: "Literacy", get: (s: StateT) => s.literacy, fmt: (v: number) => n1(v) + "%", color: "#6fb28a" },
  { k: "sex", label: "Sex ratio", get: (s: StateT) => s.sexRatio, fmt: n0, color: "#d07a9c" },
  { k: "rain", label: "Rainfall", get: (s: StateT) => s.rainfallMm, fmt: (v: number) => n0(v) + " mm", color: "#2c7fa8" },
  { k: "pop", label: "Population", get: (s: StateT) => s.populationProj2025 || s.population, fmt: fmtBig, color: "#c4553a" },
  { k: "area", label: "Area", get: (s: StateT) => s.areaKm2, fmt: (v: number) => n0(v) + " km²", color: "#8a6a3a" },
  { k: "urban", label: "Urban %", get: (s: StateT) => s.urbanPct, fmt: (v: number) => n1(v) + "%", color: "#5a6fc4" },
] as unknown as Metric[];

const DM: Metric[] = [
  { k: "pop", label: "Population", get: (d: DistT) => d.census2011?.population, fmt: fmtBig, color: "#c4553a" },
  { k: "dens", label: "Density", get: (d: DistT) => d.census2011?.density, fmt: (v: number) => n0(v) + "/km²", color: "#e3934d" },
  { k: "lit", label: "Literacy", get: (d: DistT) => d.census2011?.literacy, fmt: (v: number) => n1(v) + "%", color: "#6fb28a" },
  { k: "sex", label: "Sex ratio", get: (d: DistT) => d.census2011?.sexRatio, fmt: n0, color: "#d07a9c" },
  { k: "csr", label: "Child sex ratio", get: (d: DistT) => d.census2011?.childSexRatio, fmt: n0, color: "#c06a8c" },
  { k: "urb", label: "Urban %", get: (d: DistT) => d.census2011?.urbanPct, fmt: (v: number) => n1(v) + "%", color: "#5a6fc4" },
  { k: "stunt", label: "Stunting", get: (d: DistT) => d.nfhs5?.stunted_u5_pct, fmt: (v: number) => n1(v) + "%", color: "#b8492e", low: true },
  { k: "inst", label: "Inst. births", get: (d: DistT) => d.nfhs5?.institutional_births_pct, fmt: (v: number) => n1(v) + "%", color: "#3d7fc4" },
  { k: "imm", label: "Immunisation", get: (d: DistT) => d.nfhs5?.full_immunization_12_23m_pct, fmt: (v: number) => n1(v) + "%", color: "#2c7d6e" },
  { k: "fuel", label: "Clean fuel", get: (d: DistT) => d.nfhs5?.clean_cooking_fuel_pct, fmt: (v: number) => n1(v) + "%", color: "#d4a017" },
  { k: "san", label: "Sanitation", get: (d: DistT) => d.nfhs5?.improved_sanitation_pct, fmt: (v: number) => n1(v) + "%", color: "#46a3a0" },
  { k: "wlit", label: "Women literate", get: (d: DistT) => d.nfhs5?.women_literate_pct, fmt: (v: number) => n1(v) + "%", color: "#8e44ad" },
] as unknown as Metric[];
function national() {
  const t = nationalTotals();
  const litW = states.reduce((a, s) => a + (s.literacy || 0) * (s.population || 0), 0) / Math.max(1, states.reduce((a, s) => a + (s.literacy ? s.population || 0 : 0), 0));
  const area = states.reduce((a, s) => a + (s.areaKm2 || 0), 0);
  const OFFICIAL_AREA = 3287263; // km², Survey of India / Census figure for the whole of India (incl. areas not administered)
  const cnt = (k: string) => nature.parks.filter((p) => p.kind === k).length;
  const ik = (k: string) => infra.filter((f) => f.kind === k).length;
  const hp = [...nature.peaks].sort((a, b) => b.elevationM - a.elevationM)[0];
  const card = (label: string, val: string, sub = "") => `<div class="ncard"><b>${val}</b><span>${esc(label)}</span>${sub ? `<i>${esc(sub)}</i>` : ""}</div>`;
  return `<div class="ngrid">
    ${card("Population", fmtBig(t.pop), t.livePop ? `World Bank ${t.livePop.year ?? ""}`.trim() : "sum of state projections, 2025")}${card("GDP (gold)", "$" + fmtBig(t.gdp), t.liveGdp ? `World Bank ${t.liveGdp.year ?? ""}, nominal`.replace(" ,", ",") : "sum of GSDP, nominal")}
    ${card("Per capita", "$" + n0(t.gdp / t.pop))}${card("Literacy (2011)", litW ? n1(litW) + "%" : "—", "population-weighted")}
    ${card("Area", (OFFICIAL_AREA / 1e6).toFixed(2) + "M km²", area ? `official · states sum ${(area / 1e6).toFixed(2)}M` : "official total")}${card("States & UTs", String(worldStates.length || states.length))}
    ${card("Cities on map", String(cities.length))}${card("Wonders", String(wonders.length))}
    ${card("Languages listed", String(culture.languages.length))}${card("UNESCO intangible", String(culture.unescoIntangible.length))}
    ${card("Tiger reserves", String(cnt("tiger-reserve")))}${card("National parks", String(cnt("national-park")))}
    ${card("Ramsar wetlands", String(cnt("ramsar")))}${card("Biosphere reserves", String(cnt("biosphere")))}
    ${card("Highest peak", hp ? n0(hp.elevationM) + " m" : "—", hp?.name ?? "")}${card("Seaports", String(ik("port")))}
    ${card("Airports", String(ik("airport")))}${card("IITs · IIMs", `${ik("iit")} · ${ik("iim")}`)}
    ${card("Nuclear stations", String(ik("power-nuclear")))}${card("Rail network shown", railnet.km ? Math.round(railnet.km / 1000) + "k km" : String(routes.filter((r) => r.kind === "rail").length))}${card("Domestic air routes", String(routes.filter((r) => r.kind === "air").length))}
    ${card("Resource sites", String(resources.length))}${card("Empires in history", String(history.empires.length))}
    ${card("Districts", String(OD.count), `official, LGD ${OD.asOf} · ${districts.length} on the map`)}${card("Defence sites", String(military.length), "publicly listed")}
    ${card("Food (agri GVA)", "$" + fmtBig(t.agri), "approx.")}${card("Production (industry GVA)", "$" + fmtBig(t.ind), "approx.")}
    ${card("Disasters catalogued", String(hazards.events.length))}${card("Hazard zones", String(hazards.zones.length))}
  </div>${srcCap("States: " + srcOf("State population, literacy") + " · GDP: " + srcOf("State GSDP"), true)}`;
}
function board() {
  const ms = tab === "cities" ? CM : tab === "districts" ? DM : SM; const m = ms.find((x) => x.k === metric) ?? ms[0]; metric = m.k;
  const rows = (tab === "cities" ? cities : tab === "districts" ? districts : states) as unknown as { id: string; name: string; state?: string }[];
  const asc = lowFirst !== !!m.low;
  const vals = rows.map((r) => ({ r, v: (m.get as (x: unknown) => number | undefined)(r) })).filter((x) => x.v !== undefined && x.v > 0).sort((a, b) => (asc ? a.v! - b.v! : b.v! - a.v!));
  const top = tab === "states" ? vals : vals.slice(0, tab === "districts" ? 50 : 30); const mx = Math.max(...top.map((x) => x.v!), 1);
  const src = tab === "districts" ? (["stunt", "inst", "imm", "fuel", "san", "wlit"].includes(m.k) ? srcOf("District health") : srcOf("District population")) : tab === "cities" ? srcOf("City populations") : srcOf("State population, literacy");
  const order = tab === "states" ? "" : `<button class="mbtn order" data-order="1" title="Flip the order">${(lowFirst !== !!m.low) ? "↑ Lowest first" : "↓ Highest first"}</button>`;
  return `<div class="metrics" role="tablist">${order}${ms.map((x) => `<button class="mbtn ${x.k === m.k ? "on" : ""}" data-metric="${x.k}" role="tab" aria-selected="${x.k === m.k}">${esc(x.label)}</button>`).join("")}</div>
    <ol class="board">${top.map((x, i) => `<li><button type="button" class="brow" data-id="${esc(x.r.id)}"><span class="rk ${i < 3 ? "m" + i : ""}">${i + 1}</span><span class="nm">${esc(x.r.name)}${tab !== "states" ? `<small>${esc(stateById.get(x.r.state ?? "")?.name ?? "")}</small>` : ""}</span><span class="bt"><i style="width:${(x.v! / mx) * 100}%;background:${m.color}"></i></span><span class="vl">${m.fmt(x.v!)}</span></button></li>`).join("") || "<li class='muted'>No data</li>"}</ol>${srcCap(src, tab === "cities")}`;
}
function render() {
  // keep keyboard focus on the metric or order button that was pressed (the board is rebuilt)
  const f = document.activeElement as HTMLElement | null, body = $("rankBody");
  const back = f && body.contains(f) ? (f.dataset.metric ? `[data-metric="${CSS.escape(f.dataset.metric)}"]` : f.dataset.order ? "[data-order]" : "") : "";
  body.innerHTML = tab === "india" ? national() : board();
  if (back) body.querySelector<HTMLElement>(back)?.focus();
  $("rankings").querySelectorAll<HTMLElement>("[data-tab]").forEach((b) => { b.classList.toggle("on", b.dataset.tab === tab); b.setAttribute("aria-selected", String(b.dataset.tab === tab)); });
}
export function initRankings() {
  const m = $("rankings");
  m.innerHTML = `<div class="mbox wide" role="dialog" aria-modal="true" aria-label="Demographics and rankings"><div class="mh">Demographics <span class="mode-sw" role="tablist"><button data-tab="india" role="tab">India</button><button data-tab="states" role="tab">States</button><button data-tab="districts" role="tab">Districts</button><button data-tab="cities" role="tab">Cities</button></span><button class="btn round x" aria-label="Close">✕</button></div><div class="mb" id="rankBody"></div></div>`;
  m.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === m || t.closest(".x")) { m.hidden = true; return; }
    const tb = t.closest<HTMLElement>("[data-tab]"); if (tb) { tab = tb.dataset.tab as Tab; metric = ""; render(); return; }
    if (t.closest("[data-order]")) { lowFirst = !lowFirst; render(); return; }
    const mb = t.closest<HTMLElement>("[data-metric]"); if (mb) { metric = mb.dataset.metric!; render(); return; }
    const li = t.closest<HTMLElement>(".brow[data-id]"); if (li) { m.hidden = true; if (app.mode !== "map") { app.mode = "map"; emit("mode"); } select({ kind: tab === "cities" ? "city" : tab === "districts" ? "district" : "state", id: li.dataset.id! }); }
  });
  $("btnRank").onclick = () => whenDetails(() => { m.hidden = false; render(); }); // district rows read census and NFHS-5 (#74)
  dialogFocus(m);
}
