// Compare two states or two cities side by side.
import { states, cities, stateById, cityById, detailsLoaded, loadDetails } from "../core/data";
import { $, esc, fmtBig } from "./hud";
import { dialogFocus } from "./a11y";

type Kind = "state" | "city";
let kind: Kind = "state", a = "", b = "";

interface Row { k: string; get: (id: string) => number | undefined; fmt: (v: number) => string; lowerBetter?: boolean }
const n = (v: number, d = 0) => v.toLocaleString("en-IN", { maximumFractionDigits: d });
const STATE_ROWS: Row[] = [
  { k: "Population", get: (id) => { const s = stateById.get(id); return s ? s.populationProj2025 || s.population : undefined; }, fmt: fmtBig },
  { k: "Area (km²)", get: (id) => stateById.get(id)?.areaKm2, fmt: (v) => n(v) },
  { k: "Density (/km²)", get: (id) => { const s = stateById.get(id); return s && s.areaKm2 ? (s.populationProj2025 || s.population) / s.areaKm2 : undefined; }, fmt: (v) => n(v) },
  { k: "GSDP (USD bn)", get: (id) => stateById.get(id)?.gsdpUsdBn, fmt: (v) => "$" + n(v, 1) },
  { k: "Per capita (USD)", get: (id) => stateById.get(id)?.perCapitaUsd, fmt: (v) => "$" + n(v) },
  { k: "Literacy (%)", get: (id) => stateById.get(id)?.literacy, fmt: (v) => n(v, 1) + "%" },
  { k: "Sex ratio", get: (id) => stateById.get(id)?.sexRatio, fmt: (v) => n(v) },
  { k: "Urban (%)", get: (id) => stateById.get(id)?.urbanPct, fmt: (v) => n(v, 1) + "%" },
  { k: "Rainfall (mm)", get: (id) => stateById.get(id)?.rainfallMm, fmt: (v) => n(v) },
  { k: "Cities on map", get: (id) => cities.filter((c) => c.state === id).length, fmt: (v) => n(v) },
];
const Y = (key: keyof (typeof cities)[number]["yields"]): Row => ({ k: key[0].toUpperCase() + key.slice(1) + " score (out of 30)", get: (id) => cityById.get(id)?.yields[key], fmt: (v) => n(v) });
const CITY_ROWS: Row[] = [
  { k: "Population (2011)", get: (id) => cityById.get(id)?.population, fmt: fmtBig },
  { k: "Population of district(s), 2011", get: (id) => cityById.get(id)?.area?.pop2011, fmt: fmtBig },
  { k: "Economy est., ₹ crore 2023-24 (state GSDP × population share)", get: (id) => cityById.get(id)?.counts?.gold ?? undefined, fmt: (v) => "₹" + n(v) },
  { k: "Districts", get: (id) => cityById.get(id)?.districts.length, fmt: (v) => n(v) },
  Y("food"), Y("production"), Y("gold"), Y("science"), Y("culture"), Y("faith"),
];

export function openCompare(k?: Kind, id?: string) {
  if (!detailsLoaded()) { void loadDetails().then(() => openCompare(k, id)); return; } // city rows read city details (#74)
  if (k) { kind = k; }
  const list = kind === "state" ? states.map((s) => [s.id, s.name]) : cities.map((c) => [c.id, c.name]);
  if (id) { a = id; if (b === a || !list.some((x) => x[0] === b)) b = list.find((x) => x[0] !== a)?.[0] ?? ""; }
  if (!list.some((x) => x[0] === a)) {
    const big = kind === "state" ? [...states].sort((x, y) => (y.populationProj2025 || y.population) - (x.populationProj2025 || x.population)).map((s) => s.id) : cities.map((c) => c.id);
    a = big[0] ?? ""; if (!b || b === a) b = big[1] ?? "";
  }
  if (!list.some((x) => x[0] === b) || b === a) b = list.find((x) => x[0] !== a)?.[0] ?? "";
  render();
  $("compare").hidden = false;
}
function render() {
  const list = (kind === "state" ? states.map((s) => [s.id, s.name]) : cities.map((c) => [c.id, c.name])).sort((x, y) => x[1].localeCompare(y[1]));
  const opts = (sel: string) => list.map(([id, nm]) => `<option value="${esc(id)}" ${id === sel ? "selected" : ""}>${esc(nm)}</option>`).join("");
  const rows = kind === "state" ? STATE_ROWS : CITY_ROWS;
  const name = (id: string) => (kind === "state" ? stateById.get(id)?.name : cityById.get(id)?.name) ?? id;
  let t = `<table class="cmp-table"><tr><th>${esc(name(a))}</th><th></th><th>${esc(name(b))}</th></tr>`;
  for (const r of rows) {
    const va = r.get(a), vb = r.get(b); if ((va === undefined || !va) && (vb === undefined || !vb)) continue;
    const m = Math.max(va ?? 0, vb ?? 0) || 1;
    const wa = va !== undefined && vb !== undefined && va > vb, wb = va !== undefined && vb !== undefined && vb > va;
    const cell = (v: number | undefined, win: boolean) => `<div class="cmp-cell"><div class="cmp-bar" style="width:${v ? Math.max(2, (v / m) * 100) : 0}%"></div><span class="${win ? "win" : ""}">${v !== undefined && v ? r.fmt(v) : "—"}</span></div>`;
    t += `<tr><td class="a">${cell(va, wa)}</td><td class="k">${esc(r.k)}</td><td class="b">${cell(vb, wb)}</td></tr>`;
  }
  t += `</table>`;
  const what = kind === "state" ? "state" : "city";
  // a re-render replaces the focused control: put keyboard focus back on the same one
  const m = $("compare"), f = document.activeElement as HTMLElement | null;
  const back = f && m.contains(f) ? (f.id ? `#${CSS.escape(f.id)}` : f.dataset.kind ? `[data-kind="${CSS.escape(f.dataset.kind)}"]` : "") : "";
  m.innerHTML = `<div class="mbox" role="dialog" aria-modal="true" aria-label="Compare two states or cities"><div class="mh">Compare <span class="mode-sw"><button data-kind="state" class="${kind === "state" ? "on" : ""}" aria-pressed="${kind === "state"}">States</button><button data-kind="city" class="${kind === "city" ? "on" : ""}" aria-pressed="${kind === "city"}">Cities</button></span><button class="btn round x" title="Close" aria-label="Close">✕</button></div>
    <div class="mb">${list.length < 2 ? `<p class="muted">Not enough data to compare yet.</p>` : `<div class="cmp-pick"><select id="cmpA" aria-label="First ${what}">${opts(a)}</select><span class="vs">vs</span><select id="cmpB" aria-label="Second ${what}">${opts(b)}</select></div>${t}`}</div></div>`;
  if (back) m.querySelector<HTMLElement>(back)?.focus();
}
export function initCompare() {
  const m = $("compare");
  m.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === m || t.closest(".x")) { m.hidden = true; return; }
    const kb = t.closest<HTMLElement>("[data-kind]"); if (kb) { kind = kb.dataset.kind as Kind; a = b = ""; openCompare(); }
  });
  m.addEventListener("change", (e) => { const s = e.target as HTMLSelectElement; if (s.id === "cmpA") a = s.value; if (s.id === "cmpB") b = s.value; render(); });
  $("btnCompare").onclick = () => openCompare();
  dialogFocus(m);
}
