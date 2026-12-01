// India's GDP growth since 1950-51, annual and quarterly (#80): opened from the top bar's Gold chip.
// data/gdp.json is written by the monthly refresh (feed "mospi-gdp", refresh/fetchers/mospi_gdp.py) and is loaded
// only when the dialog first opens, so it costs nothing at startup.
import { $, esc, fmtDate } from "./hud";
import { dialogFocus } from "./a11y";
import { report } from "../core/report";

interface Year { fy: string; base: string; gdpCr: number; growth: number | null; est?: string }
interface Quarter { fy: string; q: string; months: string; gdpCr: number; growth: number | null }
interface Gdp {
  source: string; url: string; unit: string; bases: Record<string, string>;
  latestQuarter: { fy: string; q: string; months: string; growth: number };
  latestYear: { fy: string; growth: number; est: string };
  annual: Year[]; quarterly: Quarter[];
}
type GdpFile = { feed: string; fetchedAt: string; data: Gdp };

let file: GdpFile | null = null;
let loadP: Promise<void> | null = null;
const load = () => (loadP ??= import("../../data/gdp.json").then((m) => { file = m.default as unknown as GdpFile; }, (e) => {
  loadP = null; // the next open tries again
  console.warn("data load failed", "gdp", e); report("data", e, { file: "gdp" });
}));

const pct = (g: number | null) => (g === null ? "—" : `${g > 0 ? "+" : ""}${g.toFixed(1)}%`);
/** "2026-27" + "Jul–Sep" -> "Jul–Sep 2026" (Jan–Mar falls in the second calendar year of the financial year) */
const calYear = (fy: string, q: string) => (q === "Q4" ? Number(fy.slice(0, 4)) + 1 : Number(fy.slice(0, 4)));
const lakhCr = (cr: number) => (cr / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** vertical bar chart of growth rates as inline SVG; bars below zero for contractions */
function bars(rows: { label: string; tick?: string; g: number; title: string; brk?: boolean }[], o: { w: number; h: number; values?: boolean; label: string }) {
  const lo = Math.min(0, ...rows.map((r) => r.g)), hi = Math.max(0, ...rows.map((r) => r.g));
  const top = o.values ? 18 : 8, bottom = 22, left = 30, right = 4;
  const ih = o.h - top - bottom, iw = o.w - left - right, step = iw / rows.length, bw = Math.max(2, step * 0.72);
  const y = (v: number) => top + ((hi - v) / (hi - lo || 1)) * ih;
  const ticks: number[] = []; const dt = hi - lo > 20 ? 5 : 2;
  for (let v = Math.ceil(lo / dt) * dt; v <= hi; v += dt) ticks.push(v);
  const grid = ticks.map((v) => `<line x1="${left}" x2="${o.w - right}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="${v === 0 ? "zero" : "gl"}"/><text x="${left - 4}" y="${(y(v) + 3.5).toFixed(1)}" class="ax" text-anchor="end">${v}%</text>`).join("");
  const body = rows.map((r, i) => {
    const x = left + i * step + (step - bw) / 2, y0 = y(Math.max(0, r.g)), hgt = Math.max(1, Math.abs(y(r.g) - y(0)));
    const brk = r.brk ? `<line x1="${(left + i * step).toFixed(1)}" x2="${(left + i * step).toFixed(1)}" y1="${top - 6}" y2="${o.h - bottom}" class="brk"/>` : "";
    const val = o.values ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(r.g >= 0 ? y0 - 4 : y0 + hgt + 12).toFixed(1)}" class="vl" text-anchor="middle">${r.g.toFixed(1)}</text>` : "";
    const tick = r.tick ? `<text x="${(x + bw / 2).toFixed(1)}" y="${o.h - 6}" class="ax" text-anchor="middle">${esc(r.tick)}</text>` : "";
    return `${brk}<rect x="${x.toFixed(1)}" y="${y0.toFixed(1)}" width="${bw.toFixed(1)}" height="${hgt.toFixed(1)}" class="${r.g < 0 ? "neg" : "pos"}"><title>${esc(r.title)}</title></rect>${val}${tick}`;
  }).join("");
  return `<svg class="gchart" viewBox="0 0 ${o.w} ${o.h}" role="img" aria-label="${esc(o.label)}">${grid}${body}</svg>`;
}

function html(d: Gdp, fetchedAt: string, narrow: boolean, goldNote: string) {
  const W = narrow ? 360 : 640;
  const lq = d.latestQuarter, ly = d.latestYear;
  const grown = d.annual.filter((r) => r.growth !== null) as (Year & { growth: number })[];
  const last10 = grown.slice(-10), avg10 = last10.reduce((a, r) => a + r.growth, 0) / (last10.length || 1);
  const card = (label: string, val: string, sub: string) => `<div class="ncard"><b>${val}</b><span>${esc(label)}</span><i>${esc(sub)}</i></div>`;
  const q = d.quarterly.filter((r) => r.growth !== null) as (Quarter & { growth: number })[];
  const qChart = bars(q.map((r) => ({ label: `${r.q} ${r.fy}`, tick: r.q === "Q1" ? `${r.q} ${narrow ? r.fy.slice(2) : r.fy}` : narrow ? "" : r.q, g: r.growth, title: `${r.q} ${r.fy} (${r.months} ${calYear(r.fy, r.q)}): ${pct(r.growth)} over the same quarter a year earlier` })),
    { w: W, h: narrow ? 170 : 190, values: true, label: `Quarterly GDP growth, ${q[0]?.q} ${q[0]?.fy} to ${lq.q} ${lq.fy}` });
  const aChart = bars(grown.map((r, i) => ({ label: r.fy, tick: Number(r.fy.slice(0, 4)) % (narrow ? 20 : 10) === 0 ? r.fy.slice(0, 4) : "", g: r.growth, brk: i > 0 && r.base !== grown[i - 1].base,
    title: `${r.fy}: ${pct(r.growth)}${r.est ? ` (${r.est})` : ""}, at ${r.base} prices` })), { w: W, h: narrow ? 180 : 220, label: `Annual GDP growth, ${grown[0]?.fy} to ${ly.fy}` });
  const newBase = grown.find((r, i) => i > 0 && r.base !== grown[i - 1].base);
  const rows = [...d.annual].reverse().map((r) => `<tr><td>${esc(r.fy)}</td><td class="n${(r.growth ?? 0) < 0 ? " neg" : ""}">${pct(r.growth)}</td><td class="n">${lakhCr(r.gdpCr)}</td><td>${esc(r.base)}</td><td>${esc(r.est ?? "")}</td></tr>`).join("");
  const qrows = [...d.quarterly].reverse().map((r) => `<tr><td>${esc(r.q)} ${esc(r.fy)}</td><td>${esc(r.months)} ${calYear(r.fy, r.q)}</td><td class="n${(r.growth ?? 0) < 0 ? " neg" : ""}">${pct(r.growth)}</td><td class="n">${lakhCr(r.gdpCr)}</td></tr>`).join("");
  return `<div class="gcards">
      ${card("Latest quarter", pct(lq.growth), `${lq.q} ${lq.fy} (${lq.months} ${calYear(lq.fy, lq.q)}), over the same quarter a year earlier`)}
      ${card("Latest year", pct(ly.growth), `${ly.fy}${ly.est ? `, ${ly.est}` : ""}`)}
      ${card("10-year average", pct(Math.round(avg10 * 10) / 10), `yearly growth, ${last10[0]?.fy} to ${ly.fy}`)}
    </div>
    <h3>Every quarter since ${esc(q[0]?.months ?? "")} ${q[0] ? calYear(q[0].fy, q[0].q) : ""}</h3>
    <p class="muted">Real GDP growth over the same quarter a year earlier, as MoSPI reports it. Quarters run April to March (Q1 is Apr–Jun).</p>
    ${qChart}
    <h3>Every year since 1950-51</h3>
    <p class="muted">Real GDP growth over the previous financial year. Bars below the line are years the economy shrank${newBase ? `; the dashed line marks the switch to 2022-23 prices from ${esc(newBase.fy)}` : ""}.</p>
    ${aChart}
    <details class="gtable"><summary>All figures as a table</summary>
      <table class="ptable"><thead><tr><th>Quarter</th><th>Months</th><th>Growth</th><th>GDP (₹ lakh crore)</th></tr></thead><tbody>${qrows}</tbody></table>
      <table class="ptable">${newBase ? `<caption>GDP up to ${esc(grown[grown.indexOf(newBase) - 1]?.fy ?? "")} is at 2011-12 prices and from ${esc(newBase.fy)} at 2022-23 prices: the two levels cannot be compared, the growth rates can.</caption>` : ""}<thead><tr><th>Year</th><th>Growth</th><th>GDP (₹ lakh crore)</th><th>Prices of</th><th>Estimate</th></tr></thead><tbody>${rows}</tbody></table>
    </details>
    <div class="src">Source: <a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.source)}</a>. Fetched ${esc(fmtDate(fetchedAt))}, refreshed monthly.
      GDP at constant prices, so growth is real (after inflation). ${Object.values(d.bases).map((b) => esc(b)).join(". ")}. Each year uses MoSPI's latest estimate; recent years are still revised.
      ${goldNote ? `The Gold figure in the top bar is a different measure: ${esc(goldNote.replace(/^Gold: /, ""))}.` : ""}</div>`;
}

let inited = false;
function init() {
  if (inited) return; inited = true;
  const m = $("gdp");
  m.innerHTML = `<div class="mbox wide" role="dialog" aria-modal="true" aria-labelledby="gdpTitle"><div class="mh"><span id="gdpTitle">India's GDP growth</span><button class="btn round x" aria-label="Close">✕</button></div><div class="mb" id="gdpBody"></div></div>`;
  m.addEventListener("click", (e) => { const t = e.target as HTMLElement; if (t === m || t.closest(".x")) m.hidden = true; });
  dialogFocus(m);
}

/** open the GDP history dialog (Gold chip in the top bar) */
export function openGdp(goldNote = "") {
  init();
  const m = $("gdp"), body = $("gdpBody");
  if (!file) body.innerHTML = `<p class="muted">Loading GDP history…</p>`;
  m.hidden = false;
  void load().then(() => {
    if (m.hidden) return;
    body.innerHTML = file ? html(file.data, file.fetchedAt, body.clientWidth < 520, goldNote) : `<p class="muted">The GDP history could not be loaded. Close this and try again.</p>`;
  });
}
