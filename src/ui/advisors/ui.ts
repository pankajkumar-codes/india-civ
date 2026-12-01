// Card scaffolding shared by all dashboards.
import { esc, fmt } from "./format";
import { hbar, type BarRow, type Link } from "./charts";
import { indById, isApprox, rankInd, nationalFromDesc, stateShort, stateName } from "./adata";
import type { Indicator } from "../../core/types";

export interface Caption { source: string; vintage?: string; approx?: boolean; note?: string }
export interface Control { id: string; options: [string, string][]; value: string; kind?: "seg" | "select"; label?: string }
export interface Ctx { expanded: boolean; v: Record<string, string> }
export interface CardSpec {
  title: string; sub?: string | ((ctx: Ctx) => string); cap?: Caption | Caption[] | ((ctx: Ctx) => Caption | Caption[]); lens?: string | ((ctx: Ctx) => string | undefined); lensLabel?: string;
  controls?: Control[]; limit?: number; total?: number; wide?: boolean; cls?: string;
  render: (ctx: Ctx) => string;
  after?: (body: HTMLElement, ctx: Ctx) => void;
}

export function capHtml(cap?: Caption | Caption[]): string {
  if (!cap) return "";
  const seen = new Set<string>();
  const caps = (Array.isArray(cap) ? cap : [cap]).filter((c) => { const k = c.source + "|" + c.vintage + "|" + (c.note ?? ""); if (seen.has(k)) return false; seen.add(k); return true; })
    .filter((c, _i, all) => !(c.note && all.length > 1 && all.some((d) => d !== c && d.source === c.source && d.vintage === c.vintage && !d.note)));
  return `<figcaption>${caps.map((c) =>
    `<span class="src">${c.approx ? `<span class="approx" title="Approximate / rounded figures">≈ approx.</span> ` : ""}${esc(c.source)}${c.vintage ? ` · <b>${esc(c.vintage)}</b>` : ""}${c.note ? ` — ${esc(c.note)}` : ""}</span>`).join("")}</figcaption>`;
}

export const indCap = (i: Indicator | undefined, note?: string): Caption =>
  i ? { source: i.source, vintage: i.vintage, approx: isApprox(i), note } : { source: "data unavailable" };

export function card(spec: CardSpec): HTMLElement {
  const el = document.createElement("section");
  el.className = "acard" + (spec.wide ? " wide" : "") + (spec.cls ? " " + spec.cls : "");
  const ctx: Ctx = { expanded: false, v: Object.fromEntries((spec.controls ?? []).map((c) => [c.id, c.value])) };
  const head = document.createElement("header");
  head.innerHTML = `<h3>${esc(spec.title)}</h3><p class="sub"></p>`;
  const subEl = head.querySelector(".sub") as HTMLElement;
  const tools = document.createElement("div");
  tools.className = "tools";
  for (const c of spec.controls ?? []) {
    if (c.kind === "select") {
      const lab = document.createElement("label");
      lab.className = "selc";
      lab.innerHTML = c.label ? `<span>${esc(c.label)}</span>` : "";
      const sel = document.createElement("select");
      if (!c.label) sel.setAttribute("aria-label", `${spec.title}: measure`);
      for (const [val, t] of c.options) { const o = document.createElement("option"); o.value = val; o.textContent = t; sel.appendChild(o); }
      sel.value = ctx.v[c.id];
      sel.onchange = () => { ctx.v[c.id] = sel.value; draw(); };
      lab.appendChild(sel);
      tools.appendChild(lab);
      continue;
    }
    const seg = document.createElement("div");
    seg.className = "seg";
    seg.setAttribute("role", "group");
    for (const [val, lab] of c.options) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = lab; b.dataset.val = val;
      b.className = val === ctx.v[c.id] ? "on" : "";
      b.setAttribute("aria-pressed", String(val === ctx.v[c.id]));
      b.onclick = () => {
        ctx.v[c.id] = val;
        seg.querySelectorAll("button").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
        draw();
      };
      seg.appendChild(b);
    }
    tools.appendChild(seg);
  }
  let lensBtn: HTMLButtonElement | null = null;
  if (spec.lens) {
    const b = (lensBtn = document.createElement("button"));
    b.type = "button"; b.className = "lensbtn";
    b.title = "Colour the map by this measure";
    b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 14 5v6l-6 3.5L2 11V5z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 5v6M5 6.8l6 2.4" stroke="currentColor" stroke-width="1.2"/></svg>${esc(spec.lensLabel ?? "Map it")}`;
    tools.appendChild(b);
  }
  if (tools.childNodes.length) head.appendChild(tools);
  el.appendChild(head);
  const body = document.createElement("div");
  body.className = "abody";
  el.appendChild(body);
  let more: HTMLButtonElement | null = null;
  if (spec.limit && spec.total && spec.total > spec.limit) {
    more = document.createElement("button");
    more.type = "button"; more.className = "more";
    more.onclick = () => { ctx.expanded = !ctx.expanded; draw(); };
    el.appendChild(more);
  }
  const capDiv = document.createElement("div");
  capDiv.className = "capw";
  el.appendChild(capDiv);
  function draw() {
    body.innerHTML = spec.render(ctx);
    const sub = typeof spec.sub === "function" ? spec.sub(ctx) : spec.sub;
    subEl.textContent = sub ?? ""; subEl.hidden = !sub;
    capDiv.innerHTML = capHtml(typeof spec.cap === "function" ? spec.cap(ctx) : spec.cap);
    if (lensBtn) { const l = typeof spec.lens === "function" ? spec.lens(ctx) : spec.lens; lensBtn.dataset.lens = l ?? ""; lensBtn.hidden = !l; }
    if (more) more.textContent = ctx.expanded ? "Show fewer" : `Show all ${spec.total}`;
    spec.after?.(body, ctx);
  }
  draw();
  return el;
}

export const stateLink = (id: string, extra?: Partial<Link>): Link => ({ hk: "state", hid: id, sk: "state", sid: id, label: stateName(id), ...extra });
export const distLink = (id: string, name: string): Link => ({ hk: "district", hid: id, sk: "district", sid: id, label: name });
export const cityLink = (id: string, name: string): Link => ({ hk: "city", hid: id, sk: "city", sid: id, label: name });

/** Standard "states ranked by indicator" card. */
export function indBars(id: string, o: { title?: string; sub?: string; limit?: number; asc?: boolean; fmt?: (v: number) => string; color?: string; ref?: boolean; note?: string } = {}): HTMLElement | null {
  const i = indById.get(id);
  if (!i) return null;
  const rows = rankInd(id, o.asc);
  if (!rows.length) return null;
  const f = o.fmt ?? ((v: number) => fmt(v, i.unit));
  const nat0 = o.ref === false ? undefined : nationalFromDesc(i);
  const nat = nat0 != null && nat0 <= Math.max(...rows.map((r) => r.v)) * 1.2 ? nat0 : undefined;
  const limit = o.limit ?? 12;
  return card({
    title: o.title ?? i.label,
    sub: o.sub ?? `${i.unit}${i.higherIsBetter === false ? " · lower is better" : ""}${o.asc ? " · lowest first" : ""}`,
    lens: "ind:" + id, cap: indCap(i, o.note), limit, total: rows.length,
    render: (ctx) => {
      const shown = ctx.expanded ? rows : rows.slice(0, limit);
      const br: BarRow[] = shown.map((r) => ({ label: stateShort(r.id), value: r.v, link: stateLink(r.id, { tip: `${stateName(r.id)}: ${f(r.v)}` }) }));
      return hbar(br, { title: i.label, fmt: f, rank: true, color: o.color, ref: nat != null && isFinite(nat) ? { value: nat, label: `India ${f(nat)}` } : undefined });
    },
  });
}

export function note(html: string, cls = ""): HTMLElement {
  const d = document.createElement("div");
  d.className = "anote " + cls;
  d.innerHTML = html;
  return d;
}

export function section(title: string): HTMLElement {
  const h = document.createElement("h2");
  h.className = "asec";
  h.textContent = title;
  return h;
}

/** Card with a segmented switch between several state indicators, rendered as ranked bars. */
export function indSwitch(ids: string[], o: { title: string; labels?: string[]; limit?: number; asc?: (id: string) => boolean } ): HTMLElement | null {
  const list = ids.map((id) => indById.get(id)).filter((i): i is Indicator => !!i);
  if (!list.length) return null;
  const limit = o.limit ?? 12;
  const total = Math.max(...list.map((i) => rankInd(i.id).length));
  return card({
    title: o.title,
    controls: list.length > 1 ? [{ id: "m", value: list[0].id, options: list.map((i, k) => [i.id, o.labels?.[ids.indexOf(i.id)] ?? i.label] as [string, string]).filter((_, k) => k < 8), kind: list.length > 3 ? "select" : "seg" }] : [],
    sub: (ctx) => { const i = indById.get(ctx.v.m ?? list[0].id)!; return `${i.label} · ${i.unit}${i.higherIsBetter === false ? " · lower is better" : ""}`; },
    lens: (ctx) => "ind:" + (ctx.v.m ?? list[0].id),
    cap: (ctx) => indCap(indById.get(ctx.v.m ?? list[0].id)),
    limit, total,
    render: (ctx) => {
      const i = indById.get(ctx.v.m ?? list[0].id)!;
      const asc = o.asc?.(i.id) ?? false;
      const rows = rankInd(i.id, asc);
      const f = (v: number) => fmt(v, i.unit);
      const nat0 = nationalFromDesc(i);
      const nat = nat0 != null && rows.length && nat0 <= Math.max(...rows.map((r) => r.v)) * 1.2 ? nat0 : undefined;
      const shown = ctx.expanded ? rows : rows.slice(0, limit);
      return hbar(shown.map((r) => ({ label: stateShort(r.id), value: r.v, link: stateLink(r.id, { tip: `${stateName(r.id)}: ${f(r.v)}` }) })),
        { title: i.label, fmt: f, rank: true, ref: nat != null ? { value: nat, label: `India ${f(nat)}` } : undefined });
    },
  });
}

/** Small multiples: a grid of mini ranked bar charts (top N each). */
export function multiples(ids: string[], o: { title: string; sub?: string; top?: number }): HTMLElement | null {
  const list = ids.map((id) => indById.get(id)).filter((i): i is Indicator => !!i);
  if (!list.length) return null;
  const top = o.top ?? 6;
  return card({
    title: o.title, sub: o.sub, wide: true, cls: "multi",
    cap: list.map((i) => ({ ...indCap(i), note: i.label })),
    render: () => `<div class="mgrid">${list.map((i) => {
      const rows = rankInd(i.id).slice(0, top);
      const f = (v: number) => fmt(v, i.unit);
      return `<div class="mcell"><div class="mh"><b>${esc(i.label)}</b><button type="button" class="lensbtn sm" data-lens="ind:${i.id}" title="Colour the map by ${esc(i.label)}">Map</button></div>` +
        hbar(rows.map((r) => ({ label: stateShort(r.id), value: r.v, link: stateLink(r.id, { tip: `${stateName(r.id)} — ${i.label}: ${f(r.v)}` }) })),
          { title: i.label, fmt: f, rowH: 17, labelW: 118 }) + `</div>`;
    }).join("")}</div>`,
  });
}
