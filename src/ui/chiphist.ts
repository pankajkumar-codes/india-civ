// Click-for-history panels for the top bar's chips (#87). Hovering a chip still shows its tooltip; clicking it (or
// Enter / Space) opens this dialog with the same figure and how it changed over the years. Gold has its own GDP dialog
// (gdp.ts) and Year opens the sources list. Each panel's data file loads only when that panel first opens.
import { $, esc, fmtBig, fmtDate } from "./hud";
import { dialogFocus } from "./a11y";
import { report } from "../core/report";
import { wonders, history } from "../core/data";

type Pt = [number, number];
interface Series { code: string; name: string; unit: string; lastUpdated?: string; points: Pt[] }
interface National { source: string; url: string; series: Record<"population" | "agri" | "ind", Series> }
interface Site { id: number; name: string; year: number; category: string; extended?: number[]; transboundary?: boolean; danger?: boolean }
interface Heritage { source: string; url: string; total: number; sites: Site[] }
interface Inst { name: string; founded: number; joined: number; state: string }
interface Institutes { source: string; revisions: Record<"iit" | "iim", { title: string; revid: number; url: string }>; iit: Inst[]; iim: Inst[] }
type File<T> = { fetchedAt: string; data: T };

export type ChipKey = "pop" | "food" | "prod" | "sci" | "cult" | "faith";
/** what the chip shows on hover: name, value, meaning and source line */
export interface ChipNow { name: string; val: string; what: string; src: string }

// one lazy loader per file: nothing is fetched until a panel that needs it opens
const loaders = {
  national: () => import("../../data/history/national.json"),
  heritage: () => import("../../data/history/heritage.json"),
  institutes: () => import("../../data/history/institutes.json"),
};
type FileKey = keyof typeof loaders;
const cache: Partial<Record<FileKey, File<unknown>>> = {};
const pending: Partial<Record<FileKey, Promise<void>>> = {};
const load = (k: FileKey) => (pending[k] ??= loaders[k]().then((m) => { cache[k] = m.default as unknown as File<unknown>; }, (e) => {
  delete pending[k]; // the next open tries again
  console.warn("data load failed", k, e); report("data", e, { file: `history/${k}` });
}));
const FILE: Record<ChipKey, FileKey | null> = { pop: "national", food: "national", prod: "national", sci: "institutes", cult: "heritage", faith: null };
const TITLE: Record<ChipKey, string> = {
  pop: "Population of India over the years", food: "Food: farm output over the years", prod: "Production: industry output over the years",
  sci: "IITs & IIMs over the years", cult: "Heritage sites over the years", faith: "Sacred sites across history",
};

const card = (label: string, val: string, sub: string) => `<div class="ncard"><b>${esc(val)}</b><span>${esc(label)}</span><i>${esc(sub)}</i></div>`;
const usd = (v: number) => "$" + fmtBig(v);
const pop = (v: number) => (v >= 1e9 ? (v / 1e9).toFixed(2) + " billion" : (v / 1e6).toFixed(0) + " million");
const pct = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}%`;
const cagr = (a: number, b: number, years: number) => (years > 0 ? (Math.pow(b / a, 1 / years) - 1) * 100 : 0);

/** vertical bars from zero, as inline SVG (same look as the GDP charts) */
function cols(rows: { tick: string; v: number; title: string; alt?: boolean }[], o: { w: number; h: number; label: string; fmt: (v: number) => string }) {
  const hi = Math.max(1, ...rows.map((r) => r.v)), top = 8, bottom = 22, left = 44, right = 4;
  const ih = o.h - top - bottom, iw = o.w - left - right, step = iw / Math.max(1, rows.length), bw = Math.max(2, step * 0.72);
  const mag = Math.pow(10, Math.floor(Math.log10(hi))), dt = [1, 2, 5, 10].map((m) => m * mag / 2).find((d) => hi / d <= 5) ?? mag;
  const y = (v: number) => top + (1 - v / hi) * ih;
  let grid = "";
  for (let v = 0; v <= hi + 1e-9; v += dt) grid += `<line x1="${left}" x2="${o.w - right}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="${v === 0 ? "zero" : "gl"}"/><text x="${left - 4}" y="${(y(v) + 3.5).toFixed(1)}" class="ax" text-anchor="end">${esc(o.fmt(v))}</text>`;
  const body = rows.map((r, i) => {
    const x = left + i * step + (step - bw) / 2, y0 = y(r.v), hgt = Math.max(r.v > 0 ? 1 : 0, y(0) - y0);
    const tick = r.tick ? `<text x="${(x + bw / 2).toFixed(1)}" y="${o.h - 6}" class="ax" text-anchor="middle">${esc(r.tick)}</text>` : "";
    return `<rect x="${x.toFixed(1)}" y="${y0.toFixed(1)}" width="${bw.toFixed(1)}" height="${hgt.toFixed(1)}" class="${r.alt ? "alt" : "pos"}"><title>${esc(r.title)}</title></rect>${tick}`;
  }).join("");
  return `<svg class="gchart" viewBox="0 0 ${o.w} ${o.h}" role="img" aria-label="${esc(o.label)}">${grid}${body}</svg>`;
}
const every = (n: number, narrow: boolean) => (y: number) => (y % (narrow ? n * 2 : n) === 0 ? String(y) : "");
const table = (head: string[], rows: string[][], caption = "") =>
  `<details class="gtable"><summary>All figures as a table</summary><table class="ptable">${caption ? `<caption>${esc(caption)}</caption>` : ""}<thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i && /^[-+$\d.,% ]+$|^\d/.test(c) ? ' class="n"' : ""}>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></details>`;
const nowCard = (n: ChipNow) => `<div class="cnow"><div><b>${esc(n.val)}</b><span>${esc(n.name)}, as the top bar shows it</span></div><p>${esc(n.what)}</p>${n.src ? `<small>${esc(n.src)}</small>` : ""}</div>`;

function series(key: "pop" | "food" | "prod", d: National, at: string, narrow: boolean, now: ChipNow) {
  const s = d.series[key === "pop" ? "population" : key === "food" ? "agri" : "ind"], p = s.points, W = narrow ? 360 : 640;
  const [y0, v0] = p[0], [yl, vl] = p[p.length - 1], ten = p.find(([y]) => y === yl - 10) ?? p[0];
  const isPop = key === "pop", fmt = isPop ? pop : usd;
  const word = isPop ? "people" : key === "food" ? "farm output" : "industry output";
  const chart = cols(p.map(([y, v]) => ({ tick: every(10, narrow)(y), v, title: `${y}: ${isPop ? pop(v) : usd(v)}` })),
    { w: W, h: narrow ? 180 : 220, label: `${s.name}, ${y0} to ${yl}`, fmt: isPop ? (v) => (v / 1e9).toFixed(1) + "B" : (v) => "$" + fmtBig(v) });
  const growth = p.slice(1).map(([y, v], i) => [y, (v / p[i][1] - 1) * 100] as Pt);
  const rows = [...p].reverse().map(([y, v]) => { const g = growth.find(([gy]) => gy === y); return [String(y), isPop ? Math.round(v).toLocaleString("en-IN") : usd(v), g ? pct(g[1]) : "—"]; });
  const note = isPop ? "" : ` These are current US dollars, so they include inflation and changes in the rupee's exchange rate; they show the size of ${word} in each year's money, not real growth.`;
  const chipDiff = isPop ? "The top bar's figure is the same World Bank series once the monthly refresh has run; until then it is the sum of the states' 2025 projections."
    : `The top bar's ${key === "food" ? "Food" : "Production"} figure is an estimate built from each state's GSDP and its ${key === "food" ? "farm" : "industry"} share, so it differs a little from this national series.`;
  return `${nowCard(now)}
    <div class="gcards">
      ${card(`${yl}`, fmt(vl), isPop ? "World Bank estimate" : "value added, current US$")}
      ${card(`${ten[0]}`, fmt(ten[1]), `${(vl / ten[1]).toFixed(1)}× since then, ${pct(cagr(ten[1], vl, yl - ten[0]))} a year`)}
      ${card(`${y0}`, fmt(v0), `${(vl / v0).toFixed(1)}× since then, ${pct(cagr(v0, vl, yl - y0))} a year`)}
    </div>
    <h3>Every year since ${y0}</h3>
    <p class="muted">${esc(s.name)} (World Bank indicator ${esc(s.code)}), ${esc(s.unit)}.${esc(note)}</p>
    ${chart}
    ${table(["Year", isPop ? "People" : "Value added", "Change on the year before"], rows)}
    <div class="src">Source: <a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.source)}</a>, indicator ${esc(s.code)}${s.lastUpdated ? `, updated by the World Bank ${esc(fmtDate(s.lastUpdated))}` : ""}. Fetched ${esc(fmtDate(at))}, refreshed monthly. The World Bank series start in 1960. ${esc(chipDiff)}</div>`;
}

/** cumulative count by year, from first year to the last */
function cumulative(years: number[], from: number, to: number) {
  const out: Pt[] = []; let n = 0;
  for (let y = from; y <= to; y++) { n += years.filter((x) => x === y).length; out.push([y, n]); }
  return out;
}

function institutes(d: Institutes, at: string, narrow: boolean, now: ChipNow) {
  const W = narrow ? 360 : 640, to = new Date().getFullYear(), from = 1950;
  const all = [...d.iit.map((r) => ({ ...r, kind: "IIT" })), ...d.iim.map((r) => ({ ...r, kind: "IIM" }))].sort((a, b) => a.joined - b.joined || a.name.localeCompare(b.name));
  const cum = cumulative(all.map((r) => r.joined), from, to), iitC = cumulative(d.iit.map((r) => r.joined), from, to);
  const chart = cols(cum.map(([y, n], i) => ({ tick: every(10, narrow)(y), v: n, title: `${y}: ${n} (${iitC[i][1]} IITs, ${n - iitC[i][1]} IIMs)` })),
    { w: W, h: narrow ? 170 : 200, label: `IITs and IIMs in India, ${from} to ${to}`, fmt: (v) => String(Math.round(v)) });
  const waves = [[1950, 1999], [2000, 2009], [2010, to]].map(([a, b]) => [a, b, all.filter((r) => r.joined >= a && r.joined <= b).length]);
  const newest = all[all.length - 1];
  const older = all.filter((r) => r.founded < r.joined);
  const rows = [...all].reverse().map((r) => [String(r.joined), r.name, r.kind, r.state, r.founded < r.joined ? String(r.founded) : ""]);
  return `${nowCard(now)}
    <div class="gcards">
      ${card("IITs", String(d.iit.length), `the first, ${d.iit[0].name}, in ${d.iit[0].joined}`)}
      ${card("IIMs", String(d.iim.length), `the first, ${d.iim[0].name}, in ${d.iim[0].joined}`)}
      ${card("Newest", newest.name.replace(/^(IIT|IIM) /, "$1 "), `${newest.kind} since ${newest.joined}`)}
    </div>
    <h3>How the count grew</h3>
    <p class="muted">Institutes counted from the year each became an IIT or IIM. ${waves.map(([a, b, n]) => `${n} joined in ${a === 2010 ? `${a} or later` : `${a}–${b === 1999 ? "1999" : b}`}`).join(", ")}.</p>
    ${chart}
    ${table(["Became IIT / IIM", "Institute", "Type", "State", "Founded earlier as another college"], rows)}
    <div class="src">Source: <a href="${esc(d.revisions.iit.url)}" target="_blank" rel="noopener">Wikipedia, ${esc(d.revisions.iit.title)}</a> and <a href="${esc(d.revisions.iim.url)}" target="_blank" rel="noopener">${esc(d.revisions.iim.title)}</a> (lists of institutes, the revisions linked). ${older.length ? `${older.map((r) => r.name).join(", ")} began as older colleges and later became ${older.every((r) => r.kind === "IIT") ? "IITs" : "IITs or IIMs"}; the chart counts them from that year.` : ""} Fetched ${esc(fmtDate(at))}.</div>`;
}

function heritage(d: Heritage, at: string, narrow: boolean, now: ChipNow) {
  const W = narrow ? 360 : 640, first = d.sites[0].year, last = Math.max(...d.sites.map((s) => s.year));
  const cum = cumulative(d.sites.map((s) => s.year), first, last);
  const chart = cols(cum.map(([y, n]) => { const added = d.sites.filter((s) => s.year === y); return { tick: every(5, narrow)(y), v: n, alt: added.length === 0, title: `${y}: ${n} in all${added.length ? `; inscribed: ${added.map((s) => s.name).join(", ")}` : ""}` }; }),
    { w: W, h: narrow ? 170 : 200, label: `UNESCO World Heritage properties in India, ${first} to ${last}`, fmt: (v) => String(Math.round(v)) });
  const by = (c: string) => d.sites.filter((s) => s.category === c).length;
  const lastSite = d.sites[d.sites.length - 1], since2010 = d.sites.filter((s) => s.year >= 2010).length;
  const rows = [...d.sites].reverse().map((s) => [String(s.year), s.name, s.category + (s.transboundary ? ", shared with other countries" : ""), s.extended?.length ? `extended ${s.extended.join(", ")}` : ""]);
  return `${nowCard(now)}
    <div class="gcards">
      ${card("Properties", String(d.total), `${by("Cultural")} cultural, ${by("Natural")} natural, ${by("Mixed")} mixed`)}
      ${card("Latest", String(lastSite.year), lastSite.name)}
      ${card("Since 2010", String(since2010), `inscribed in ${new Date().getFullYear() - 2010} years`)}
    </div>
    <h3>Inscribed year by year since ${first}</h3>
    <p class="muted">The total after each year's World Heritage Committee session. Lighter bars are years with no new Indian property.</p>
    ${chart}
    ${table(["Inscribed", "Property", "Type", "Changes"], rows)}
    <div class="src">Source: <a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.source)}</a>. Fetched ${esc(fmtDate(at))}, refreshed monthly. A property spread over several states (such as the Mountain Railways or the Western Ghats) counts once here; the map's state lens counts it in each state it touches.</div>`;
}

/** a short axis label for an era: "Early Medieval Kingdoms" -> "Early Medieval", "Mughal Empire" -> "Mughal" */
const shortEra = (n: string) => { const w = n.split(/[ &(]+/).filter(Boolean); return /^(Early|Late|Delhi)$/.test(w[0]) && w[1] ? `${w[0]} ${w[1]}` : w[0]; };

/** first year in a date text: "c. 528 BCE onward" -> -528, "1631–1648" -> 1631; null when none */
export function startYear(t?: string): number | null {
  const m = /(\d{1,4})\s*(?:st|nd|rd|th)?\s*(century)?\s*(BCE|BC)?/i.exec(t ?? ""); if (!m) return null;
  let y = Number(m[1]); if (m[2]) y = (y - 1) * 100; return m[3] ? -y : y;
}

function sacred(narrow: boolean, now: ChipNow) {
  const W = narrow ? 360 : 640;
  const items = [
    ...wonders.filter((w) => w.kind === "temple").map((w) => ({ name: w.name, when: w.year ?? "", y: startYear(w.year), what: "Temple wonder" })),
    ...history.sites.filter((s) => s.kind === "temple" || s.kind === "buddhist").map((s) => ({ name: s.name, when: s.period ?? "", y: startYear(s.period), what: s.kind === "temple" ? "Historic temple" : "Historic Buddhist site" })),
  ];
  const eras = history.eras.filter((e) => items.some((i) => i.y !== null && i.y >= e.start && i.y < e.end));
  const inEra = (e: { start: number; end: number }) => items.filter((i) => i.y !== null && i.y >= e.start && i.y < e.end).length;
  const chart = cols(eras.map((e) => ({ tick: narrow ? "" : shortEra(e.name), v: inEra(e), title: `${e.name} (${e.start < 0 ? -e.start + " BCE" : e.start}–${e.end < 0 ? -e.end + " BCE" : e.end}): ${inEra(e)}` })),
    { w: W, h: narrow ? 160 : 190, label: "Sacred sites on the map by the era they date from", fmt: (v) => String(Math.round(v)) });
  const sorted = [...items].sort((a, b) => (a.y ?? 1e9) - (b.y ?? 1e9));
  const oldest = sorted[0], undated = items.filter((i) => i.y === null).length;
  const rows = sorted.map((i) => [i.when || "date not given", i.name, i.what]);
  return `${nowCard(now)}
    <div class="gcards">
      ${card("Temple wonders", String(items.filter((i) => i.what === "Temple wonder").length), "great temples shown as wonders")}
      ${card("Historic sites", String(items.filter((i) => i.what !== "Temple wonder").length), "temple and Buddhist sites in History mode")}
      ${card("Oldest", oldest?.when ?? "", oldest?.name ?? "")}
    </div>
    <h3>By the era they date from</h3>
    <p class="muted">A count of places marked on this map, not an official statistic, so it has no year-by-year series. Each site is placed in the era its date falls in${undated ? `; ${undated === 1 ? "one site without a date is" : `${undated} sites without a date are`} left out of the chart` : ""}.${narrow ? " Tap a bar for its era." : ""}</p>
    ${chart}
    ${table(["Dates from", "Site", "Kind"], rows)}
    <div class="src">Source: this map's own wonders and History-mode sites (see Sources). It is not the same as a city's Faith score (out of 30), which counts places of worship.</div>`;
}

let inited = false;
function init() {
  if (inited) return; inited = true;
  const m = $("chipHist");
  m.innerHTML = `<div class="mbox wide" role="dialog" aria-modal="true" aria-labelledby="chipHistTitle"><div class="mh"><span id="chipHistTitle"></span><button class="btn round x" aria-label="Close">✕</button></div><div class="mb" id="chipHistBody"></div></div>`;
  m.addEventListener("click", (e) => { const t = e.target as HTMLElement; if (t === m || t.closest(".x")) m.hidden = true; });
  dialogFocus(m);
}

let openReq = 0;
/** open a chip's history panel (top bar click or Enter) */
export function openChip(key: ChipKey, now: ChipNow) {
  init();
  const req = ++openReq, m = $("chipHist"), body = $("chipHistBody"), fk = FILE[key];
  $("chipHistTitle").textContent = TITLE[key];
  body.innerHTML = fk && !cache[fk] ? `${nowCard(now)}<p class="muted">Loading the history…</p>` : "";
  m.hidden = false;
  const render = () => {
    if (m.hidden || req !== openReq) return;
    const narrow = body.clientWidth < 520, f = fk ? cache[fk] : null;
    if (fk && !f) { body.innerHTML = `${nowCard(now)}<p class="muted">The history could not be loaded. Close this and try again.</p>`; return; }
    body.innerHTML = key === "faith" ? sacred(narrow, now)
      : key === "sci" ? institutes(f!.data as Institutes, f!.fetchedAt, narrow, now)
      : key === "cult" ? heritage(f!.data as Heritage, f!.fetchedAt, narrow, now)
      : series(key, f!.data as National, f!.fetchedAt, narrow, now);
  };
  if (fk) void load(fk).then(render); else render();
}
