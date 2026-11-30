// Council of Advisors: a left drawer of themed dashboards linked to the map.
import "./advisors.css";
import { esc } from "./format";
import { emblem } from "./emblems";
import { ADVISORS, GROUPS, resolveAdvisor, type Dash, type AdvisorMeta } from "./registry";
import { economy, prosperity, commerce, energy } from "./dash-wealth";
import { people, knowledge, culturePage, land } from "./dash-people";
import { defence } from "./dash-defence";
import { explorer } from "./explorer";
import { districtById, cityById } from "./adata";
import { report } from "../../core/report";

export interface AdvisorHooks {
  highlight(kind: "state" | "district" | "city", ids: string[] | null): void;
  select(kind: "state" | "district" | "city" | "wonder" | "infra" | "military" | "hazard", id: string): void;
  flyTo(lon: number, lat: number, zoomKm?: number): void;
  setLens(lensId: string): void;
  onHoverMap(cb: (hit: { kind: "state" | "district" | "city"; id: string } | null) => void): () => void;
}

const DASH: Record<string, Dash> = { economy, prosperity, commerce, energy, people, knowledge, culture: culturePage, land, military: defence, explorer };

let el: HTMLElement | null = null;
let scroller: HTMLElement;
let tip: HTMLElement;
let hooks: AdvisorHooks | null = null;
let unsub: (() => void) | null = null;
let current: string | null = null;
let hot: HTMLElement | null = null;
let pinned = false;
const scrollMemo = new Map<string, number>();
const isPhone = () => window.matchMedia("(max-width: 700px)").matches;

export function isAdvisorsOpen(): boolean { return !!el && !el.hidden; }
/** tell the app which advisor is showing (null = closed, "" = council list) so it can keep the URL hash in sync */
const announce = () => window.dispatchEvent(new CustomEvent("advisor-change", { detail: el && !el.hidden ? current ?? "" : null }));

export function openAdvisors(h: AdvisorHooks, advisorId?: string): void {
  hooks = h;
  if (!el) build();
  el!.hidden = false;
  el!.classList.remove("peek");
  requestAnimationFrame(() => el!.classList.add("open"));
  if (!unsub) unsub = h.onHoverMap(onMapHover);
  const a = resolveAdvisor(advisorId);
  if (a) showAdvisor(a.id); else if (!current) showList(); else if (advisorId === undefined && current) showAdvisor(current);
}

export function closeAdvisors(): void {
  if (!el) return;
  unsub?.(); unsub = null;
  clearHot(); hooks?.highlight("state", null);
  el.classList.remove("open");
  el.hidden = true;
  hideTip();
  announce();
}

function build() {
  el = document.createElement("aside");
  el.className = "adv";
  el.setAttribute("aria-label", "Council of advisors");
  el.hidden = true;
  el.innerHTML = `
    <header class="adv-h">
      <button type="button" class="adv-back" aria-label="Back to the council" title="Back to the council">‹</button>
      <div class="adv-emb"></div>
      <div class="adv-tt"><h2></h2><p></p></div>
      <button type="button" class="adv-x" aria-label="Close advisors" title="Close">×</button>
    </header>
    <nav class="adv-strip" aria-label="Switch advisor"></nav>
    <div class="adv-scroll" tabindex="-1"></div>
    <div class="adv-tip" role="tooltip" hidden></div>`;
  (document.getElementById("app") ?? document.body).appendChild(el); // inside #app so dialogs (.modal) stack above it
  scroller = el.querySelector(".adv-scroll")!;
  tip = el.querySelector(".adv-tip")!;
  el.querySelector<HTMLButtonElement>(".adv-x")!.onclick = () => closeAdvisors();
  el.querySelector<HTMLButtonElement>(".adv-back")!.onclick = () => showList();
  el.querySelector(".adv-h")!.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("button")) return;
    if (isPhone()) el!.classList.toggle("peek");
  });
  const strip = el.querySelector(".adv-strip")!;
  strip.innerHTML = ADVISORS.map((a) => `<button type="button" data-adv="${a.id}" title="${esc(a.title)} — ${esc(a.domain)}" aria-label="${esc(a.domain)}">${emblem(a.id, 30)}</button>`).join("");
  strip.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-adv]"); if (b) showAdvisor(b.dataset.adv!); });
  // delegated linking
  scroller.addEventListener("pointerover", (e) => enter(e.target as HTMLElement, e));
  scroller.addEventListener("pointermove", (e) => { if (!tip.hidden) placeTip(e.clientX, e.clientY); });
  scroller.addEventListener("pointerout", (e) => {
    const to = e.relatedTarget as HTMLElement | null;
    if (hot && to && hot.contains(to)) return;
    if (hot && !(to && to.closest(".mk") === hot)) leave();
  });
  scroller.addEventListener("focusin", (e) => enter(e.target as HTMLElement));
  scroller.addEventListener("focusout", () => leave());
  scroller.addEventListener("click", onClick);
  scroller.addEventListener("keydown", (e) => {
    const m = (e.target as HTMLElement).closest<HTMLElement>(".mk");
    if (m && (e.key === "Enter" || e.key === " ") && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); activate(m); }
  });
  scroller.addEventListener("adv-pin", () => { pinned = true; });
  scroller.addEventListener("scroll", () => { hideTip(); if (current) scrollMemo.set(current, scroller.scrollTop); }, { passive: true });
  el.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if ((e.target as HTMLElement).closest("select, input, textarea, details[open]")) return;
    e.preventDefault();
    if (current) showList(); else closeAdvisors();
  });
}

function setHeader(a: AdvisorMeta | null) {
  const h = el!.querySelector(".adv-h")!;
  h.querySelector<HTMLElement>(".adv-back")!.hidden = !a;
  h.querySelector(".adv-emb")!.innerHTML = a ? emblem(a.id, 40) : emblem("council", 40).replace("</svg>", `<path d="M14 30h20M16 30V20M21 30V20M27 30V20M32 30V20M13 20l11-7 11 7z" fill="none" stroke="#ffe08a" stroke-width="2" stroke-linejoin="round"/></svg>`);
  h.querySelector("h2")!.textContent = a ? a.domain : "Your Council — Advisors";
  h.querySelector("p")!.textContent = a ? `${a.title} · ${a.office}` : "Ten keepers of the realm's ledgers";
  el!.querySelector<HTMLElement>(".adv-strip")!.hidden = !a;
  el!.querySelectorAll<HTMLElement>(".adv-strip [data-adv]").forEach((b) => { const on = b.dataset.adv === a?.id; b.classList.toggle("on", on); b.setAttribute("aria-current", on ? "page" : "false"); });
}

function showList() {
  if (current) scrollMemo.set(current, scroller.scrollTop);
  current = null;
  clearHot();
  setHeader(null);
  scroller.innerHTML = `<div class="adv-intro"><p>Every great ruler keeps a council. Each advisor below keeps one ledger of modern India — drawn from official statistics — and lays it out as charts.</p>
    <p class="how"><b>Hover</b> a bar to find it on the map, <b>click</b> to travel there, and press <b>Map it</b> to colour the whole map by that measure. Hover the map and the matching bars light up here.</p></div>` +
    GROUPS.map((g) => `<h3 class="adv-grp">${esc(g)}</h3><div class="adv-list">${ADVISORS.filter((a) => a.group === g).map((a) =>
      `<button type="button" class="adv-card" data-adv="${a.id}">${emblem(a.id, 48)}<span class="t"><b>${esc(a.domain)}</b><em>${esc(a.title)} <i>· ${esc(a.office)}</i></em><span>${esc(a.blurb)}</span></span><span class="go" aria-hidden="true">›</span></button>`).join("")}</div>`).join("") +
    `<p class="adv-foot">Figures are rounded and carry their source and year beneath each chart; “≈ approx.” marks estimates.</p>`;
  scroller.querySelectorAll<HTMLElement>(".adv-card").forEach((b) => (b.onclick = () => showAdvisor(b.dataset.adv!)));
  scroller.scrollTop = 0;
  announce();
}

function showAdvisor(id: string) {
  const a = ADVISORS.find((x) => x.id === id);
  if (!a || !hooks) return;
  if (current) scrollMemo.set(current, scroller.scrollTop);
  current = id;
  clearHot();
  setHeader(a);
  scroller.innerHTML = "";
  const intro = document.createElement("p");
  intro.className = "adv-lede";
  intro.textContent = a.blurb;
  scroller.appendChild(intro);
  const root = document.createElement("div");
  root.className = "adv-dash";
  scroller.appendChild(root);
  try { DASH[id]?.(root, { hooks }); }
  catch (err) { console.error("[advisors]", id, err); report("advisors", err, { ledger: id }); root.insertAdjacentHTML("beforeend", `<p class="hint">This ledger could not be opened.</p>`); }
  scroller.scrollTop = scrollMemo.get(id) ?? 0;
  announce();
}

// ---- linking ----
function enter(t: HTMLElement, e?: PointerEvent) {
  const m = t.closest<HTMLElement>(".mk, [data-tip]");
  if (!m || m === hot) return;
  if (hot) hot.classList.remove("hot");
  hot = m;
  m.classList.add("hot");
  const hk = m.dataset.hk as "state" | "district" | "city" | undefined;
  if (hk && m.dataset.hid) { pinned = false; hooks?.highlight(hk, m.dataset.hid.split(" ").filter(Boolean)); }
  if (m.dataset.tip) {
    tip.textContent = m.dataset.tip;
    tip.hidden = false;
    if (e) placeTip(e.clientX, e.clientY);
    else { const r = m.getBoundingClientRect(); placeTip(r.left + Math.min(r.width, 160), r.top); }
  } else hideTip();
}
function leave() {
  if (!hot) return;
  const hadHk = !!hot.dataset.hk;
  hot.classList.remove("hot");
  hot = null;
  hideTip();
  if (hadHk && !pinned) hooks?.highlight("state", null);
}
function clearHot() { if (hot) hot.classList.remove("hot"); hot = null; scroller?.querySelectorAll(".lit, .lit2").forEach((x) => x.classList.remove("lit", "lit2")); }
function hideTip() { if (tip) tip.hidden = true; }
function placeTip(x: number, y: number) {
  const r = el!.getBoundingClientRect();
  const tw = tip.offsetWidth, th = tip.offsetHeight;
  let lx = x - r.left + 14, ly = y - r.top - th - 10;
  if (lx + tw > r.width - 6) lx = Math.max(6, x - r.left - tw - 14);
  if (ly < 6) ly = y - r.top + 18;
  tip.style.transform = `translate(${Math.round(lx)}px, ${Math.round(ly)}px)`;
}

function onClick(e: MouseEvent) {
  const t = e.target as HTMLElement;
  const lens = t.closest<HTMLElement>("[data-lens]");
  if (lens && lens.dataset.lens) {
    hooks?.setLens(lens.dataset.lens);
    scroller.querySelectorAll(".lensbtn.on").forEach((b) => b.classList.remove("on"));
    lens.classList.add("on");
    return;
  }
  const m = t.closest<HTMLElement>(".mk");
  if (m) activate(m);
}
function activate(m: HTMLElement) {
  if (!hooks) return;
  const { sk, sid, fly } = m.dataset;
  let acted = false;
  if (sk && sid) { hooks.select(sk as Parameters<AdvisorHooks["select"]>[0], sid); acted = true; }
  if (fly) { const [lon, lat, km] = fly.split(",").map(Number); if (isFinite(lon) && isFinite(lat)) { hooks.flyTo(lon, lat, isFinite(km) ? km : undefined); acted = true; } }
  if (acted && isPhone()) el!.classList.add("peek");
}

// map → charts
let raf = 0;
let pendingHit: { kind: "state" | "district" | "city"; id: string } | null = null;
function onMapHover(hit: { kind: "state" | "district" | "city"; id: string } | null) {
  pendingHit = hit;
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; applyMapHover(pendingHit); });
}
function marksFor(kind: string, id: string): HTMLElement[] {
  return Array.from(scroller.querySelectorAll<HTMLElement>(`[data-hk="${kind}"]`)).filter((m) => (m.dataset.hid ?? "").split(" ").includes(id));
}
function applyMapHover(hit: { kind: "state" | "district" | "city"; id: string } | null) {
  if (!el || el.hidden) return;
  scroller.querySelectorAll(".lit, .lit2").forEach((x) => x.classList.remove("lit", "lit2"));
  if (!hit) return;
  const main = marksFor(hit.kind, hit.id);
  main.forEach((m) => m.classList.add("lit"));
  let parentState: string | undefined;
  if (hit.kind === "district") parentState = districtById.get(hit.id)?.state;
  if (hit.kind === "city") parentState = cityById.get(hit.id)?.state;
  if (parentState) marksFor("state", parentState).forEach((m) => m.classList.add("lit2"));
  const cands = main.length ? main : parentState ? marksFor("state", parentState) : [];
  if (!cands.length || hot) return;
  const s = scroller.getBoundingClientRect();
  let best: HTMLElement | null = null, bestD = Infinity;
  for (const m of cands) {
    const r = m.getBoundingClientRect();
    if (r.height === 0) continue;
    if (r.bottom > s.top + 8 && r.top < s.bottom - 8) return; // already visible
    const d = r.top < s.top ? s.top - r.top : r.bottom - s.bottom;
    if (d < bestD) { bestD = d; best = m; }
  }
  if (best) {
    const r = best.getBoundingClientRect();
    scroller.scrollTo({ top: scroller.scrollTop + (r.top - s.top) - s.height / 2 + r.height / 2, behavior: "smooth" });
  }
}

export { ADVISORS };
