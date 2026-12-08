// Fuzzy prefix search across cities, states, wonders, sites, parks, peaks, empires.
import { app, emit, showLayerFor, type Selection } from "../state";
import { cities, states, wonders, history, nature, culture, infra, stateById, districts, military } from "../core/data";
import { INFRA_LABEL } from "../core/lore";
import { flyTo, fitScale, INDIA_BOX } from "../view";
import { worldStates } from "../core/world";
import { badgeURL, PARK_COLOR, SITE_COLOR, INFRA_COLOR, MIL_COLOR } from "../render/icons";
import { LENSES } from "../render/lens";
import { setLens } from "./hud";
import { $, esc, fmtBig } from "./hud";
import { select, setStateTab } from "./panel";

// icon: a data URL, or a function that makes one. Badge icons are made only when a result is shown: making all
// ~800 at startup froze the page for seconds in GPU-accelerated browsers (#49).
interface Item { name: string; sub: string; icon: string | (() => string); sel: Selection; rank: number; year?: number; norm: string; act?: () => void; match?: string }
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/ +/g, " "); // "new  delhi" = "new delhi" (#70)
let items: Item[] = [];
const iconMakers = new Map<string, () => string>();

/** Makes every search icon in idle time once the map is up (#49), a few per idle slot, so a later search lists results
 *  without making icons first. A search typed before this finishes makes its own icons as before. */
export function warmSearchIcons() {
  const todo = [...iconMakers.values()];
  const idle: (cb: (d: { timeRemaining(): number }) => void) => void = window.requestIdleCallback
    ? (cb) => window.requestIdleCallback(cb, { timeout: 2000 }) : (cb) => setTimeout(() => cb({ timeRemaining: () => 10 }), 50);
  const step = (d: { timeRemaining(): number }) => {
    // never while 3D is starting or open: its first frames need the main thread (and the GPU) more
    if (app.view3d || document.getElementById("btn3d")?.classList.contains("busy")) { setTimeout(() => idle(step), 1000); return; }
    // at least one per slot (the timeout can fire with no idle time left), more while the slot lasts
    do { todo.pop()?.(); } while (todo.length && d.timeRemaining() > 20);
    if (todo.length) idle(step);
  };
  if (todo.length) idle(step);
}
function build() {
  // one function per look, so warmSearchIcons can make each distinct icon once
  const ic = (n: string, c: string, sh: "circle" | "hex" | "diamond" = "circle") => {
    const key = `${n}|${c}|${sh}`;
    let f = iconMakers.get(key); if (!f) { f = () => badgeURL(n, c, 22, sh); iconMakers.set(key, f); }
    return f;
  };
  const cityIcon = ic("government", "#14213a"), stateIcon = ic("heritage", "#3f7fb6", "hex");
  // match: the text a query is scored against when it differs from the shown name ("Pune district" is found as "Pune")
  const add = (it: Omit<Item, "norm">) => items.push({ ...it, norm: norm(it.match ?? it.name) });
  for (const c of cities) add({ name: c.name, sub: `City · ${stateById.get(c.state)?.name ?? c.state} · ${fmtBig(c.population)}`, icon: cityIcon, sel: { kind: "city", id: c.id }, rank: 5 - c.tier });
  const seen = new Set<string>();
  for (const s of states) { seen.add(s.id); add({ name: s.name, sub: s.type === "ut" ? "Union territory" : "State", icon: stateIcon, sel: { kind: "state", id: s.id }, rank: 4.5 }); }
  for (const w of worldStates) if (!seen.has(w.id)) add({ name: w.name, sub: "State / UT", icon: stateIcon, sel: { kind: "state", id: w.id }, rank: 4 });
  for (const w of wonders) add({ name: w.name, sub: `Wonder · ${w.kind}`, icon: ic(w.kind, "#6a2a5a", "diamond"), sel: { kind: "wonder", id: w.id }, rank: 3.5 });
  for (const s of history.sites) { const er = history.eras.find((e) => e.id === s.era); add({ name: s.name, sub: `Historic site · ${s.period}`, icon: ic(s.kind, SITE_COLOR[s.kind] ?? "#7a5a3a"), sel: { kind: "site", id: s.id }, rank: 2, year: er ? Math.round((er.start + er.end) / 2) : undefined }); }
  for (const e of history.empires) add({ name: e.name, sub: `Empire · ${e.start < 0 ? -e.start + " BCE" : e.start}–${e.end < 0 ? -e.end + " BCE" : e.end}`, icon: ic("capital", e.color || "#7a2f3a"), sel: { kind: "empire", id: e.id }, rank: 2.5, year: Math.round((e.start + e.end) / 2) });
  for (const p of nature.parks) add({ name: p.name, sub: p.kind.replace(/-/g, " "), icon: ic(p.kind, PARK_COLOR[p.kind] ?? "#2f7a3a"), sel: { kind: "park", id: p.id }, rank: 2 });
  for (const p of nature.peaks) add({ name: p.name, sub: `Peak · ${p.elevationM.toLocaleString()} m`, icon: ic("peak", "#6e6153"), sel: { kind: "peak", id: p.name }, rank: 1.5 });
  for (const f of infra) add({ name: f.name, sub: INFRA_LABEL[f.kind] ?? f.kind, icon: ic(f.kind, INFRA_COLOR[f.kind] ?? "#556", "diamond"), sel: { kind: "infra", id: f.id }, rank: 1 });
  for (const l of culture.languages) {
    // a language opens the Language lens and the state where it has the largest share of speakers
    let best = "", bp = 0; for (const st of culture.states) for (const x of st.languagesSpoken ?? []) if (x.name === l.name && x.pct > bp) { bp = x.pct; best = st.state; }
    const lang = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='22' height='22'><rect x='3' y='3' width='16' height='16' rx='3' fill='${l.color || "#8e44ad"}' stroke='#3a2a10'/></svg>`)}`;
    add({ name: l.name, sub: `Language · ${l.family} · ${l.speakersMn} mn`, icon: lang, sel: null, rank: 3, act: () => {
      if (app.mode !== "map") { app.mode = "map"; emit("mode"); }
      setLens("language");
      if (best) { setStateTab("people"); select({ kind: "state", id: best }); }
      else { select(null); flyTo((INDIA_BOX.x0 + INDIA_BOX.x1) / 2, (INDIA_BOX.y0 + INDIA_BOX.y1) / 2, fitScale()); }
    } });
  }
  const distIcon = ic("district", "#5a4a7a", "hex");
  // "Pune district", not a second bare "Pune" under the city of the same name (the district is the whole area around it)
  for (const d of districts) add({ name: `${d.name} district`, match: d.name, sub: `District · ${stateById.get(d.state)?.name ?? d.state}${d.hq && d.hq !== d.name ? " · HQ " + d.hq : ""}${d.census2011?.population ? " · " + fmtBig(d.census2011.population) : ""}`, icon: distIcon, sel: { kind: "district", id: d.id }, rank: 3.2 });
  for (const m of military) add({ name: m.name, sub: `Defence · ${m.branch.replace(/-/g, " ")}`, icon: ic("military", MIL_COLOR[m.branch] ?? "#4b5320", "diamond"), sel: { kind: "military", id: m.id }, rank: 0.8 });
  const lensIcon = (stops?: string[]) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='22' height='22'><defs><linearGradient id='g'>${(stops ?? ["#888", "#ccc"]).map((c, i, a) => `<stop offset='${i / Math.max(1, a.length - 1)}' stop-color='${c}'/>`).join("")}</linearGradient></defs><rect x='2' y='6' width='18' height='10' rx='3' fill='url(#g)' stroke='#3a2a10'/></svg>`)}`;
  for (const l of LENSES) add({ name: l.name, sub: `Lens · ${l.group} · ${l.level}`, icon: lensIcon(l.stops), sel: null, rank: 1.8, act: () => setLens(l.id) });
  for (const p of nature.passes) add({ name: p.name, sub: `Pass · ${p.elevationM.toLocaleString()} m`, icon: ic("pass", "#8a7258"), sel: { kind: "peak", id: p.name }, rank: 1.2 });
}
/** the best matches for q among places a visitor can be from: cities, districts, states and union territories (#96) */
export function findPlaces(q: string, n = 6): { name: string; sub: string; icon: () => string; sel: Selection }[] {
  const nq = norm(q).trim(); if (!nq) return [];
  return items.filter((it) => it.sel && (it.sel.kind === "city" || it.sel.kind === "district" || it.sel.kind === "state"))
    .map((it) => ({ it, s: score(it, nq) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, n)
    .map(({ it }) => ({ name: it.name, sub: it.sub, icon: () => (typeof it.icon === "function" ? it.icon() : it.icon), sel: it.sel }));
}
function score(it: Item, q: string): number {
  const n = it.norm;
  // "pune dis…" still finds "Pune district": the shown name, typed past its own name
  if (it.match && q.length > n.length && q.startsWith(n + " ") && norm(it.name).startsWith(q)) return 90 + it.rank;
  // exact on the district's own name: above every partial match (Agra district over Agra Fort), below an exact
  // match on a shown name (the city Jaipur over Jaipur district)
  if (it.match && n === q) return 98 + it.rank * 0.1;
  if (n === q) return 100 + it.rank;
  if (n.startsWith(q)) return 80 + it.rank - n.length * 0.01;
  if (n.split(" ").some((w) => w.startsWith(q))) return 60 + it.rank;
  if (n.includes(q)) return 40 + it.rank;
  // subsequence fuzzy
  // compact subsequence fuzzy (typos / missing letters): must start a word and stay within a short span
  if (q.length < 3) return -1;
  for (let st = n.indexOf(q[0]); st >= 0; st = n.indexOf(q[0], st + 1)) {
    if (st > 0 && n[st - 1] !== " ") continue;
    let j = 1, i = st + 1; for (; i < n.length && j < q.length; i++) if (n[i] === q[j]) j++;
    if (j === q.length && i - st <= q.length + 3) return 10 + it.rank - (i - st - q.length) * 0.5;
  }
  return -1;
}
export function initSearch() {
  build();
  const inp = $<HTMLInputElement>("search"), box = $("results");
  // the longest placeholder that fits the field's text box, measured in its own font (never cut mid-word)
  const PH = ["Search cities, districts, wonders, lenses…  ( / )", "Search places, lenses…  ( / )", "Search places…", "Search India…"];
  const measure = document.createElement("canvas").getContext("2d");
  const ph = () => {
    const cs = getComputedStyle(inp), room = inp.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (!measure || !(room > 0)) { inp.placeholder = app.W <= 640 ? "Search India…" : "Search places, lenses…  ( / )"; return; }
    measure.font = cs.font;
    inp.placeholder = PH.find((t) => measure.measureText(t).width <= room) ?? PH[PH.length - 1];
  };
  ph(); window.addEventListener("resize", ph); void document.fonts?.ready.then(ph);
  let res: Item[] = [], active = 0;
  // combobox (see index.html): the list is announced as open or closed, and arrow keys announce the highlighted row
  const setOpen = (o: boolean) => { box.classList.toggle("open", o); inp.setAttribute("aria-expanded", String(o)); if (!o) inp.removeAttribute("aria-activedescendant"); };
  const mark = () => {
    box.querySelectorAll(".res[data-i]").forEach((el, i) => { el.classList.toggle("active", i === active); el.setAttribute("aria-selected", String(i === active)); });
    if (res.length) inp.setAttribute("aria-activedescendant", `res-${active}`); else inp.removeAttribute("aria-activedescendant");
  };
  const show = () => {
    const q = norm(inp.value).trim();
    if (!q) { setOpen(false); res = []; return; }
    res = items.map((it) => ({ it, s: score(it, q) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 9).map((x) => x.it);
    active = 0;
    box.innerHTML = res.length ? res.map((r, i) => `<div class="res" data-i="${i}" id="res-${i}" role="option"><img src="${typeof r.icon === "function" ? r.icon() : r.icon}" alt=""><span class="nm">${esc(r.name)}</span><span class="sub">${esc(r.sub)}</span></div>`).join("") : `<div class="res" role="option" aria-disabled="true"><span class="sub" style="margin:0">No matches</span></div>`;
    setOpen(true); mark();
  };
  const go = (r?: Item) => {
    if (!r) return; inp.value = ""; setOpen(false); inp.blur();
    if (r.act) { r.act(); return; }
    if (r.year !== undefined) { app.yearTouched = true; app.year = r.year; if (app.mode !== "history") { app.mode = "history"; emit("mode"); } emit("year"); }
    else if (r.sel && r.sel.kind !== "site" && r.sel.kind !== "empire" && app.mode === "history") { app.mode = "map"; emit("mode"); }
    showLayerFor(r.sel);
    select(r.sel);
  };
  inp.addEventListener("input", show);
  inp.addEventListener("focus", show);
  inp.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!res.length) return; active = (active + (e.key === "ArrowDown" ? 1 : res.length - 1)) % res.length; mark(); }
    else if (e.key === "Enter") { e.preventDefault(); go(res[active]); }
    else if (e.key === "Escape") { inp.value = ""; setOpen(false); inp.blur(); }
  });
  // pick on click, not pointerdown: closing the list on pointerdown let the tap's click land on whatever was under it
  // (on phones in 3D that was "Back to 2D", so the sheet showed the new place while the map dropped to 2D where it was)
  const resAt = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>(".res[data-i]");
  box.addEventListener("pointerdown", (e) => { if (resAt(e)) e.preventDefault(); }); // keep focus so blur doesn't close the list first
  box.addEventListener("click", (e) => { const el = resAt(e); if (el) { e.preventDefault(); e.stopPropagation(); go(res[+el.dataset.i!]); } });
  // close after the blur, unless the field has focus again by then (a new search typed straight after a pick: the
  // pick's own blur used to close the new list 150 ms later, which also made the CI smoke test flaky)
  inp.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== inp) setOpen(false); }, 150));
}
