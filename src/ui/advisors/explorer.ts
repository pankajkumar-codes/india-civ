// The Map-maker (Explorer): pick a level, columns, filters; view as table, bar, scatter or on the map; copy CSV.
import { esc, fmt, num } from "./format";
import { hbar, scatter, type Link } from "./charts";
import { capHtml } from "./ui";
import {
  states, cities, districts, indicators, CENSUS_FIELDS, NFHS_KEYS, NFHS_LABELS, nfhsUnit, distVal, stateName, stateShort, isApprox,
} from "./adata";
import type { Dash, Env } from "./registry";

type Level = "state" | "district" | "city";
interface Row { id: string; name: string; state: string }
interface Col { key: string; label: string; unit: string; group: string; get: (id: string) => number | undefined; lens?: string; src: string; approx?: boolean }

const STATE_FIELDS: [keyof (typeof states)[number], string, string, string?][] = [
  ["population", "Population (2011)", "persons", "population"], ["populationProj2025", "Population (2025 proj.)", "persons"], ["areaKm2", "Area", "km²"],
  ["gsdpUsdBn", "GSDP (states.json)", "USD bn", "gdp"], ["perCapitaUsd", "GSDP per person", "USD"], ["literacy", "Literacy (states.json)", "%", "literacy"],
  ["sexRatio", "Sex ratio (states.json)", "females per 1000 males"], ["rainfallMm", "Normal rainfall", "mm", "rainfall"], ["urbanPct", "Urban share (states.json)", "%"],
];

const stateMap = new Map(states.map((s) => [s.id, s]));
const distMap = new Map(districts.map((d) => [d.id, d]));
const cityMap = new Map(cities.map((c) => [c.id, c]));

function rowsFor(l: Level): Row[] {
  if (l === "state") return states.map((s) => ({ id: s.id, name: s.name, state: s.id }));
  if (l === "district") return districts.map((d) => ({ id: d.id, name: d.name, state: d.state }));
  return cities.map((c) => ({ id: c.id, name: c.name, state: c.state }));
}

const colCache = new Map<Level, Col[]>();
function colsFor(l: Level): Col[] {
  const hit = colCache.get(l);
  if (hit) return hit;
  const out: Col[] = [];
  if (l === "state") {
    for (const [k, label, unit, lens] of STATE_FIELDS) {
      out.push({ key: "s:" + String(k), label, unit, group: "State profile", lens, src: "states.json (Census 2011, MoSPI, IMD)", get: (id) => { const v = stateMap.get(id)?.[k]; return typeof v === "number" && v > 0 ? v : undefined; } });
    }
    for (const i of indicators.filter((x) => x.level === "state")) {
      out.push({ key: "i:" + i.id, label: i.label, unit: i.unit, group: "Indicators · " + i.theme, lens: "ind:" + i.id, src: `${i.source} · ${i.vintage}`, approx: isApprox(i), get: (id) => i.values[id] });
    }
  } else if (l === "district") {
    for (const f of CENSUS_FIELDS) out.push({ key: f.key, label: f.label, unit: f.unit, group: "Census 2011", lens: "dist:" + f.key, src: "Census of India 2011", get: (id) => { const d = distMap.get(id); return d ? distVal(d, f.key) : undefined; } });
    out.push({ key: "areaKm2", label: "Area", unit: "km²", group: "Census 2011", lens: "dist:areaKm2", src: "Census 2011 / state records", get: (id) => distMap.get(id)?.areaKm2 });
    for (const k of NFHS_KEYS) out.push({ key: "nfhs:" + k, label: NFHS_LABELS[k] ?? k, unit: nfhsUnit(k), group: "NFHS-5 (2019-21)", lens: "dist:nfhs:" + k, src: "NFHS-5 district fact sheets 2019-21", get: (id) => distMap.get(id)?.nfhs5?.[k] });
  } else {
    const c = (id: string) => cityMap.get(id);
    out.push({ key: "population", label: "Population (2011 UA)", unit: "persons", group: "City", src: "Census 2011 urban agglomerations", get: (id) => c(id)?.population || undefined });
    out.push({ key: "districtPop2011", label: "Population of the city's district(s), 2011", unit: "persons", group: "City", src: "Census 2011 (district tables)", get: (id) => c(id)?.area?.pop2011 });
    out.push({ key: "gsdpEst", label: "Economy of the city's district(s), est.", unit: "₹ crore", group: "City", src: "RBI state GSDP 2023-24 × Census 2011 population share", approx: true, get: (id) => c(id)?.counts?.gold ?? undefined });
    out.push({ key: "tier", label: "Tier (1 = megacity)", unit: "", group: "City", src: "indiaciv", get: (id) => c(id)?.tier });
    for (const y of ["food", "production", "gold", "science", "culture", "faith"] as const)
      out.push({ key: "y:" + y, label: `${y[0].toUpperCase() + y.slice(1)} score (out of 30)`, unit: "", group: "City scores (out of 30, log of a real count)", src: "Census 2011 workers / RBI GSDP / Overture places; rules in the Almanac", get: (id) => c(id)?.yields[y] });
  }
  colCache.set(l, out);
  return out;
}

const DEFAULTS: Record<Level, string[]> = {
  state: ["i:population_2025_proj", "i:gsdp_usd_bn", "i:nsdp_per_capita", "i:literacy_2011", "i:tfr"],
  district: ["population", "density", "literacy", "nfhs:stunted_u5_pct", "nfhs:clean_cooking_fuel_pct"],
  city: ["population", "districtPop2011", "gsdpEst", "tier"],
};

interface XState { level: Level; cols: Record<Level, string[]>; filter: string; q: string; sort: string; asc: boolean; view: "table" | "bar" | "scatter" | "map"; bar: string; x: string; y: string; r: string; topN: number; logX: boolean; logY: boolean; barAsc: boolean }
const S: XState = { level: "state", cols: { ...DEFAULTS }, filter: "", q: "", sort: "", asc: true, view: "table", bar: "", x: "", y: "", r: "", topN: 10, logX: false, logY: false, barAsc: false };

const linkFor = (l: Level, r: Row): Link => ({ hk: l, hid: r.id, sk: l, sid: r.id, label: r.name });
const label = (l: Level, r: Row) => (l === "state" ? r.name : `${r.name}, ${r.state}`);

export const explorer: Dash = (root, env: Env) => {
  const wrap = document.createElement("div");
  wrap.className = "xp";
  root.appendChild(wrap);
  wrap.innerHTML = `
    <section class="acard wide xctl">
      <div class="xrow"><div class="seg" data-x="level"><button data-v="state">States</button><button data-v="district">Districts</button><button data-v="city">Cities</button></div>
        <select data-x="filter" aria-label="Filter by state"></select></div>
      <div class="xrow"><input type="search" data-x="q" placeholder="Search by name…" aria-label="Search by name"/>
        <details class="colpick"><summary>Columns <b data-x="ncols"></b></summary><div class="cols" data-x="cols"></div></details></div>
      <div class="xrow"><div class="seg" data-x="view"><button data-v="table">Table</button><button data-v="bar">Bar</button><button data-v="scatter">Scatter</button><button data-v="map">On the map</button></div>
        <button type="button" class="lensbtn" data-x="csv">Copy CSV</button></div>
    </section>
    <div class="xview"></div>
    <section class="acard wide xcsv" hidden><header><h3>CSV</h3><p class="sub">Copy from here if the clipboard is blocked.</p></header><textarea readonly rows="8"></textarea></section>`;
  const $ = <T extends HTMLElement>(sel: string) => wrap.querySelector(sel) as T;
  const view = $(".xview");
  const fsel = $<HTMLSelectElement>('[data-x="filter"]');
  fsel.innerHTML = `<option value="">All states &amp; UTs</option>` + [...states].sort((a, b) => a.name.localeCompare(b.name)).map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
  const q = $<HTMLInputElement>('[data-x="q"]');

  const segSync = () => {
    wrap.querySelectorAll<HTMLElement>(".xctl .seg").forEach((seg) => {
      const k = seg.dataset.x as "level" | "view";
      seg.querySelectorAll<HTMLButtonElement>("button").forEach((b) => { b.type = "button"; const on = b.dataset.v === S[k]; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    });
    fsel.value = S.filter; q.value = S.q;
    fsel.disabled = S.level === "state";
  };

  function chosen(): Col[] {
    const all = colsFor(S.level);
    return S.cols[S.level].map((k) => all.find((c) => c.key === k)).filter((c): c is Col => !!c);
  }
  function filtered(): Row[] {
    const qq = S.q.trim().toLowerCase();
    let rows = rowsFor(S.level);
    if (S.filter && S.level !== "state") rows = rows.filter((r) => r.state === S.filter);
    if (qq) rows = rows.filter((r) => r.name.toLowerCase().includes(qq) || stateName(r.state).toLowerCase().includes(qq));
    const sc = colsFor(S.level).find((c) => c.key === S.sort);
    if (sc) {
      rows = [...rows].sort((a, b) => {
        const va = sc.get(a.id), vb = sc.get(b.id);
        if (va == null && vb == null) return 0; if (va == null) return 1; if (vb == null) return -1;
        return S.asc ? va - vb : vb - va;
      });
    } else rows = [...rows].sort((a, b) => a.name.localeCompare(b.name) * (S.asc ? 1 : -1));
    return rows;
  }

  function drawCols() {
    const all = colsFor(S.level), sel = new Set(S.cols[S.level]);
    const groups = [...new Set(all.map((c) => c.group))];
    $('[data-x="cols"]').innerHTML = groups.map((g) => `<fieldset><legend>${esc(g)}</legend>${all.filter((c) => c.group === g).map((c) =>
      `<label><input type="checkbox" value="${esc(c.key)}"${sel.has(c.key) ? " checked" : ""}/> ${esc(c.label)} <em>${esc(c.unit)}</em></label>`).join("")}</fieldset>`).join("") +
      `<div class="colbtns"><button type="button" data-cols="none">Clear</button><button type="button" data-cols="default">Defaults</button></div>`;
    $('[data-x="ncols"]').textContent = `(${sel.size})`;
  }

  const fmtC = (c: Col) => (v: number | undefined) => (v == null ? "—" : c.unit === "" ? num(v) : fmt(v, c.unit));

  function drawView() {
    const cols = chosen(), rows = filtered();
    const pick = (cur: string) => (cols.find((c) => c.key === cur) ? cur : cols[0]?.key ?? "");
    S.bar = pick(S.bar); S.x = pick(S.x); S.y = cols.find((c) => c.key === S.y) ? S.y : cols[1]?.key ?? S.x;
    const opt = (cur: string, none = false) => (none ? `<option value="">— none —</option>` : "") + cols.map((c) => `<option value="${esc(c.key)}"${c.key === cur ? " selected" : ""}>${esc(c.label)}</option>`).join("");
    const caps = capHtml(cols.map((c) => ({ source: c.src, approx: c.approx, note: c.label })));
    if (!cols.length) { view.innerHTML = `<section class="acard wide"><p class="hint">Choose at least one column above.</p></section>`; return; }
    const count = `<p class="hint">${rows.length} ${S.level === "state" ? "states & UTs" : S.level === "district" ? "districts" : "cities"}${S.filter && S.level !== "state" ? ` in ${esc(stateName(S.filter))}` : ""}${S.q ? ` matching “${esc(S.q)}”` : ""}</p>`;
    if (S.view === "table") {
      const MAX = 400, shown = rows.slice(0, MAX);
      const th = (key: string, lab: string, unit = "") => `<th scope="col" data-sort="${esc(key)}" class="${S.sort === key ? (S.asc ? "asc" : "desc") : ""}" tabindex="0" aria-sort="${S.sort === key ? (S.asc ? "ascending" : "descending") : "none"}">${esc(lab)}${unit ? `<em>${esc(unit)}</em>` : ""}</th>`;
      view.innerHTML = `<section class="acard wide">${count}<div class="tblwrap"><table class="xt"><thead><tr>${th("", "Name")}${S.level !== "state" ? "<th>State</th>" : ""}${cols.map((c) => th(c.key, c.label, c.unit)).join("")}</tr></thead><tbody>${shown.map((r) =>
        `<tr${attrs(linkFor(S.level, r))}><th scope="row">${esc(r.name)}</th>${S.level !== "state" ? `<td class="st">${esc(r.state)}</td>` : ""}${cols.map((c) => `<td>${esc(fmtC(c)(c.get(r.id)))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${rows.length > MAX ? `<p class="hint">Showing first ${MAX}; filter or search to narrow.</p>` : ""}${caps}</section>`;
    } else if (S.view === "bar") {
      const c = cols.find((x) => x.key === S.bar)!;
      const withV = rows.filter((r) => c.get(r.id) != null);
      const sorted = [...withV].sort((a, b) => (S.barAsc ? c.get(a.id)! - c.get(b.id)! : c.get(b.id)! - c.get(a.id)!)).slice(0, 40);
      view.innerHTML = `<section class="acard wide"><header><h3>${esc(c.label)}</h3><div class="tools"><label class="selc"><span>Column</span><select data-x="bar">${opt(S.bar)}</select></label>
        <div class="seg"><button type="button" data-ord="desc" class="${!S.barAsc ? "on" : ""}">Highest</button><button type="button" data-ord="asc" class="${S.barAsc ? "on" : ""}">Lowest</button></div></div></header>
        ${count}${hbar(sorted.map((r) => ({ label: S.level === "state" ? stateShort(r.id) : label(S.level, r), value: c.get(r.id)!, link: { ...linkFor(S.level, r), tip: `${label(S.level, r)}: ${fmtC(c)(c.get(r.id))}` } })), { title: c.label, fmt: (v) => fmtC(c)(v), rank: true, labelW: S.level === "state" ? 128 : 150 })}
        ${withV.length > 40 ? `<p class="hint">Top 40 of ${withV.length} shown.</p>` : ""}${capHtml(cols.filter((x) => x.key === S.bar).map((x) => ({ source: x.src, approx: x.approx })))}</section>`;
    } else if (S.view === "scatter") {
      const cx = cols.find((x) => x.key === S.x)!, cy = cols.find((x) => x.key === S.y) ?? cx, cr = cols.find((x) => x.key === S.r);
      const pts = rows.filter((r) => cx.get(r.id) != null && cy.get(r.id) != null);
      const rv = cr ? pts.map((p) => cr.get(p.id) ?? 0) : [];
      const rmax = Math.max(...rv, 1e-9);
      view.innerHTML = `<section class="acard wide"><header><h3>${esc(cy.label)} vs ${esc(cx.label)}</h3><div class="tools">
        <label class="selc"><span>X</span><select data-x="x">${opt(S.x)}</select></label><label class="selc"><span>Y</span><select data-x="y">${opt(S.y)}</select></label>
        <label class="selc"><span>Size</span><select data-x="r">${opt(S.r, true)}</select></label>
        <label class="chk"><input type="checkbox" data-x="logX"${S.logX ? " checked" : ""}/> log X</label><label class="chk"><input type="checkbox" data-x="logY"${S.logY ? " checked" : ""}/> log Y</label></div></header>
        ${pts.length ? scatter(pts.map((r, k) => ({ x: cx.get(r.id)!, y: cy.get(r.id)!, r: cr ? 2.5 + Math.sqrt(Math.max(0, rv[k]) / rmax) * 11 : S.level === "district" ? 3 : 4.5, label: S.level === "state" ? stateShort(r.id) : r.name, link: linkFor(S.level, r) })),
          { title: "Scatter", xLabel: cx.label, yLabel: cy.label, fx: (v) => fmtC(cx)(v), fy: (v) => fmtC(cy)(v), h: 320, labelTop: S.level === "district" ? 6 : 10, logX: S.logX, logY: S.logY }) : `<p class="hint">No rows have both values.</p>`}
        <p class="hint">${pts.length} points${cr ? `; circle area ∝ ${esc(cr.label)}` : ""}.</p>${capHtml([cx, cy, cr].filter((x): x is Col => !!x).map((x) => ({ source: x.src, approx: x.approx, note: x.label })))}</section>`;
    } else {
      view.innerHTML = `<section class="acard wide"><header><h3>Put a column on the map</h3><p class="sub">Columns with a map lens recolour the map; others light up the top places in your current list.</p>
        <div class="tools"><label class="selc"><span>Top N</span><input type="number" min="1" max="100" value="${S.topN}" data-x="topN"/></label></div></header>
        <ul class="maplist">${cols.map((c) => `<li><span>${esc(c.label)} <em>${esc(c.unit)}</em></span>${c.lens ? `<button type="button" class="lensbtn" data-lens="${esc(c.lens)}">Colour map</button>` : ""}<button type="button" class="lensbtn alt" data-top="${esc(c.key)}">Light top ${S.topN}</button></li>`).join("")}</ul>${count}${caps}</section>`;
    }
  }

  function attrs(l: Link) {
    return ` class="mk" tabindex="0" data-hk="${l.hk}" data-hid="${esc(String(l.hid))}" data-sk="${l.sk}" data-sid="${esc(String(l.sid))}" aria-label="${esc(l.label ?? "")}"`;
  }

  function csv(): string {
    const cols = chosen(), rows = filtered();
    const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
    const head = ["id", "name", ...(S.level !== "state" ? ["state"] : []), ...cols.map((c) => `${c.label}${c.unit ? ` (${c.unit})` : ""}`)];
    return [head.map(q).join(","), ...rows.map((r) => [r.id, r.name, ...(S.level !== "state" ? [r.state] : []), ...cols.map((c) => { const v = c.get(r.id); return v == null ? "" : String(v); })].map(q).join(","))].join("\n");
  }

  function all() { segSync(); drawCols(); drawView(); }

  wrap.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const segB = t.closest<HTMLButtonElement>(".xctl .seg button");
    if (segB) {
      const k = (segB.parentElement as HTMLElement).dataset.x as "level" | "view";
      if (k === "level") { S.level = segB.dataset.v as Level; S.sort = ""; S.asc = true; S.filter = S.level === "state" ? "" : S.filter; }
      else S.view = segB.dataset.v as XState["view"];
      all(); return;
    }
    const th = t.closest<HTMLElement>("th[data-sort]");
    if (th) { const k = th.dataset.sort!; if (S.sort === k) S.asc = !S.asc; else { S.sort = k; S.asc = k === ""; } drawView(); return; }
    const ord = t.closest<HTMLElement>("[data-ord]");
    if (ord) { S.barAsc = ord.dataset.ord === "asc"; drawView(); return; }
    const cb = t.closest<HTMLElement>("[data-cols]");
    if (cb) { S.cols[S.level] = cb.dataset.cols === "none" ? [] : [...DEFAULTS[S.level]]; drawCols(); drawView(); return; }
    const top = t.closest<HTMLElement>("[data-top]");
    if (top) {
      const c = colsFor(S.level).find((x) => x.key === top.dataset.top);
      if (c) {
        const ids = filtered().filter((r) => c.get(r.id) != null).sort((a, b) => c.get(b.id)! - c.get(a.id)!).slice(0, S.topN).map((r) => r.id);
        env.hooks.highlight(S.level, ids);
        wrap.dispatchEvent(new CustomEvent("adv-pin", { bubbles: true }));
      }
      return;
    }
    if (t.closest('[data-x="csv"]')) {
      const text = csv();
      const box = $(".xcsv"), ta = box.querySelector("textarea")!;
      ta.value = text;
      box.hidden = false;
      const btn = $('[data-x="csv"]');
      const done = (ok: boolean) => { btn.textContent = ok ? "Copied ✓" : "Clipboard blocked — copy below"; setTimeout(() => (btn.textContent = "Copy CSV"), 2200); if (!ok) { ta.focus(); ta.select(); } };
      try {
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
        else done(false);
      } catch { done(false); }
      return;
    }
  });
  wrap.addEventListener("keydown", (e) => {
    const th = (e.target as HTMLElement).closest<HTMLElement>("th[data-sort]");
    if (th && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); th.click(); }
  });
  wrap.addEventListener("change", (e) => {
    const t = e.target as HTMLInputElement | HTMLSelectElement;
    const k = t.dataset.x;
    if (t.closest('[data-x="cols"]') && t instanceof HTMLInputElement) {
      const set = new Set(S.cols[S.level]);
      if (t.checked) set.add(t.value); else set.delete(t.value);
      const order = colsFor(S.level).map((c) => c.key);
      S.cols[S.level] = [...set].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      $('[data-x="ncols"]').textContent = `(${set.size})`;
      drawView(); return;
    }
    if (k === "filter") { S.filter = t.value; drawView(); }
    else if (k === "bar" || k === "x" || k === "y" || k === "r") { S[k] = t.value; drawView(); }
    else if (k === "logX" || k === "logY") { S[k] = (t as HTMLInputElement).checked; drawView(); }
    else if (k === "topN") { S.topN = Math.max(1, Math.min(100, Math.round(+t.value || 10))); drawView(); }
  });
  let qt = 0;
  q.addEventListener("input", () => { clearTimeout(qt); qt = window.setTimeout(() => { S.q = q.value; drawView(); }, 120); });
  all();
};
