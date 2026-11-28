// Hand-rolled SVG chart helpers. Every function returns an HTML string; marks carry data-* link attributes
// that the drawer's delegated handlers turn into map highlight / select / flyTo calls.
import { esc, num } from "./format";

export type HiKind = "state" | "district" | "city";
export type SelKind = "state" | "district" | "city" | "wonder" | "infra" | "military" | "hazard";
export interface Link {
  hk?: HiKind; hid?: string | string[];   // highlight target(s) on hover
  sk?: SelKind; sid?: string;              // select target on click
  fly?: [number, number, number?];         // lon, lat, zoom km (click)
  tip?: string;                            // tooltip text (plain)
  label?: string;                          // aria label
}

export function linkAttrs(l: Link | undefined, extraClass = ""): string {
  if (!l) return extraClass ? ` class="${extraClass}"` : "";
  const a: string[] = [];
  const cls = ["mk", extraClass].filter(Boolean).join(" ");
  a.push(`class="${cls}"`);
  if (l.hk && l.hid) a.push(`data-hk="${l.hk}" data-hid="${esc(Array.isArray(l.hid) ? l.hid.join(" ") : l.hid)}"`);
  if (l.sk && l.sid) a.push(`data-sk="${l.sk}" data-sid="${esc(l.sid)}"`);
  if (l.fly) a.push(`data-fly="${l.fly.filter((v) => v != null).join(",")}"`);
  if (l.tip) a.push(`data-tip="${esc(l.tip)}"`);
  const interactive = !!(l.sk || l.fly || l.hk);
  if (interactive) a.push(`tabindex="0" role="button"`);
  a.push(`aria-label="${esc(l.label ?? l.tip ?? "")}"`);
  return " " + a.join(" ");
}

export const W = 400; // viewBox width; charts scale to container width

const textW = (s: string, px = 11) => s.length * px * 0.56;
function clip(s: string, maxPx: number, px = 11): string {
  if (textW(s, px) <= maxPx) return s;
  const n = Math.max(3, Math.floor(maxPx / (px * 0.53)) - 1);
  return s.slice(0, n) + "…";
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const m = v / p;
  const n = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => m <= x + 1e-9) ?? 10;
  return n * p;
}
function ticks(min: number, max: number, count = 4): number[] {
  const step = niceMax((max - min) / count);
  const out: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max + 1e-9; t += step) out.push(+t.toFixed(10));
  return out;
}

/** ticks whose labels fit in the available width */
function fitTicks(min: number, max: number, f: (v: number) => string, px: number): number[] {
  for (const n of [5, 4, 3, 2]) {
    const t = ticks(min, max, n);
    const w = Math.max(...t.map((v) => textW(f(v), 9.5))) + 8;
    if (t.length < 2 || (px / (t.length - 1 || 1)) * 0.95 >= w || n === 2) return t;
  }
  return ticks(min, max, 2);
}

const svgOpen = (h: number, label: string) =>
  `<svg class="ch" viewBox="0 0 ${W} ${h}" width="100%" preserveAspectRatio="xMinYMin meet" role="img" aria-label="${esc(label)}">`;

// ---------- horizontal bar ----------
export interface BarRow { label: string; value: number; link?: Link; color?: string; valueLabel?: string; note?: string }
export interface BarOpts { title: string; fmt: (v: number) => string; max?: number; rowH?: number; labelW?: number; ref?: { value: number; label: string }; color?: string; rank?: boolean }
export function hbar(rows: BarRow[], o: BarOpts): string {
  const rowH = o.rowH ?? 18, labelW = o.labelW ?? 128, valW = 64, pad = 4;
  const x0 = labelW + (o.rank ? 18 : 0), x1 = W - valW;
  const minV = Math.min(0, ...rows.map((r) => r.value));
  const maxV = o.max ?? niceMax(Math.max(...rows.map((r) => r.value), o.ref?.value ?? 0, 1e-9));
  const sx = (v: number) => x0 + ((v - minV) / (maxV - minV || 1)) * (x1 - x0);
  const top = o.ref ? 13 : 0;
  const h = rows.length * rowH + 18 + top;
  let s = svgOpen(h, o.title);
  // grid
  for (const t of fitTicks(minV, maxV, o.fmt, x1 - x0)) {
    const x = sx(t);
    s += `<line class="grid" x1="${x}" x2="${x}" y1="${top}" y2="${h - 16}"/><text class="tick" x="${x}" y="${h - 4}" text-anchor="middle">${esc(o.fmt(t))}</text>`;
  }
  rows.forEach((r, i) => {
    const y = i * rowH + top;
    const bx = sx(Math.min(0, r.value)), bw = Math.max(1, Math.abs(sx(r.value) - sx(0)));
    s += `<g${linkAttrs(r.link ?? { tip: `${r.label}: ${r.valueLabel ?? o.fmt(r.value)}`, label: r.label }, "row")} transform="translate(0,${y})">`;
    s += `<rect class="hit" x="0" y="0" width="${W}" height="${rowH}"/>`;
    if (o.rank) s += `<text class="rk" x="2" y="${rowH / 2 + 4}">${i + 1}</text>`;
    s += `<text class="lb" x="${x0 - 6}" y="${rowH / 2 + 4}" text-anchor="end">${esc(clip(r.label, labelW - (o.rank ? 4 : 8)))}</text>`;
    s += `<rect class="bar" x="${bx}" y="${pad / 2 + 1}" width="${bw}" height="${rowH - pad - 2}" rx="2"${r.color || o.color ? ` style="fill:${r.color ?? o.color}"` : ""}/>`;
    s += `<text class="vl" x="${sx(Math.max(0, r.value)) + 4}" y="${rowH / 2 + 4}">${esc(r.valueLabel ?? o.fmt(r.value))}${r.note ? `<tspan class="nt"> ${esc(r.note)}</tspan>` : ""}</text>`;
    s += `</g>`;
  });
  if (o.ref) {
    const x = sx(o.ref.value);
    const right = x < W - 110;
    s += `<line class="ref" x1="${x}" x2="${x}" y1="${top - 3}" y2="${h - 16}"/><text class="reft" x="${right ? x + 3 : x - 3}" y="9" text-anchor="${right ? "start" : "end"}">${esc(o.ref.label)}</text>`;
  }
  return s + `</svg>`;
}

// ---------- stacked horizontal bars ----------
export interface StackRow { label: string; values: number[]; link?: Link }
export function stacked(rows: StackRow[], cats: string[], colors: string[], o: { title: string; unit: string; normalize?: boolean; labelW?: number; rowH?: number; fmt: (v: number) => string }): string {
  const rowH = o.rowH ?? 18, labelW = o.labelW ?? 128, x0 = labelW, x1 = W - (o.normalize ? 8 : 50);
  const totals = rows.map((r) => r.values.reduce((a, b) => a + (b || 0), 0));
  const maxV = o.normalize ? 100 : niceMax(Math.max(...totals, 1e-9));
  const sx = (v: number) => x0 + (v / maxV) * (x1 - x0);
  const h = rows.length * rowH + 18;
  let s = svgOpen(h, o.title);
  for (const t of fitTicks(0, maxV, o.normalize ? (v) => v + "%" : o.fmt, x1 - x0)) s += `<line class="grid" x1="${sx(t)}" x2="${sx(t)}" y1="0" y2="${h - 16}"/><text class="tick" x="${sx(t)}" y="${h - 4}" text-anchor="middle">${esc(o.normalize ? t + "%" : o.fmt(t))}</text>`;
  rows.forEach((r, i) => {
    const tot = totals[i] || 1;
    const tip = `${r.label}: ` + cats.map((c, k) => `${c} ${o.normalize ? num((r.values[k] / tot) * 100, 0) + "%" : o.fmt(r.values[k] || 0)}`).join(" · ");
    s += `<g${linkAttrs({ ...(r.link ?? {}), tip, label: tip }, "row")} transform="translate(0,${i * rowH})"><rect class="hit" x="0" y="0" width="${W}" height="${rowH}"/>`;
    s += `<text class="lb" x="${x0 - 6}" y="${rowH / 2 + 4}" text-anchor="end">${esc(clip(r.label, labelW - 8))}</text>`;
    let acc = 0;
    r.values.forEach((v, k) => {
      const vv = o.normalize ? ((v || 0) / tot) * 100 : v || 0;
      if (vv <= 0) return;
      s += `<rect class="sg" x="${sx(acc)}" y="2" width="${Math.max(0.5, sx(acc + vv) - sx(acc))}" height="${rowH - 4}" style="fill:${colors[k]}"/>`;
      acc += vv;
    });
    s += `<rect class="segout" x="${x0}" y="2" width="${sx(acc) - x0}" height="${rowH - 4}"/>`;
    if (!o.normalize) s += `<text class="vl" x="${sx(acc) + 4}" y="${rowH / 2 + 4}">${esc(o.fmt(tot))}</text>`;
    s += `</g>`;
  });
  return s + `</svg>`;
}

export function legend(cats: string[], colors: string[]): string {
  return `<div class="lg">${cats.map((c, i) => `<span><i style="background:${colors[i]}"></i>${esc(c)}</span>`).join("")}</div>`;
}

// ---------- donut ----------
export interface Slice { label: string; value: number; color: string; link?: Link }
export function donut(slices: Slice[], o: { title: string; center: string; sub?: string; fmt: (v: number) => string; size?: number }): string {
  const size = o.size ?? 150, r = size / 2 - 4, ri = r * 0.6, cx = size / 2, cy = size / 2;
  const tot = slices.reduce((a, b) => a + b.value, 0) || 1;
  let a0 = -Math.PI / 2;
  let s = `<div class="donut"><svg class="ch" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(o.title)}">`;
  for (const sl of slices) {
    if (sl.value <= 0) continue;
    const a1 = a0 + (sl.value / tot) * Math.PI * 2 - 1e-6;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (rad: number, a: number) => `${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`;
    const d = `M${p(r, a0)}A${r},${r} 0 ${large} 1 ${p(r, a1)}L${p(ri, a1)}A${ri},${ri} 0 ${large} 0 ${p(ri, a0)}Z`;
    const tip = `${sl.label}: ${o.fmt(sl.value)} (${num((sl.value / tot) * 100, 1)}%)`;
    s += `<path${linkAttrs({ ...(sl.link ?? {}), tip, label: tip }, "arc")} d="${d}" style="fill:${sl.color}"/>`;
    a0 = a1;
  }
  s += `<text class="dc" x="${cx}" y="${cy + 2}" text-anchor="middle">${esc(o.center)}</text>`;
  if (o.sub) s += `<text class="ds" x="${cx}" y="${cy + 16}" text-anchor="middle">${esc(o.sub)}</text>`;
  s += `</svg><ul class="dl">`;
  for (const sl of slices) s += `<li${linkAttrs(sl.link ? { ...sl.link, tip: undefined, label: sl.label } : undefined)}><i style="background:${sl.color}"></i><span>${esc(sl.label)}</span><b>${esc(o.fmt(sl.value))}</b><em>${num((sl.value / tot) * 100, sl.value / tot < 0.1 ? 1 : 0)}%</em></li>`;
  return s + `</ul></div>`;
}

// ---------- dot plot / dumbbell ----------
export interface DotRow { label: string; a?: number; b?: number; link?: Link }
export function dots(rows: DotRow[], o: { title: string; aLabel: string; bLabel?: string; fmt: (v: number) => string; fmtB?: (v: number) => string; dumbbell?: boolean; split?: boolean; min?: number; max?: number; labelW?: number; rowH?: number }): string {
  const rowH = o.rowH ?? 16, labelW = o.labelW ?? 128, x0 = labelW, x1 = W - 12;
  const top = o.split ? 14 : 0;
  const fa = o.fmt, fb = o.fmtB ?? o.fmt;
  const av = rows.map((r) => r.a).filter((v): v is number => typeof v === "number");
  const bv = rows.map((r) => r.b).filter((v): v is number => typeof v === "number");
  const minV = o.min ?? 0;
  // in split mode each series gets its own half-width scale
  const mid = (x0 + x1) / 2;
  const scale = (lo: number, hi: number, a: number, b: number) => (v: number) => a + ((v - lo) / (hi - lo || 1)) * (b - a);
  const maxA = o.split ? niceMax(Math.max(...av, 1e-9)) : o.max ?? niceMax(Math.max(...av, ...bv, 1e-9));
  const maxB = o.split ? niceMax(Math.max(...bv, 1e-9)) : maxA;
  const sa = o.split ? scale(0, maxA, x0 + 4, mid - 10) : scale(minV, maxA, x0, x1);
  const sb = o.split ? scale(0, maxB, mid + 10, x1) : sa;
  const h = rows.length * rowH + 18 + top;
  let s = svgOpen(h, o.title);
  const axis = (lo: number, hi: number, sc: (v: number) => number, f: (v: number) => string, px: number) => {
    for (const t of fitTicks(lo, hi, f, px)) s += `<line class="grid" x1="${sc(t)}" x2="${sc(t)}" y1="${top}" y2="${h - 16}"/><text class="tick" x="${sc(t)}" y="${h - 4}" text-anchor="middle">${esc(f(t))}</text>`;
  };
  if (o.split) {
    axis(0, maxA, sa, fa, mid - x0 - 14); axis(0, maxB, sb, fb, x1 - mid - 10);
    s += `<text class="axl" x="${(x0 + mid) / 2}" y="9" text-anchor="middle">${esc(o.aLabel)}</text><text class="axl" x="${(mid + x1) / 2}" y="9" text-anchor="middle">${esc(o.bLabel ?? "")}</text>`;
    s += `<line class="ref" style="stroke:rgba(106,74,34,.3);stroke-dasharray:none" x1="${mid}" x2="${mid}" y1="0" y2="${h - 16}"/>`;
  } else axis(minV, maxA, sa, fa, x1 - x0);
  rows.forEach((r, i) => {
    const y = rowH / 2;
    const tip = `${r.label}: ${o.aLabel} ${r.a != null ? fa(r.a) : "—"}${o.bLabel ? ` · ${o.bLabel} ${r.b != null ? fb(r.b) : "—"}` : ""}`;
    s += `<g${linkAttrs({ ...(r.link ?? {}), tip, label: tip }, "row")} transform="translate(0,${i * rowH + top})"><rect class="hit" x="0" y="0" width="${W}" height="${rowH}"/>`;
    s += `<line class="guide" x1="${x0}" x2="${x1}" y1="${y}" y2="${y}"/>`;
    s += `<text class="lb" x="${x0 - 6}" y="${y + 4}" text-anchor="end">${esc(clip(r.label, labelW - 8))}</text>`;
    if (o.dumbbell && r.a != null && r.b != null) s += `<line class="bell" x1="${sa(r.a)}" x2="${sb(r.b)}" y1="${y}" y2="${y}"/>`;
    if (o.split && r.a != null) s += `<line class="bell" style="stroke:#c0702e;stroke-width:1.4;opacity:.45" x1="${sa(0)}" x2="${sa(r.a)}" y1="${y}" y2="${y}"/>`;
    if (o.split && r.b != null) s += `<line class="bell" style="stroke:#2b4670;stroke-width:1.4;opacity:.45" x1="${sb(0)}" x2="${sb(r.b)}" y1="${y}" y2="${y}"/>`;
    if (r.a != null) s += `<circle class="da" cx="${sa(r.a)}" cy="${y}" r="4.2"/>`;
    if (r.b != null) s += `<circle class="db" cx="${sb(r.b)}" cy="${y}" r="4.2"/>`;
    s += `</g>`;
  });
  return s + `</svg>` + (o.split ? "" : `<div class="lg"><span><i class="ca"></i>${esc(o.aLabel)}</span>${o.bLabel ? `<span><i class="cb"></i>${esc(o.bLabel)}</span>` : ""}</div>`);
}

// ---------- scatter ----------
export interface Pt { x: number; y: number; r?: number; label: string; link?: Link; color?: string }
export function scatter(pts: Pt[], o: { title: string; xLabel: string; yLabel: string; fx: (v: number) => string; fy: (v: number) => string; h?: number; labelTop?: number; logX?: boolean; logY?: boolean }): string {
  const h = o.h ?? 300, L = 52, R = 12, T = 10, B = 34;
  const tx = (v: number) => (o.logX ? Math.log10(Math.max(v, 1e-9)) : v), ty = (v: number) => (o.logY ? Math.log10(Math.max(v, 1e-9)) : v);
  const xs = pts.map((p) => tx(p.x)), ys = pts.map((p) => ty(p.y));
  let xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), ymax = Math.max(...ys);
  const padx = (xmax - xmin) * 0.06 || 1, pady = (ymax - ymin) * 0.08 || 1;
  xmin -= padx; xmax += padx; ymin -= pady; ymax += pady;
  if (!o.logX && xmin > 0 && xmin < (xmax - xmin) * 0.6) xmin = 0;
  if (!o.logY && ymin > 0 && ymin < (ymax - ymin) * 0.6) ymin = 0;
  const sx = (v: number) => L + ((tx(v) - xmin) / (xmax - xmin)) * (W - L - R);
  const sy = (v: number) => T + (1 - (ty(v) - ymin) / (ymax - ymin)) * (h - T - B);
  let s = svgOpen(h, o.title);
  const untx = (t: number) => (o.logX ? Math.pow(10, t) : t), unty = (t: number) => (o.logY ? Math.pow(10, t) : t);
  for (const t of ticks(xmin, xmax, 5)) { const x = L + ((t - xmin) / (xmax - xmin)) * (W - L - R); s += `<line class="grid" x1="${x}" x2="${x}" y1="${T}" y2="${h - B}"/><text class="tick" x="${x}" y="${h - B + 13}" text-anchor="middle">${esc(o.fx(untx(t)))}</text>`; }
  for (const t of ticks(ymin, ymax, 5)) { const y = T + (1 - (t - ymin) / (ymax - ymin)) * (h - T - B); s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text class="tick" x="${L - 4}" y="${y + 3}" text-anchor="end">${esc(o.fy(unty(t)))}</text>`; }
  s += `<text class="axl" x="${(L + W - R) / 2}" y="${h - 4}" text-anchor="middle">${esc(o.xLabel)}${o.logX ? " (log)" : ""}</text>`;
  s += `<text class="axl" transform="translate(11,${(T + h - B) / 2}) rotate(-90)" text-anchor="middle">${esc(o.yLabel)}${o.logY ? " (log)" : ""}</text>`;
  const order = pts.map((p, i) => i).sort((a, b) => (pts[b].r ?? 4) - (pts[a].r ?? 4));
  for (const i of order) {
    const p = pts[i];
    const tip = `${p.label}: ${o.xLabel} ${o.fx(p.x)} · ${o.yLabel} ${o.fy(p.y)}`;
    s += `<circle${linkAttrs({ ...(p.link ?? {}), tip, label: tip }, "pt")} cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="${(p.r ?? 4.5).toFixed(1)}"${p.color ? ` style="fill:${p.color}"` : ""}/>`;
  }
  // label the most extreme points
  const nLab = o.labelTop ?? 8;
  if (nLab > 0) {
    const cxm = xs.reduce((a, b) => a + b, 0) / xs.length, cym = ys.reduce((a, b) => a + b, 0) / ys.length;
    const dist = pts.map((p, i) => ({ i, d: Math.hypot((xs[i] - cxm) / (xmax - xmin), (ys[i] - cym) / (ymax - ymin)) + (p.r ?? 0) / 40 })).sort((a, b) => b.d - a.d).slice(0, nLab);
    const boxes: [number, number, number, number][] = [];
    for (const { i } of dist) {
      const p = pts[i], x = sx(p.x), y = sy(p.y);
      const right = x < W - 80;
      const tw = textW(clip(p.label, 90, 10), 10), bx0 = right ? x + 6 : x - 6 - tw, by0 = y - 14;
      if (boxes.some(([a, b, c, d]) => bx0 < c && bx0 + tw > a && by0 < d && by0 + 11 > b)) continue;
      boxes.push([bx0, by0, bx0 + tw, by0 + 11]);
      s += `<text class="ptl" x="${x + (right ? 6 : -6)}" y="${y - 5}" text-anchor="${right ? "start" : "end"}">${esc(clip(p.label, 90, 10))}</text>`;
    }
  }
  return s + `</svg>`;
}

// ---------- vertical mini bars (sparkline-style) ----------
export function miniBars(vals: { label: string; value: number; link?: Link }[], o: { title: string; fmt: (v: number) => string; h?: number }): string {
  const h = o.h ?? 64, n = vals.length || 1, bw = W / n;
  const maxV = Math.max(...vals.map((v) => v.value), 1e-9);
  let s = svgOpen(h + 14, o.title);
  vals.forEach((v, i) => {
    const bh = Math.max(1, (v.value / maxV) * (h - 4));
    const tip = `${v.label}: ${o.fmt(v.value)}`;
    s += `<g${linkAttrs({ ...(v.link ?? {}), tip, label: tip })}><rect class="hit" x="${i * bw}" y="0" width="${bw}" height="${h}"/><rect class="bar" x="${i * bw + 1}" y="${h - bh}" width="${Math.max(1, bw - 2)}" height="${bh}" rx="1"/></g>`;
  });
  s += `<text class="tick" x="0" y="${h + 12}">${esc(vals[0]?.label ?? "")}</text><text class="tick" x="${W}" y="${h + 12}" text-anchor="end">${esc(vals[n - 1]?.label ?? "")}</text>`;
  return s + `</svg>`;
}

// ---------- timeline (events on a year axis, size by deaths) ----------
export interface Ev { year: number; label: string; size: number; color: string; link?: Link; lane: number }
export function timeline(evs: Ev[], o: { title: string; lanes: string[]; from: number; to: number }): string {
  const L = 72, R = 10, laneH = 26, h = o.lanes.length * laneH + 24;
  const sx = (y: number) => L + ((y - o.from) / (o.to - o.from)) * (W - L - R);
  let s = svgOpen(h, o.title);
  o.lanes.forEach((ln, i) => { s += `<line class="guide" x1="${L}" x2="${W - R}" y1="${i * laneH + laneH / 2}" y2="${i * laneH + laneH / 2}"/><text class="lb" x="${L - 6}" y="${i * laneH + laneH / 2 + 4}" text-anchor="end">${esc(ln)}</text>`; });
  for (let y = Math.ceil(o.from / 25) * 25; y <= o.to; y += 25) s += `<line class="grid" x1="${sx(y)}" x2="${sx(y)}" y1="0" y2="${h - 18}"/><text class="tick" x="${sx(y)}" y="${h - 5}" text-anchor="middle">${y}</text>`;
  for (const e of [...evs].sort((a, b) => b.size - a.size)) {
    s += `<circle${linkAttrs({ ...(e.link ?? {}), tip: e.label, label: e.label }, "pt ev")} cx="${sx(e.year).toFixed(1)}" cy="${e.lane * laneH + laneH / 2}" r="${e.size.toFixed(1)}" style="fill:${e.color}"/>`;
  }
  return s + `</svg>`;
}

// ---------- KPI tiles ----------
export function kpis(items: { label: string; value: string; sub?: string; link?: Link }[]): string {
  return `<div class="kpis" style="grid-template-columns:repeat(${items.length === 3 ? 3 : 2},minmax(0,1fr))">${items.map((k) => `<div${linkAttrs(k.link, "kpi")}><b>${esc(k.value)}</b><span>${esc(k.label)}</span>${k.sub ? `<em>${esc(k.sub)}</em>` : ""}</div>`).join("")}</div>`;
}
