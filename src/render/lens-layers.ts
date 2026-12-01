// Lenses for the data layers: Lok Sabha 2024, monsoon departure, PM2.5, crop production, mother tongue, digital inclusion.
// Kept apart from lens.ts so the core registry stays readable; lens.ts appends layerLenses() to LENSES.
import { sourceFor } from "../core/data";
import { stateIdx, districtIdx, worldDistricts, worldStates } from "../core/world";
import { pcIdx, pcs, hasPcs, parties, seatsBy, monsoonAt, monsoonInfo, monsoonState, pm25At, pm25Info, cropsAt, cropsInfo, motherTongueAt, mtLangs, digitalState, groundwaterAt, groundwaterState, groundwaterInfo, gwCategory, migrationAt, migrationState, migrationInfo } from "../core/layers";
import { ehParties, ehInfo, lsAt, lsYears, aeYears, snapYear, lsState, aeAsOf, pcResult } from "../core/elhist";
import { app } from "../state";
import { ramp, hexToRgb, mix, type RGB } from "./palette";
import type { LensDef, Legend } from "./lens";

const NODATA: RGB = [150, 145, 135];
const fmtN = (v: number, d = 0) => v.toLocaleString("en-IN", { maximumFractionDigits: d });
const srcOf = (...n: string[]) => { const s = sourceFor(...n); return s ? `${s.source} · ${s.vintage}${s.license ? ` · ${s.license}` : ""}` : undefined; };
const wid = (i: number) => { const k = districtIdx[i]; return k ? worldDistricts[k - 1]?.id ?? "" : ""; };
const sid = (k: number) => worldStates[k - 1]?.id ?? "";
const fmtT = (t: number) => (t >= 1e6 ? `${fmtN(t / 1e6, 2)} Mt` : t >= 1e3 ? `${fmtN(t / 1e3, 1)} kt` : `${fmtN(t)} t`);

// ---- Lok Sabha 2024 ----
const OTHERS = "#a89f91";
const partyColor = (k: number) => hexToRgb(parties[k]?.color ?? OTHERS);
const partyName = (k: number | null) => (k === null || k === undefined ? "—" : parties[k]?.short ?? "?");
function pcLabel(i: number) {
  if (!pcs.length) return stateIdx[i] ? "no data" : ""; // the results failed to load
  const k = pcIdx[i]; if (k < 0) return stateIdx[i] ? "no constituency outline (Assam 2023 delimitation)" : "";
  const p = pcs[k];
  if (p.unopposed) return `${p.name}: ${p.winner} (${partyName(p.party)}), elected unopposed`;
  return `${p.name}: ${p.winner} (${partyName(p.party)}) ${p.share ?? "?"}% · margin ${p.margin !== null ? fmtN(p.margin) : "?"} votes (${p.marginPct ?? "?"} pts)${p.approx ? " · old outline" : ""}`;
}
function partyLegend(title: string, src?: string): Legend {
  const top = parties.filter((p) => p.seats > 0).slice(0, 12);
  const rest = parties.filter((p) => p.seats > 0).slice(12).reduce((a, p) => a + p.seats, 0);
  return {
    title, kind: "cats", source: src, hatch: true, hatchLabel: pcs.length ? "no constituency outline (Assam, 2023 delimitation)" : "no data (the results could not be loaded)",
    cats: [...top.map((p) => ({ color: p.color, label: `${p.short} ${p.seats}` })), ...(rest ? [{ color: OTHERS, label: `Others ${rest}` }] : [])],
    note: "Winning party per constituency, ECI results declared 4 Jun 2024 (seats won shown). Assam and J&K use pre-2022/23 outlines where the name survives; hatched = no outline.",
  };
}

// ---- IMD rainfall categories (IMD's own classification, as given in the report) ----
const RAIN_CATS: { code: string; color: string; label: string }[] = [
  { code: "NR", color: "#7a3b12", label: "No rain" }, { code: "LD", color: "#b8682a", label: "Large deficient" }, { code: "D", color: "#e3b26a", label: "Deficient" },
  { code: "N", color: "#e9e4cf", label: "Normal" }, { code: "E", color: "#6fb0c9", label: "Excess" }, { code: "LE", color: "#1f5f99", label: "Large excess" },
];
const rainCat = (code: string) => RAIN_CATS.find((c) => c.code === code);

// ---- mother tongue colours: fixed hues for the most common, hashed for the rest ----
const MT_COLORS = ["#e67e22", "#16a085", "#c0392b", "#2980b9", "#8e44ad", "#58b947", "#e84393", "#c9a227", "#1abc9c", "#6c5ce7", "#8d5524", "#00838f", "#5d6d7e", "#b5651d", "#d98880", "#7d6608", "#a93226", "#f0a35e", "#566573", "#48c9b0"];
const mtColor = (lang: string) => { const i = mtLangs.indexOf(lang); return MT_COLORS[i >= 0 && i < MT_COLORS.length ? i : Math.abs([...lang].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % MT_COLORS.length]; };

const SEQ = {
  smog: ["#f4f1de", "#e9c46a", "#e07a3f", "#b23a3a", "#5e1f3a"],
  grain: ["#f3efd9", "#d9cf8a", "#a8b04e", "#5f8a3a", "#2c5a2a"],
  digital: ["#efe9f4", "#c6b3dd", "#9478c0", "#5e4b9e", "#2f2766"],
  margin: ["#f6f1e3", "#d8c9a3", "#a99a73", "#6f6650", "#3b3830"],
  gap: ["#f6eee3", "#e8c49e", "#d18a5c", "#a8552f", "#6b2a17"],
  move: ["#f2efe6", "#c9d9c2", "#86b39a", "#3f8476", "#1d4b55"],
};
// CGWB stage-of-extraction categories (safe <= 70%, semi-critical 70-90%, critical 90-100%, over-exploited > 100%)
const GW_CATS = [
  { max: 70, color: "#4f8fc0", label: "Safe (up to 70%)" }, { max: 90, color: "#f0c75e", label: "Semi-critical (70-90%)" },
  { max: 100, color: "#e07a3f", label: "Critical (90-100%)" }, { max: Infinity, color: "#9b2226", label: "Over-exploited (over 100%)" },
];
const gwColor = (v: number) => hexToRgb((GW_CATS.find((c) => v <= c.max) ?? GW_CATS[3]).color);

/** generic numeric lens over districts (by id) with fixed or data-driven range */
function distNum(o: { id: string; name: string; short: string; group: LensDef["group"]; desc: string; source?: string; stops: string[]; get: (id: string) => number | undefined; fmt: (v: number) => string; scale?: "lin" | "sqrt"; note?: string; range?: [number, number]; hatchLabel?: string }): LensDef {
  let R: [number, number] | null = o.range ?? null;
  const rng = () => {
    if (!R) {
      const vs: number[] = []; for (const w of worldDistricts) { const v = o.get(w.id); if (v !== undefined && isFinite(v)) vs.push(v); }
      vs.sort((a, b) => a - b); const q = (p: number) => vs[Math.round(p * (vs.length - 1))] ?? 0;
      R = vs.length > 40 ? [q(0.02), q(0.98)] : [vs[0] ?? 0, vs[vs.length - 1] ?? 1];
    }
    return R;
  };
  const norm = (v: number) => { const [a, b] = rng(); const f = o.scale === "sqrt" ? Math.sqrt : (x: number) => x; return Math.max(0, Math.min(1, (f(Math.max(0, v)) - f(Math.max(0, a))) / (f(b) - f(Math.max(0, a)) || 1))); };
  return {
    id: o.id, name: o.name, short: o.short, group: o.group, level: "district", stops: o.stops, source: o.source, desc: o.desc,
    cellColor: (i) => { if (!stateIdx[i]) return undefined; const v = o.get(wid(i)); return v === undefined ? null : ramp(o.stops, norm(v)); },
    cellValue: (i) => { const v = o.get(wid(i)); return v === undefined ? "no data" : o.fmt(v); },
    cellT: (i) => { if (!stateIdx[i]) return undefined; const v = o.get(wid(i)); return v === undefined ? undefined : norm(v); },
    legend: () => { const [a, b] = rng(); const inv = (t: number) => o.scale === "sqrt" ? (Math.sqrt(Math.max(0, a)) + t * (Math.sqrt(b) - Math.sqrt(Math.max(0, a)))) ** 2 : a + t * (b - a); return { title: o.name, kind: "ramp", stops: o.stops, min: o.fmt(a), max: o.fmt(b), source: o.source, hatch: true, hatchLabel: o.hatchLabel ?? "no data", note: o.note, at: (t) => o.fmt(inv(t)) }; },
  };
}
function stateNum(o: { id: string; name: string; short: string; group: LensDef["group"]; desc: string; source?: string; stops: string[]; get: (st: string) => number | undefined; fmt: (v: number) => string; note?: string }): LensDef {
  let R: [number, number] | null = null;
  const rng = () => {
    if (!R) { const v = worldStates.map((w) => o.get(w.id)).filter((v): v is number => v !== undefined && isFinite(v)); R = v.length ? [Math.min(...v), Math.max(...v)] : [0, 1]; }
    return R;
  };
  return {
    id: o.id, name: o.name, short: o.short, group: o.group, level: "state", stops: o.stops, source: o.source, desc: o.desc,
    stateColor: (k) => { const v = o.get(sid(k)); if (v === undefined) return NODATA; const [a, b] = rng(); return ramp(o.stops, (v - a) / (b - a || 1)); },
    value: (k) => { const v = o.get(sid(k)); return v === undefined ? "no data" : o.fmt(v); },
    cellT: (i) => { const k = stateIdx[i]; if (!k) return undefined; const v = o.get(sid(k)); if (v === undefined) return undefined; const [a, b] = rng(); return (v - a) / (b - a || 1); },
    legend: () => { const [a, b] = rng(); return { title: o.name, kind: "ramp", stops: o.stops, min: o.fmt(a), max: o.fmt(b), source: o.source, note: o.note, at: (t) => o.fmt(a + t * (b - a)) }; },
  };
}

// ---- election history (every Lok Sabha and state assembly since 1951) ----
const ehColor = (k: number) => hexToRgb(ehParties[k]?.color ?? OTHERS);
const ehCode = (k: number) => ehParties[k]?.code ?? "?";
const pct = (v: number | null) => (v === null ? "" : ` ${fmtN(v, 1)}%`);
const rowsText = (rows: [number, number, number | null][], seats: number | null, max = 4) => {
  const won = rows.filter((r) => r[1] > 0);
  const s = won.slice(0, max).map((r) => `${ehCode(r[0])} ${r[1]}`).join(", ");
  return (s || "no seats recorded") + (won.length > max ? ", others" : "") + (seats ? ` (of ${seats})` : "");
};
const STATE_TINT: RGB = [240, 236, 226];
const alsoText = (also: string[]) => (also.length ? `; this area also voted in ${also.join(", ")}` : "");
function electionHistoryLenses(src?: string): LensDef[] {
  const out: LensDef[] = [];
  const cur = () => lsAt(app.elYear)!;
  const lsCell = (i: number): { color: RGB; text: string } | null => {
    const k = stateIdx[i]; if (!k) return null;
    const e = cur(), st = sid(k), pc = pcIdx[i];
    if (e.y === 2024 && pc >= 0 && pcs[pc]) { const p = pcs[pc]; return { color: partyColor(p.party), text: `${e.y} · ` + pcLabel(i) }; }
    const r = pc >= 0 ? pcResult(e.y, pc) : null;
    if (r && pcs[pc]) return { color: ehColor(r[0]), text: `${e.y} · ${pcs[pc].name}: ${r[1]} (${ehCode(r[0])})${pct(r[2])}${r[3] !== null ? ` · margin ${fmtN(r[3], 1)} pts` : ""}` };
    const u = lsState(st, e); if (!u || !u.rows.length) return null;
    const top = u.rows[0];
    const seatLevel = e.y >= 2009;
    return { color: seatLevel ? mix(ehColor(top[0]), STATE_TINT, 0.3) : ehColor(top[0]), text: `${e.y} · ${u.unit}${u.unit === worldStates[k - 1]?.name ? "" : " (state as it was then)"}: ${rowsText(u.rows, u.seats)}${alsoText(u.also)}${seatLevel ? " · state total (constituencies redrawn since)" : ""}` };
  };
  out.push({
    id: "elhist:ls", name: "Lok Sabha 1951–2024: winning party", short: "Lok Sabha by year", group: "Elections", level: "district", source: src,
    desc: "Every general election since 1951. 2009–2024: the party that won each constituency (today's outlines, 2008 delimitation). 1951–2004: the party with the most seats in each state as it was then.",
    stops: ehParties.slice(0, 5).map((p) => p.color),
    cellColor: (i) => { if (!stateIdx[i]) return undefined; return lsCell(i)?.color ?? null; },
    cellValue: (i) => lsCell(i)?.text ?? "no result",
    legend: () => {
      const e = cur();
      const won = e.nat.filter((r) => r[1] > 0);
      const rest = won.slice(12).reduce((a, r) => a + r[1], 0);
      return {
        title: `Lok Sabha ${e.y}: winning party`, kind: "cats", source: src, hatch: true, hatchLabel: "no result for this area in this election",
        years: { list: lsYears, value: e.y, label: "Lok Sabha election" },
        cats: [...won.slice(0, 12).map((r) => ({ color: ehParties[r[0]]?.color ?? OTHERS, label: `${ehCode(r[0])} ${r[1]}` })), ...(rest ? [{ color: OTHERS, label: `Others ${rest}` }] : [])],
        note: `${ordinal(e.n)} Lok Sabha, ${e.seats} seats${e.turnout !== null ? `, turnout ${fmtN(e.turnout, 1)}%` : ""}. ` + (e.y >= 2009
          ? "Each constituency coloured by its winner; Assam and J&K (redrawn 2022-23) show the state's largest party, paler."
          : "Constituency maps from before 2008 are not available, so each state as it was then shows its largest party (most seats)."),
      };
    },
  });
  const aeCur = () => snapYear(aeYears, app.elYear);
  const aeOf = (k: number) => aeAsOf(sid(k), aeCur());
  out.push({
    id: "elhist:ae", name: "State assemblies 1951–2026: largest party", short: "Assemblies by year", group: "Elections", level: "state", source: src,
    desc: "Largest party (most seats) in each state's most recent assembly election held by the chosen year, from the first elections in 1951-52. Former states are drawn on the states they became.",
    stops: ehParties.slice(0, 5).map((p) => p.color),
    stateColor: (k) => { const a = aeOf(k); const top = a?.e[3][0]; return top && top[1] > 0 ? ehColor(top[0]) : NODATA; },
    value: (k) => {
      if (!aeYears.length) return "no data"; // the results failed to load
      const a = aeOf(k); if (!a) return "no assembly by then";
      const [y, seats, to, rows, note] = a.e;
      if (!rows.length) return `${a.unit} ${y}: ${note || "no results"}${alsoText(a.also)}`;
      return `${a.unit} ${y}: ${rowsText(rows, seats)}${to !== null ? ` · turnout ${fmtN(to, 1)}%` : ""}${note ? ` · ${note}` : ""}${alsoText(a.also)}`;
    },
    label: (k) => { const a = aeOf(k); const top = a?.e[3][0]; return a && top ? `${ehCode(top[0])} ${top[1]}/${a.e[1]} · ${a.e[0]}` : ""; },
    legend: () => {
      const y = aeCur(), n = new Map<number, number>();
      for (let k = 1; k <= worldStates.length; k++) { const top = aeOf(k)?.e[3][0]; if (top && top[1] > 0) n.set(top[0], (n.get(top[0]) ?? 0) + 1); }
      const cats = [...n].sort((a, b) => b[1] - a[1]);
      return {
        title: aeYears.length ? `State assemblies as of ${y}: largest party` : "State assemblies: no data (the results could not be loaded)", kind: "cats", source: src,
        years: { list: aeYears, value: y, label: "As of year" },
        cats: cats.slice(0, 14).map(([p, c]) => ({ color: ehParties[p]?.color ?? OTHERS, label: `${ehCode(p)} ${c} state${c > 1 ? "s" : ""}` })),
        note: "Each state's latest assembly election held on or before this year. Largest party = most seats, not necessarily the party that formed the government. Grey = no elected assembly then, or ECI's report is a scanned document" + (ehInfo?.noData.length ? ` (${ehInfo.noData.join(", ")})` : "") + ".",
      };
    },
  });
  return out;
}
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

export function layerLenses(): LensDef[] {
  const L: LensDef[] = [];
  const SRC = {
    ls: srcOf("Lok Sabha 2024 results"), pcb: srcOf("Lok Sabha constituency boundaries"), rain: srcOf("Monsoon rainfall departure"),
    gw: srcOf("Groundwater: stage of extraction"), mig: srcOf("Migration (layers.json"),
    pm: srcOf("Air quality: PM2.5"), crops: srcOf("Crop production by district"), mt: srcOf("Mother tongue by district"), dig: srcOf("Digital inclusion by state"),
  };
  if (hasPcs) {
    const lsSrc = [SRC.ls, SRC.pcb].filter(Boolean).join(" | ");
    L.push({
      id: "ls2024", name: "Lok Sabha 2024: winning party", short: "Lok Sabha 2024", group: "Elections", level: "district", source: lsSrc,
      desc: "Party that won each of the 543 parliamentary constituencies in the 2024 general election (ECI results). Hexes are assigned to constituency outlines.",
      stops: parties.slice(0, 5).map((p) => p.color),
      cellColor: (i) => { if (!stateIdx[i]) return undefined; const k = pcIdx[i]; if (k < 0) return null; const c = partyColor(pcs[k].party); return pcs[k].approx ? mix(c, [240, 236, 226], 0.25) : c; },
      cellValue: pcLabel,
      legend: () => partyLegend("Lok Sabha 2024: winning party", lsSrc),
    });
    L.push({
      id: "ls2024:margin", name: "Lok Sabha 2024: winning margin", short: "LS 2024 margin", group: "Elections", level: "district", source: lsSrc,
      desc: "Winner's lead over the runner-up, in percentage points of all votes cast in the constituency (2024).",
      stops: SEQ.margin,
      cellColor: (i) => { if (!stateIdx[i]) return undefined; const k = pcIdx[i]; if (k < 0) return null; const m = pcs[k].marginPct; return m === null ? null : ramp(SEQ.margin, Math.min(1, Math.sqrt(m / 50))); },
      cellValue: pcLabel,
      legend: () => ({ title: "Winning margin (2024)", kind: "ramp", stops: SEQ.margin, min: "0 pts", max: "50+ pts", source: lsSrc, hatch: true, hatchLabel: "no outline / elected unopposed", note: "Lead over runner-up as % of all votes; square-root scale. Surat (unopposed) and unmatched outlines are hatched." }),
    });
    const stTop = (st: string) => seatsBy(st)[0];
    L.push({
      id: "ls2024:state", name: "Lok Sabha 2024: largest party by state", short: "LS 2024 by state", group: "Elections", level: "state", source: SRC.ls,
      desc: "Party with the most Lok Sabha seats won in each state or UT in 2024 (ties: the party listed first by national seat count).",
      stops: parties.slice(0, 5).map((p) => p.color),
      stateColor: (k) => { const t = stTop(sid(k)); return t ? partyColor(t.party) : NODATA; },
      value: (k) => { const st = sid(k); const all = seatsBy(st); const n = all.reduce((a, x) => a + x.seats, 0); return all.length ? all.map((x) => `${partyName(x.party)} ${x.seats}`).join(", ") + ` (of ${n})` : "no data"; },
      legend: () => ({ ...partyLegend("Largest party by state (2024)", SRC.ls), hatch: false, note: "Colour = party with most seats in the state; hover a state for its full seat count." }),
    });
  }
  if (ehInfo && lsYears.length) L.push(...electionHistoryLenses(srcOf("Election history")));
  if (monsoonInfo) {
    const name = `Monsoon ${monsoonInfo.season}: rainfall vs normal`;
    const note = `IMD season to date ${monsoonInfo.start} to ${monsoonInfo.end}; categories are IMD's (departure from the long-period average). Districts formed recently show their parent district's figure.`;
    L.push({
      id: "monsoon", name, short: `Monsoon ${monsoonInfo.season}`, group: "Land", level: "district", source: SRC.rain,
      desc: "Southwest-monsoon rainfall in each district compared with its normal, in IMD's categories (deficient, normal, excess). Updated monthly.",
      stops: RAIN_CATS.map((c) => c.color),
      cellColor: (i) => { if (!stateIdx[i]) return undefined; const r = monsoonAt(wid(i)); const c = r ? rainCat(r.v[3]) : undefined; return c ? hexToRgb(c.color) : null; },
      cellValue: (i) => { const r = monsoonAt(wid(i)); if (!r) return "no data"; const [a, n, d, c] = r.v; return `${d > 0 ? "+" : ""}${d}% ${rainCat(c)?.label.toLowerCase() ?? ""} (${fmtN(a)} mm vs normal ${fmtN(n)} mm)${r.from ? " · parent district" : ""}`; },
      legend: () => ({ title: name, kind: "cats", cats: RAIN_CATS.map((c) => ({ color: c.color, label: c.label })), source: SRC.rain, note, hatch: true, hatchLabel: "no IMD figure" }),
    });
    L.push(stateNum({ id: "monsoon:state", name: `Monsoon ${monsoonInfo.season}: state rainfall vs normal`, short: `Monsoon ${monsoonInfo.season} (state)`, group: "Land", source: SRC.rain,
      desc: "IMD state-level season-to-date departure from normal (states IMD reports separately).", stops: ["#7a3b12", "#e3b26a", "#e9e4cf", "#6fb0c9", "#1f5f99"],
      get: (st) => monsoonState(st)?.[2], fmt: (v) => `${v > 0 ? "+" : ""}${fmtN(v)}%`, note: "Grey = IMD gives no separate state figure (e.g. states reported only as meteorological subdivisions)." }));
  }
  if (pm25Info) {
    L.push(distNum({ id: "pm25", name: `PM2.5, annual mean ${pm25Info.year}`, short: "PM2.5", group: "Health", source: SRC.pm, stops: SEQ.smog, get: pm25At, fmt: (v) => `${fmtN(v, 1)} µg/m³`,
      desc: "Fine particulate matter, satellite-derived annual average (ACAG/WashU SatPM V6.GL.03), averaged over each district's map hexes.",
      note: `Satellite + model + monitor fusion, ${pm25Info.year}; area mean, not population-weighted.` }));
  }
  if (cropsInfo) {
    const cy = cropsInfo.year;
    const crop = (key: "foodgrain" | "rice" | "wheat", label: string, short: string) => distNum({ id: "crops:" + key, name: `${label} production ${cy}`, short, group: "Land", source: SRC.crops,
      stops: SEQ.grain, get: (id) => { const c = cropsAt(id); return c && c[key] > 0 ? c[key] : undefined; }, fmt: fmtT, scale: "sqrt",
      desc: `${label} produced in each district, agricultural year ${cy} (DES Area-Production-Yield statistics), all seasons.`,
      note: "Tonnes; districts formed after 2022-23 are included in their parent district's figure.", hatchLabel: "no DES figure (e.g. district formed after 2022-23)" });
    L.push(crop("foodgrain", "Foodgrain", "Foodgrains"), crop("rice", "Rice", "Rice tonnes"), crop("wheat", "Wheat", "Wheat tonnes"));
  }
  if (mtLangs.length) {
    L.push({
      id: "mothertongue", name: "Largest mother tongue by district (2011)", short: "Mother tongue", group: "Faith & culture", level: "district", source: SRC.mt,
      desc: "The mother tongue with the most speakers in each district (Census 2011 C-16); deeper shade = larger share.",
      stops: MT_COLORS.slice(0, 5),
      cellColor: (i) => { if (!stateIdx[i]) return undefined; const m = motherTongueAt(wid(i)); if (!m) return null; return mix([245, 240, 228], hexToRgb(mtColor(m.top)), 0.35 + 0.65 * Math.min(1, Math.max(0, (m.share - 30) / 60))); },
      cellValue: (i) => { const m = motherTongueAt(wid(i)); return m ? `${m.top} ${fmtN(m.share, 1)}%${m.second ? `, ${m.second} ${fmtN(m.share2, 1)}%` : ""}${m.from ? " (2011 parent district)" : ""}` : "no data"; },
      legend: () => ({ title: "Largest mother tongue (2011)", kind: "cats", cats: mtLangs.slice(0, 20).map((l) => ({ label: l, color: mtColor(l) })), source: SRC.mt, hatch: true, hatchLabel: "no data",
        note: "C-16 mother tongues (e.g. Bhojpuri is listed separately from Hindi). Deeper shade = larger share. Post-2011 districts show their parent." }),
    });
  }
  if (groundwaterInfo) {
    const gy = groundwaterInfo.year, name = `Groundwater use ${gy}: stage of extraction`;
    const note = `CGWB assessment as in ${gy}: yearly groundwater extraction as a share of the yearly extractable resource. Categories are CGWB's (applied by CGWB to blocks; here to district totals). Hatched = no district figure (e.g. hill districts CGWB does not assess).`;
    const gwCats = GW_CATS.map((c) => ({ color: c.color, label: c.label }));
    L.push({
      id: "groundwater", name, short: `Groundwater ${gy}`, group: "Land", level: "district", source: SRC.gw,
      desc: "How much of each district's renewable groundwater is pumped out each year (Central Ground Water Board). Over 100% means wells draw more than rain and rivers put back.",
      stops: GW_CATS.map((c) => c.color),
      cellColor: (i) => { if (!stateIdx[i]) return undefined; const r = groundwaterAt(wid(i)); return r ? gwColor(r.v) : null; },
      cellValue: (i) => { const r = groundwaterAt(wid(i)); return r ? `${fmtN(r.v, 1)}% extracted (${gwCategory(r.v)})${r.from ? " · parent district" : ""}` : "no CGWB district figure"; },
      legend: () => ({ title: name, kind: "cats", cats: gwCats, source: SRC.gw, note, hatch: true, hatchLabel: "no district figure" }),
    });
    L.push({
      id: "groundwater:state", name: `Groundwater use ${gy} by state`, short: `Groundwater ${gy} (state)`, group: "Land", level: "state", source: SRC.gw,
      desc: "State-wide stage of groundwater extraction (CGWB): extraction as a share of the extractable resource.",
      stops: GW_CATS.map((c) => c.color),
      stateColor: (k) => { const v = groundwaterState(sid(k)); return v === undefined ? NODATA : gwColor(v); },
      value: (k) => { const v = groundwaterState(sid(k)); return v === undefined ? "no data" : `${fmtN(v, 1)}% extracted (${gwCategory(v)})`; },
      legend: () => ({ title: `Groundwater use ${gy} by state`, kind: "cats", cats: gwCats, source: SRC.gw, note }),
    });
  }
  if (migrationInfo) {
    const my = migrationInfo.year, chk = migrationInfo.check;
    const mig = (k: 0 | 1, id: string, name: string, short: string, desc: string) => {
      L.push(distNum({ id, name, short, group: "People", source: SRC.mig, stops: SEQ.move, get: (d) => migrationAt(d)?.v[k], fmt: (v) => `${fmtN(v, 1)}% of residents`, scale: "sqrt",
        desc, note: `Census ${my} (latest district figures). ${chk}. Districts formed after ${my} show their parent district. In ${my} Telangana was part of Andhra Pradesh and Ladakh of Jammu and Kashmir, so moves between them count as within one state.`, hatchLabel: "no figure" }));
      L.push(stateNum({ id: id + ":state", name: name + " by state", short: short + " (state)", group: "People", source: SRC.mig, stops: SEQ.move,
        get: (s) => migrationState(s)?.[k], fmt: (v) => `${fmtN(v, 1)}%`, desc, note: `Census ${my}; each state's value is summed from its districts. In ${my} Telangana was part of Andhra Pradesh and Ladakh of Jammu and Kashmir, so moves between them count as within one state.` }));
    };
    mig(0, "migration", `Migrants, share of residents (${my})`, "Migrants", "People whose last place of residence was somewhere else (another village, town, district, state or country), as a share of everyone counted there (Census 2011, table D-02).");
    mig(1, "migration:inter", `Migrants from other states (${my})`, "From other states", "People whose last residence was in another Indian state, as a share of everyone counted there (Census 2011, table D-02).");
  }
  if (digitalState("UP") || digitalState("KL")) {
    L.push(stateNum({ id: "dig:men-internet", name: "Men who have ever used the internet", short: "Men online", group: "Daily life", source: SRC.dig, stops: SEQ.digital,
      get: (s) => digitalState(s)?.menInternet, fmt: (v) => `${fmtN(v, 1)}%`, desc: "Men aged 15–49 who have ever used the internet (NFHS-5, 2019-21)." }));
    L.push(stateNum({ id: "dig:gap", name: "Internet gender gap (men minus women)", short: "Internet gap", group: "Daily life", source: SRC.dig, stops: SEQ.gap,
      get: (s) => { const d = digitalState(s); return d?.menInternet !== undefined && d.womenInternet !== undefined ? d.menInternet - d.womenInternet : undefined; },
      fmt: (v) => `${fmtN(v, 1)} pts`, desc: "Percentage-point gap between men and women aged 15–49 who have ever used the internet (NFHS-5)." }));
    L.push(stateNum({ id: "dig:women-mobile", name: "Women with a mobile phone they use", short: "Women's phones", group: "Daily life", source: SRC.dig, stops: SEQ.digital,
      get: (s) => digitalState(s)?.womenMobile, fmt: (v) => `${fmtN(v, 1)}%`, desc: "Women aged 15–49 having a mobile phone that they themselves use (NFHS-5, 2019-21)." }));
  }
  // every lens here colours by tables that arrive after the map appears (#75), except digital's (kept at startup)
  return L.map((l) => (l.id.startsWith("dig:") ? l : { ...l, details: true }));
}
