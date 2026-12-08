// Top bar (national figures and counts), quick lens bar + grouped lens picker, layer toggles, legend, zoom buttons, data-as-of chip.
import { app, emit, on, DEFAULT_LAYERS, type Layers } from "../state";
import { states, wonders, history, indicatorById, breakdowns, sourceFor, detailsLoaded, loadDetails } from "../core/data";
import { LENSES, LENS_GROUPS, QUICK_LENSES, lensById, hasLens, resolveLensId, type LensDef } from "../render/lens";
import { liveValue, liveNational } from "../core/live";
import { isPhone } from "./device";
import { report } from "../core/report";
export const fmtDate = (iso?: string) => { if (!iso) return ""; const d = new Date(iso); return isNaN(+d) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); };

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const fmtBig = (v: number) => (v >= 1e12 ? (v / 1e12).toFixed(2) + "T" : v >= 1e9 ? (v / 1e9).toFixed(2) + "B" : v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? (v / 1e3).toFixed(0) + "k" : String(Math.round(v)));
/** "Source: X · vintage" caption, with an ≈ badge for approximate figures */
export const srcCap = (src?: string, approx?: boolean) => (src || approx ? `<div class="src">${approx ? `<span class="approx" title="Approximate figure: rounded, estimated or derived">≈ approx.</span> ` : ""}${src ? `Source: ${esc(src)}` : ""}</div>` : "");
export const srcOf = (...needles: string[]) => { const s = sourceFor(...needles); return s ? `${s.source} · ${s.vintage}` : ""; };

const sumInd = (id: string) => { const i = indicatorById.get(id); return i ? Object.values(i.values).reduce((a, b) => a + (isFinite(b) ? b : 0), 0) : 0; };
export function nationalTotals() {
  const pop = states.reduce((a, s) => a + (s.populationProj2025 || s.population || 0), 0);
  const gdpBn = states.reduce((a, s) => a + (s.gsdpUsdBn || 0), 0);
  // food / production: agriculture and industry shares of each state's GSVA, applied to its GSDP
  const sec = breakdowns.find((b) => b.id === "gva_sector_share");
  let agri = 0, ind = 0;
  for (const s of states) { const v = sec?.values[s.id] ?? sec?.values.IN; if (v && s.gsdpUsdBn) { agri += (s.gsdpUsdBn * v[0]) / 100; ind += (s.gsdpUsdBn * v[1]) / 100; } }
  const iit = sumInd("iit_count"), iim = sumInd("iim_count"), whs = indicatorById.get("unesco_whs_count")?.nationalTotal ?? (sumInd("unesco_whs_count") || wonders.length);
  const holy = sacredSites().length;
  // monthly World Bank refresh (data/live/national.json) overrides the compiled sums when present
  const lp = liveValue("population"), lg = liveValue("gdp_usd");
  return { livePop: lp, liveGdp: lg, pop: lp?.value ?? (pop || 1.43e9), gdp: lg?.value ?? (gdpBn || 3900) * 1e9, agri: agri * 1e9, ind: ind * 1e9, iit, iim, whs, holy, popReal: pop > 0, gdpReal: gdpBn > 0, secVintage: sec?.vintage ?? "" };
}

/** the sacred sites the top bar counts (#87): History-mode temple and Buddhist sites, then the temple wonders not already
 *  among them (the same place once), leaving out places outside India such as Lumbini (Nepal) */
export interface SacredSite { id: string; name: string; lat: number; lon: number; when: string; era?: string; historic: boolean }
export function sacredSites(): SacredSite[] {
  const abroad = /\((Nepal|Pakistan|Bangladesh|Sri Lanka|Afghanistan|Bhutan|Myanmar|Tibet|China)\)/;
  const out: SacredSite[] = history.sites.filter((s) => (s.kind === "temple" || s.kind === "buddhist") && !abroad.test(s.name))
    .map((s) => ({ id: s.id, name: s.name, lat: s.lat, lon: s.lon, when: s.period ?? "", era: s.era, historic: true }));
  // the same place: same id, or within about 1 km (the Mahabodhi Temple is the Bodh Gaya site, the Shore Temple is at Mamallapuram)
  const same = (a: { id: string; lat: number; lon: number }, b: { id: string; lat: number; lon: number }) => a.id === b.id || (Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01);
  for (const w of wonders) if (w.kind === "temple" && !abroad.test(w.name) && !out.some((s) => same(s, w))) out.push({ id: w.id, name: w.name, lat: w.lat, lon: w.lon, when: w.year ?? "", historic: false });
  return out;
}

// the three India-wide counts get their own icons, not the city yields' S / C / ✦, so they are not read as scores (#81)
const CNT = "#efe2c2";
const YI = (bg: string, sym: string, fg = "#fff") => `<i class="yico" style="background:${bg};color:${fg}">${sym}</i>`;
export function initHud(z: { zoomIn: () => void; zoomOut: () => void; home: () => void }) {
  const t = nationalTotals();
  const NAME: Record<string, [string, string]> = {
    turn: ["Year", "The year the map shows. Outside History mode the map shows today's India (boundaries Nov 2026), and each figure has its own vintage, listed under Data as of; in History mode it is the year on the timeline. Click or press Enter for the full list of sources and their dates."],
    pop: ["Population of India", "How many people live in India. Click or press Enter to see how it grew every year since 1960."],
    food: ["Food: farm output", "What India's farms, livestock, forests and fisheries produce in a year, in US dollars. Click or press Enter for every year since 1960."],
    prod: ["Production: industry output", "What India's mines, factories, power plants and construction produce in a year, in US dollars. Click or press Enter for every year since 1960."],
    gold: ["Gold: the whole economy (GDP)", "The value of everything India produces in a year, in US dollars. Click or press Enter for India's real GDP growth: every year since 1950-51 and every quarter since 2023-24 (MoSPI)."],
    // India-wide counts, named apart from the cities' Science / Culture / Faith scores (1-30), which measure something else (#81)
    sci: ["IITs & IIMs", "How many IITs and IIMs India has, its leading technology and management institutes. A count for all India, not a city's Science score (out of 30). Click or press Enter to see the year each became an IIT or IIM."],
    cult: ["Heritage sites", "How many UNESCO World Heritage Sites India has. A count for all India, not a city's Culture score (out of 30). Click or press Enter to see the year each was inscribed."],
    faith: ["Sacred sites", "How many sacred sites the map marks in India: temple wonders and historic temple and Buddhist sites, each place once. A count for all India, not a city's Faith score (out of 30), which counts places of worship. Click or press Enter to see the eras they date from."],
  };
  const stat = (key: string, icon: string, label: string, val: string, title: string, opt = false, cnt = false) =>
    `<div class="stat${opt ? " opt" : ""}${cnt ? " cnt" : ""}" data-stat="${key}" data-src="${esc(title)}" tabindex="0" role="button" aria-haspopup="dialog" aria-describedby="statTip" aria-label="${esc((NAME[key]?.[0] ?? label) + ". " + (NAME[key]?.[1] ?? "") + " " + title)}">${icon}<span class="lbl">${label}</span><b>${val}</b></div>`;
  const gsdpSrc = srcOf("State GSDP"), popSrc = srcOf("State population projections");
  $("stats").innerHTML =
    stat("turn", YI("radial-gradient(#9fd0ff,#2b6c9e)", "⌛"), "Turn", `<span id="turnYear">2024 CE</span>`, "") +
    stat("pop", YI("radial-gradient(#ffb0a0,#b5523a)", "☺"), "Pop", fmtBig(t.pop), t.livePop ? `Population ${t.livePop.year ?? ""}: World Bank (${t.livePop.code ?? "SP.POP.TOTL"}), refreshed automatically ${fmtDate(liveNational?.fetchedAt)}` : `Population: sum of state projections for 2025 (${popSrc})`) +
    stat("food", YI("#6aa84f", "F"), "Food", "$" + fmtBig(t.agri), `Food: agriculture & allied GVA — each state's GSDP × its farm share (${t.secVintage}, approx.)`) +
    stat("prod", YI("#b5653a", "P"), "Prod", "$" + fmtBig(t.ind), `Production: industry GVA (mining, manufacturing, power, construction) — GSDP × industry share (approx.)`) +
    stat("gold", YI("#d4a017", "G"), "Gold", "$" + fmtBig(t.gdp), t.liveGdp ? `Gold: national GDP ${t.liveGdp.year ?? ""}, current USD: World Bank (${t.liveGdp.code ?? "NY.GDP.MKTP.CD"}), refreshed automatically ${fmtDate(liveNational?.fetchedAt)}` : `Gold: national GDP as the sum of state GSDPs, nominal USD (${gsdpSrc})`) +
    stat("sci", YI(CNT, "🎓"), "IITs & IIMs", `${t.iit + t.iim}`, `${t.iit} Indian Institutes of Technology + ${t.iim} Indian Institutes of Management`, true, true) +
    stat("cult", YI(CNT, "🏰"), "Heritage sites", String(t.whs), `UNESCO World Heritage properties in India (each counted once)`, true, true) +
    stat("faith", YI(CNT, "🛕"), "Sacred sites", String(t.holy), "Temple wonders and historic temple & Buddhist sites on the map, each place counted once", true, true);
  // Responsive top bar: hide the lowest-priority chips (right-most first) until the rest fit without clipping.
  const statsEl = $("stats");
  const fitStats = () => {
    const chips = Array.from(statsEl.children) as HTMLElement[];
    chips.forEach((c) => (c.style.display = ""));
    if (isPhone()) return; // phones: the chips scroll sideways instead
    for (let k = chips.length - 1; k >= 1 && statsEl.scrollWidth > statsEl.clientWidth + 1; k--) chips[k].style.display = "none";
  };
  if (typeof ResizeObserver === "function") new ResizeObserver(fitStats).observe(statsEl);
  window.addEventListener("resize", fitStats); requestAnimationFrame(fitStats);
  const syncStats = () => {
    const hist = app.mode === "history";
    const el = document.getElementById("turnYear"); if (el) el.textContent = hist ? (app.year < 0 ? `${-app.year} BCE` : `${app.year} CE`) : "2024 CE";
    for (const k of ["pop", "food", "prod", "gold"]) {
      const s = statsEl.querySelector<HTMLElement>(`[data-stat=${k}] b`); if (!s) continue;
      if (!s.dataset.v) s.dataset.v = s.textContent ?? "";
      s.textContent = hist ? "—" : s.dataset.v; s.parentElement!.classList.toggle("dim", hist);
      s.parentElement!.dataset.hist = hist ? "1" : "";
    }
  };
  on("year", syncStats); on("mode", syncStats);

  // hover (mouse) or focus (keyboard) a chip to see what it means and where the number comes from
  const tip = document.createElement("div"); tip.id = "statTip"; tip.role = "tooltip"; tip.hidden = true; document.body.appendChild(tip);
  let tipFor: HTMLElement | null = null;
  const showTip = (c: HTMLElement) => {
    const k = c.dataset.stat ?? "", [name, what] = NAME[k] ?? [k, ""], val = c.querySelector("b")?.textContent ?? "";
    const src = c.dataset.hist ? "Present-day figure: not estimated for historical years." : (c.dataset.src ?? "");
    tip.innerHTML = `<b>${esc(name)}</b><span class="tv">${esc(val)}</span><p>${esc(what)}</p>${src ? `<small>${esc(src)}</small>` : ""}`;
    tip.hidden = false; tipFor = c;
    const r = c.getBoundingClientRect(), w = tip.offsetWidth;
    tip.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
    tip.style.top = r.bottom + 8 + "px";
  };
  const hideTip = () => { tip.hidden = true; tipFor = null; };
  statsEl.addEventListener("pointerover", (e) => { if (e.pointerType !== "mouse") return; const c = (e.target as HTMLElement).closest<HTMLElement>(".stat"); if (c && c !== tipFor) showTip(c); });
  statsEl.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hideTip(); });
  // only keyboard focus: a dialog closed by mouse or tap gives focus back to its chip, and that must not pop the tooltip up
  statsEl.addEventListener("focusin", (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>(".stat"); if (c && c.matches(":focus-visible")) showTip(c); });
  statsEl.addEventListener("focusout", hideTip);
  // a click, tap, Enter or Space opens the chip's details (#87): Gold opens India's GDP growth (#80), Year the sources
  // list, the rest their history panel; each panel's data loads on first open
  const failed = (what: string, file: string) => (err: unknown) => {
    console.error(`${file} failed`, err); report("data", err, { file });
    void import("./view3dctl").then((v) => v.toast(`${what} could not be opened. Check your connection, or reload the page.`), () => {});
  };
  const openChip = (c: HTMLElement) => {
    const k = c.dataset.stat ?? ""; hideTip();
    if (k === "turn") { void import("./almanac").then((m) => m.openAlmanac("sources")).catch(failed("The sources list", "almanac")); return; }
    if (k === "gold") { void import("./gdp").then((m) => m.openGdp(c.dataset.src ?? "")).catch(failed("GDP growth", "gdp")); return; }
    const [name, what] = NAME[k] ?? [k, ""];
    const raw = k === "pop" ? t.pop : k === "food" ? t.agri : k === "prod" ? t.ind : undefined;
    const now = { name, val: c.querySelector("b")?.textContent ?? "", what: what.replace(/ Click or press Enter.*$/, ""), src: c.dataset.hist ? "Present-day figure: not estimated for historical years." : (c.dataset.src ?? ""), raw, live: k === "pop" && !!t.livePop };
    void import("./chiphist").then((m) => m.openChip(k as import("./chiphist").ChipKey, now)).catch(failed("This history", "chiphist"));
  };
  statsEl.addEventListener("keydown", (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>(".stat"); if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openChip(c); } });
  statsEl.addEventListener("click", (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>(".stat"); if (!c) return; e.stopPropagation(); openChip(c); });
  statsEl.addEventListener("scroll", hideTip, { passive: true });
  document.addEventListener("pointerdown", (e) => { if (!tip.hidden && !(e.target as HTMLElement).closest("#stats")) hideTip(); });
  window.addEventListener("resize", hideTip);

  initQuickbar();
  initLensPicker();

  // layers
  const groups: [string, [keyof Layers, string][]][] = [
    ["Map", [["cities", "Cities"], ["districts", "City districts (badges)"], ["wonders", "Wonders"], ["resources", "Resources"], ["infra", "Infrastructure"], ["labels", "Labels"]]],
    ["Administrative", [["admin", "District borders & names"], ["territory", "City territories"]]],
    ["Routes", [["rail", "Railways (purple: freight corridors)"], ["roads", "Highways and main roads"], ["expressway", "Expressways"], ["air", "Air routes"], ["sea", "Sea routes"]]],
    ["Nature & risk", [["rivers", "Rivers"], ["nature", "Parks & reserves"], ["peaks", "Peaks & passes"], ["hazards", "Disaster events"]]],
    ["Defence", [["defence", "Defence establishments"]]],
    ["History mode", [["empires", "Empires"], ["sites", "Historic sites"]]],
    ["Display", [["yields", "Yield pips (close zoom)"], ["units", "Animated trains, ships & planes"], ["weather", "Water shimmer & clouds"], ["grid", "Hex grid lines"]]],
  ];
  const layerNote: Partial<Record<keyof Layers, string>> = {
    air: "OpenFlights 2014 plus curated additions (curated: amber dashes, unverified)",
    sea: "coastal shipping between the major and listed ports, drawn as sea lanes (schematic, not charted shipping lanes)",
    empires: "schematic extents, not surveyed borders",
  };
  $("layers").innerHTML = `<div class="lreset"><button type="button" id="layersReset">Reset to default</button></div>` + groups.map(([g, items]) => `<h4>${g}</h4>` + items.map(([k, label]) => {
    const box = `<label><input type="checkbox" data-layer="${k}" ${app.layers[k] ? "checked" : ""}/> ${label}</label>`;
    // source notes sit behind an (i) button so the list stays clean
    return layerNote[k] ? `<div class="lrow">${box}<button type="button" class="linfo" aria-expanded="false" aria-label="About ${esc(label)}" title="${esc(layerNote[k]!)}">i</button></div><div class="lnote" hidden>${esc(layerNote[k]!)}</div>` : box;
  }).join("")).join("");
  $("layers").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".linfo"); if (!b) return;
    e.stopPropagation(); const n = b.parentElement!.nextElementSibling as HTMLElement;
    n.hidden = !n.hidden; b.setAttribute("aria-expanded", String(!n.hidden));
  });
  $("layersReset").addEventListener("click", () => { Object.assign(app.layers, DEFAULT_LAYERS); emit("layers"); });
  $("layers").addEventListener("change", (e) => { const i = e.target as HTMLInputElement; const k = i.dataset.layer as keyof Layers; if (k) { app.layers[k] = i.checked; emit("layers"); } });
  on("layers", () => $("layers").querySelectorAll<HTMLInputElement>("input[data-layer]").forEach((i) => (i.checked = !!app.layers[i.dataset.layer as keyof Layers])));
  $("btnLayers").addEventListener("click", (e) => { e.stopPropagation(); $("layers").hidden = !$("layers").hidden; $("btnLayers").setAttribute("aria-expanded", String(!$("layers").hidden)); });
  document.addEventListener("pointerdown", (e) => { if (!$("layersWrap").contains(e.target as Node) && !$("layers").contains(e.target as Node)) { $("layers").hidden = true; $("btnLayers").setAttribute("aria-expanded", "false"); } });

  $("legend").addEventListener("click", (e) => { const t = e.target as HTMLElement; if (t.closest("[data-more]") || (t.closest("h5") && matchMedia("(max-width: 900px), (max-height: 700px)").matches)) $("legend").classList.toggle("open"); });
  $("zin").onclick = z.zoomIn; $("zout").onclick = z.zoomOut; $("zhome").onclick = z.home;

  // data-as-of chip
  const v = (needle: string, fallback: string) => { const s = sourceFor(needle); const m = s?.vintage.match(/(19|20)\d\d(-\d\d)?/); return m ? m[0] : fallback; };
  $("asof").innerHTML = `<button class="asof" title="Every figure reflects its own source's vintage. Click for the full list of sources." aria-label="Data vintages: open the sources list">Data as of: Census 2011 · GSDP ${esc(v("State GSDP", "2023-24"))} · NFHS-5/6 2019-21, 2023-24 · Boundaries Nov 2026 · <u>details</u></button>`;
  on("lens", renderLegend); on("mode", renderLegend);
  renderLegend(); syncStats();
}

/** switch to a lens (or "history" mode) from anywhere */
let lensReq = 0; // the latest setLens call: a lens waiting for the detail fields gives way to any lens picked after it
export function setLens(id: string) {
  const req = ++lensReq;
  if (id === "mode:history") {
    // history is drawn on the 2D map: leave 3D first, or the timeline would sit over the 3D controls
    if (app.view3d) { void import("./view3dctl").then((m) => { m.exit3D(); if (req === lensReq) setLens(id); }); return; }
    if (app.mode !== "history") { app.mode = "history"; emit("mode"); } return;
  }
  id = resolveLensId(id);
  if (!hasLens(id)) { console.warn("unknown lens", id); return; }
  // a lens that colours by detail values (census, NFHS-5, election and layer tables) picked before they arrive switches
  // once they have (#74, #75); every other lens switches at once
  if (lensById(id).details && !detailsLoaded()) { void loadDetails().then(() => { if (req === lensReq) setLens(id); }); return; }
  if (app.mode !== "map") { app.mode = "map"; emit("mode"); }
  app.legendRange = null; app.lens = id; emit("lens");
}

// ---------------- quick bar ----------------
function initQuickbar() {
  const qb = $("quickbar");
  const render = () => {
    const hist = app.mode === "history";
    const btn = (id: string) => { const l = lensById(id); return `<button class="qbtn ${!hist && app.lens === id ? "on" : ""}" data-lens="${id}" title="${esc(l.name)}">${grad(l, "qsw")}${esc(l.short)}</button>`; };
    let h = hist ? `<button class="qbtn" data-lens="political" title="Back to the present-day map">⟵ Present day</button>` : QUICK_LENSES.map(btn).join("");
    if (!hist && !QUICK_LENSES.includes(app.lens)) h += `<span class="qsep"></span>${btn(app.lens)}`;
    h += `<button class="qbtn ${hist ? "on" : ""}" data-lens="mode:history" title="History: empires through time">⏳ History</button>`;
    h += `<button class="qbtn qmore" id="btnLenses" aria-haspopup="dialog" title="Choose from all ${LENSES.length} lenses">Lenses ▾</button>`;
    qb.innerHTML = h;
    // keep the active lens visible next to the sticky "Lenses ▾" button when the bar scrolls
    requestAnimationFrame(() => {
      const on = qb.querySelector<HTMLElement>(".qbtn.on"), more = qb.querySelector<HTMLElement>("#btnLenses"); if (!on || !more || qb.scrollWidth <= qb.clientWidth) return;
      if (getComputedStyle(more).order === "-1") { qb.scrollLeft = Math.max(0, on.offsetLeft - more.offsetWidth - 12); return; }
      const over = on.offsetLeft + on.offsetWidth - (qb.scrollLeft + qb.clientWidth - more.offsetWidth - 14);
      if (over > 0) qb.scrollLeft += over; else if (on.offsetLeft < qb.scrollLeft) qb.scrollLeft = on.offsetLeft - 6;
    });
  };
  qb.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button"); if (!b) return;
    if (b.id === "btnLenses") { openLensPicker(); return; }
    if (b.dataset.lens) setLens(b.dataset.lens);
  });
  on("lens", render); on("mode", render); render();
}
const grad = (l: LensDef, cls: string) => l.stops?.length ? `<i class="${cls}" style="background:linear-gradient(90deg,${l.stops.join(",")})"></i>` : `<i class="${cls}" style="background:#888"></i>`;

// ---------------- lens picker ----------------
const LEVEL_TAG: Record<string, string> = { base: "Base", state: "State", district: "District", overlay: "Overlay" };
export function openLensPicker() { const m = $("lensPicker"); m.hidden = false; renderPicker(); setTimeout(() => $<HTMLInputElement>("lensFilter")?.focus(), 30); }
let pickerQ = "";
function renderPicker() {
  const q = pickerQ.trim().toLowerCase();
  const match = (l: LensDef) => !q || `${l.name} ${l.short} ${l.group} ${l.id} ${l.desc ?? ""} ${l.source ?? ""} ${LEVEL_TAG[l.level]}`.toLowerCase().includes(q);
  let h = "";
  for (const g of LENS_GROUPS) {
    const ls = LENSES.filter((l) => l.group === g && match(l));
    const extra = g === "History" && (!q || "history empires timeline".includes(q)) ? `<button class="lcard ${app.mode === "history" ? "on" : ""}" data-lens="mode:history"><span class="lname">History mode</span><i class="lgrad" style="background:linear-gradient(90deg,#7a2f3a,#c4553f,#d9a33a,#3f7fb6)"></i><span class="ltags"><span class="tag">Timeline</span></span><span class="ldesc">Empires, sites and events from 2600 BCE to today.</span></button>` : "";
    if (!ls.length && !extra) continue;
    h += `<section><h3>${esc(g)} <span class="muted">${ls.length + (extra ? 1 : 0)}</span></h3><div class="lgrid">${extra}${ls.map((l) => `<button class="lcard ${app.mode === "map" && app.lens === l.id ? "on" : ""}" data-lens="${esc(l.id)}" title="${esc(l.desc ?? l.name)}"><span class="lname">${esc(l.name)}</span>${grad(l, "lgrad")}<span class="ltags"><span class="tag t-${l.level}">${LEVEL_TAG[l.level]}</span>${l.approx ? `<span class="approx">≈ approx.</span>` : ""}</span>${l.source ? `<span class="lsrc">${esc(l.source.length > 90 ? l.source.slice(0, 88) + "…" : l.source)}</span>` : ""}</button>`).join("")}</div></section>`;
  }
  $("lensBody").innerHTML = h || `<p class="muted">No lens matches “${esc(pickerQ)}”.</p>`;
}
function initLensPicker() {
  const m = $("lensPicker");
  m.innerHTML = `<div class="lp-box" role="dialog" aria-modal="true" aria-label="Choose a lens"><div class="mh"><span class="lp-title">Choose a lens</span><input id="lensFilter" type="search" placeholder="Filter ${LENSES.length} lenses…" aria-label="Filter lenses"><button class="btn round x" aria-label="Close lens picker">✕</button></div><div class="lp-body" id="lensBody"></div></div>`;
  m.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === m || t.closest(".x")) { m.hidden = true; return; }
    const b = t.closest<HTMLElement>("[data-lens]"); if (b) { setLens(b.dataset.lens!); m.hidden = true; }
  });
  $("lensFilter").addEventListener("input", (e) => { pickerQ = (e.target as HTMLInputElement).value; renderPicker(); });
  $("lensFilter").addEventListener("keydown", (e) => { if (e.key === "Enter") { const b = $("lensBody").querySelector<HTMLElement>("[data-lens]"); if (b) b.click(); } });
}

// ---------------- legend ----------------
export function renderLegend() {
  const el = $("legend");
  if (app.mode === "history") {
    el.innerHTML = `<h5>History</h5><div class="note" style="margin:0">Drag the timeline or press play. Coloured areas are schematic sketches of each empire at its peak, not surveyed borders; dashed borders fade near their rise and fall.</div>${srcCap(srcOf("History, culture"), true)}`;
    return;
  }
  const l = lensById(app.lens); const L = l.legend();
  let h = `<h5>${esc(L.title)}<button class="lmore" data-more title="Show more / less" aria-label="Toggle legend details">⋯</button></h5>`;
  if (L.years && L.years.list.length > 1) {
    const Y = L.years, i = Math.max(0, Y.list.indexOf(Y.value));
    h += `<div class="lyears"><button type="button" class="ly-step" data-d="-1" aria-label="Earlier election"${i === 0 ? " disabled" : ""}>◀</button><input id="elYear" type="range" min="0" max="${Y.list.length - 1}" step="1" value="${i}" aria-label="${esc(Y.label)}" aria-valuetext="${Y.value}"><b class="ly-val">${Y.value}</b><button type="button" class="ly-step" data-d="1" aria-label="Later election"${i === Y.list.length - 1 ? " disabled" : ""}>▶</button></div>`;
  }
  const filterable = L.kind === "ramp" && !!L.stops && !!l.cellT && !!L.at;
  if (L.kind === "ramp" && L.stops) {
    const r = app.legendRange;
    h += `<div class="ramp${filterable ? " lfilt" : ""}" style="background:linear-gradient(90deg,${L.stops.join(",")})"${filterable ? ` role="slider" tabindex="0" aria-label="Filter the map by ${esc(L.title)}: drag across the scale to keep only that range" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${r ? Math.round(r[0] * 100) : 0}" aria-valuetext="${r ? esc(L.at!(r[0]) + " to " + L.at!(r[1])) : "all values"}"` : ""}>${filterable ? `<b class="lsel"${r ? ` style="left:${r[0] * 100}%;width:${(r[1] - r[0]) * 100}%"` : " hidden"}></b>` : ""}</div><div class="rl"><span>${esc(L.min)}</span><span>${esc(L.max)}</span></div>`;
    if (filterable) h += `<div class="lfr">${r ? `Showing ${esc(L.at!(r[0]))} – ${esc(L.at!(r[1]))} <button type="button" class="lclear">Show all</button>` : `<span class="lhint">Drag across the scale to filter</span>`}</div>`;
  }
  if (L.cats?.length) h += `<div class="cats">${L.cats.map((c) => `<div class="cat" title="${esc(c.label)}"><i style="background:${c.color}"></i>${esc(c.label)}</div>`).join("")}</div>`;
  if (L.hatch) h += `<div class="note hatchnote"><i class="hatchsw"></i> ${esc(L.hatchLabel ?? "no data (newer district)")}</div>`;
  // a legend with no ramp or swatches (e.g. Political) keeps its note visible even when compact
  if (L.note) h += `<div class="note${!(L.kind === "ramp" && L.stops) && !L.cats?.length ? " hatchnote" : ""}">${esc(L.note)}</div>`;
  h += srcCap(L.source, L.approx);
  el.innerHTML = h;
  if (filterable) wireLegendFilter(el, L.at!);
  if (L.years) wireYears(el, L.years.list);
}

// election year picker: dragging recolours as you go (throttled); the legend re-renders when the drag ends
function wireYears(el: HTMLElement, list: number[]) {
  const inp = el.querySelector<HTMLInputElement>("#elYear"); if (!inp) return;
  const lab = el.querySelector<HTMLElement>(".ly-val")!;
  let raf = 0;
  const set = (y: number, final: boolean) => {
    lab.textContent = String(y); inp.setAttribute("aria-valuetext", String(y));
    if (app.elYear !== y) { app.elYear = y; if (!raf) raf = requestAnimationFrame(() => { raf = 0; emit("elYear"); }); }
    if (final) {
      // keep focus on the control that was used (a disabled step button hands it to the slider)
      const was = document.activeElement as HTMLElement | null, d = was?.classList.contains("ly-step") ? was.dataset.d : null;
      const hadFocus = !!was && el.contains(was);
      setTimeout(() => {
        renderLegend(); if (!hadFocus) return;
        const b = d ? el.querySelector<HTMLButtonElement>(`.ly-step[data-d="${d}"]`) : null;
        (b && !b.disabled ? b : el.querySelector<HTMLElement>("#elYear"))?.focus({ preventScroll: true });
      }, 0);
    }
  };
  for (const ev of ["pointerdown", "click", "wheel", "touchstart"]) inp.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  inp.addEventListener("input", () => set(list[+inp.value], false));
  inp.addEventListener("change", () => set(list[+inp.value], true));
  el.querySelectorAll<HTMLButtonElement>(".ly-step").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation(); const i = Math.max(0, Math.min(list.length - 1, +inp.value + Number(b.dataset.d))); inp.value = String(i); set(list[i], true);
  }));
}

// legend range filter (usaciv-style): drag across the ramp to keep only places in that range; hover previews a band
let lfPending: null | [number, number] | "none" = null, lfRaf = 0;
function applyRange(r: null | [number, number]) {
  lfPending = r ?? "none";
  if (lfRaf) return;
  lfRaf = requestAnimationFrame(() => { lfRaf = 0; const v = lfPending === "none" ? null : lfPending; lfPending = null; app.previewRange = v; emit("legendRange"); });
}
function wireLegendFilter(el: HTMLElement, at: (t: number) => string) {
  const ramp = el.querySelector<HTMLElement>(".ramp.lfilt")!, sel = ramp.querySelector<HTMLElement>(".lsel")!, lab = el.querySelector<HTMLElement>(".lfr")!;
  const tOf = (e: PointerEvent) => { const b = ramp.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - b.left) / Math.max(1, b.width))); };
  const show = (r: null | [number, number]) => {
    if (!r) { sel.hidden = true; return; }
    sel.hidden = false; sel.style.left = r[0] * 100 + "%"; sel.style.width = Math.max(0.5, (r[1] - r[0]) * 100) + "%";
    lab.innerHTML = `Showing ${esc(at(r[0]))} – ${esc(at(r[1]))}`;
  };
  let drag: number | null = null, moved = false;
  ramp.addEventListener("click", (e) => e.stopPropagation());
  ramp.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); ramp.setPointerCapture(e.pointerId); drag = tOf(e); moved = false; });
  ramp.addEventListener("pointermove", (e) => {
    const t = tOf(e);
    if (drag !== null) { if (Math.abs(t - drag) > 0.01) moved = true; const r: [number, number] = [Math.min(drag, t), Math.max(drag, t)]; show(r); applyRange(r); }
    else if (e.pointerType === "mouse" && !app.legendRange) { const r: [number, number] = [Math.max(0, t - 0.08), Math.min(1, t + 0.08)]; show(r); applyRange(r); }
  });
  const end = (e: PointerEvent) => {
    if (drag === null) return;
    const t = tOf(e);
    // a tap (no drag) keeps a band around the tapped value; tapping inside an active filter clears it
    let r: null | [number, number] = moved ? [Math.min(drag, t), Math.max(drag, t)] : [Math.max(0, t - 0.1), Math.min(1, t + 0.1)];
    if (!moved && app.legendRange && t >= app.legendRange[0] && t <= app.legendRange[1]) r = null;
    drag = null; app.legendRange = r; app.previewRange = null; emit("legendRange"); renderLegend();
  };
  ramp.addEventListener("pointerup", end); ramp.addEventListener("pointercancel", end);
  ramp.addEventListener("pointerleave", (e) => { if (drag === null && e.pointerType === "mouse" && !app.legendRange) { show(null); applyRange(null); lab.innerHTML = `<span class="lhint">Drag across the scale to filter</span>`; } });
  ramp.addEventListener("keydown", (e) => {
    const r = app.legendRange ?? [0, 1]; const w = r[1] - r[0];
    if (e.key === "Escape" || e.key === "Delete" || e.key === "Backspace") { app.legendRange = null; }
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { const d = e.key === "ArrowLeft" ? -0.05 : 0.05, ww = app.legendRange ? w : 0.2, lo = Math.max(0, Math.min(1 - ww, (app.legendRange ? r[0] : 0.4) + d)); app.legendRange = [lo, lo + ww]; }
    else return;
    e.preventDefault(); emit("legendRange"); renderLegend(); el.querySelector<HTMLElement>(".ramp.lfilt")?.focus();
  });
  el.querySelector(".lclear")?.addEventListener("click", (e) => { e.stopPropagation(); app.legendRange = null; emit("legendRange"); renderLegend(); });
}
