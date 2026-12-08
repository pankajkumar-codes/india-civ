// Daily "Guess the district" quiz (#100). One district a day, the same for everyone, new at midnight IST. The player
// sees the district's shape and a first clue, and has six guesses; each wrong guess shows how far off it was and
// in which direction, marks it on a small map of India and adds a clue. Everything is built from the map's own data
// (districts.json, world.json). Guesses, progress and the streak stay in this browser and are never sent; the visit
// counts (src/core/track.ts, docs/ANALYTICS.md) see only the Quiz button click (`click` `quiz`), the dialog opening
// (`open` `quiz`) and, after "Show on the map", a district panel opening (`select` `district`, not which one).
// This module, its CSS and the detail fields it reads load only when the quiz is first opened.
import "./quiz.css";
import { app, emit, showLayerFor } from "../state";
import { districts, districtById, stateById, loadDetails } from "../core/data";
import { districtIdx, districtIdOf, districtGeoById, stateIdx, COLS, ROWS, cellX, cellY, cellAt, inGrid, HW, R, CORNER, MAP_W, MAP_H, MAP_X0, MAP_Y0 } from "../core/world";
import type { DistrictInfo } from "../core/types";
import { $, esc } from "./hud";
import { dialogFocus } from "./a11y";
import { puzzleNo, msToNext, answerFor, km, bearing8, square, stats, tone, clues, canAnswer, ARROWS, DIRS, type Day, type Saved } from "./quizcore";
import { select } from "./panel";
import { toast } from "./view3dctl";

export const MAX_GUESSES = 6;
const STORE = "indiaciv.quiz.v1";


/** districts that can be the answer: drawn on the map with enough hexes to have a shape, and with their own Census 2011
 *  figures (a district carved out after 2011 shows its parent's figures, so it would give the wrong clues) */
export function pool(): DistrictInfo[] {
  return districts.filter((d) => (districtGeoById.get(d.id)?.cells ?? 0) >= 6 && d.census2011?.population && typeof d.census2011.literacy === "number" && isFinite(d.lat) && isFinite(d.lon) && canAnswer(d, stName))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}
/** districts a player can guess: every district drawn on the map */
const guessable = () => districts.filter((d) => districtGeoById.has(d.id) && isFinite(d.lat) && isFinite(d.lon));

const n0 = (v: number) => Math.round(v).toLocaleString("en-IN");
const stName = (id: string) => stateById.get(id)?.name ?? id;
const cluesOf = (d: DistrictInfo) => clues(d, stName);

// ---------- saved progress (this browser only) ----------
function loadSaved(): Saved {
  try { const s = JSON.parse(localStorage.getItem(STORE) ?? "null"); if (s && typeof s.days === "object") return s; } catch { /* private mode or bad JSON */ }
  return { days: {} };
}
function save(s: Saved) {
  // keep about a year of days, so the record never grows without bound
  const keys = Object.keys(s.days).map(Number).sort((a, b) => b - a);
  for (const k of keys.slice(400)) delete s.days[k];
  try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* storage full or blocked: the game still works this visit */ }
}

// ---------- drawing ----------
/** the answer's hexes, drawn to fit a canvas (no names, no neighbours) */
function drawShape(cv: HTMLCanvasElement, d: DistrictInfo) {
  const g0 = districtGeoById.get(d.id); if (!g0) return;
  const css = cv.clientWidth || 160, dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = cv.height = Math.round(css * dpr);
  const g = cv.getContext("2d")!, pad = R * 1.5, w = g0.x1 - g0.x0 + 2 * pad, h = g0.y1 - g0.y0 + 2 * pad;
  const s = (cv.width * 0.9) / Math.max(w, h), ox = (cv.width - w * s) / 2 - (g0.x0 - pad) * s, oy = (cv.height - h * s) / 2 - (g0.y0 - pad) * s;
  g.clearRect(0, 0, cv.width, cv.height);
  g.beginPath();
  const c0 = Math.max(0, Math.floor((g0.x0 - MAP_X0) / HW) - 1), c1 = Math.min(COLS - 1, Math.ceil((g0.x1 - MAP_X0) / HW) + 1);
  for (let r = 0; r < ROWS; r++) {
    const y = cellY(r); if (y < g0.y0 - R || y > g0.y1 + R) continue;
    for (let c = c0; c <= c1; c++) {
      if (districtIdx[r * COLS + c] !== g0.k) continue;
      const x = cellX(c, r);
      for (let k = 0; k < 6; k++) { const px = ox + (x + CORNER[k][0] * R * 1.02) * s, py = oy + (y + CORNER[k][1] * R * 1.02) * s; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
      g.closePath();
    }
  }
  g.fillStyle = g.strokeStyle = "#b8862e"; g.lineWidth = Math.max(1, s * 0.4); g.fill(); g.stroke(); // the stroke closes hairline seams between hexes
}

/** a small map of India: each pixel knows its hex, so a tap picks the district under it */
/** pixel -> hex lookups by canvas size, kept across guesses (building one runs cellAt for every pixel) */
const cellCache = new Map<string, Int32Array>();
class Mini {
  cv: HTMLCanvasElement; cell = new Int32Array(0); w = 0; h = 0;
  constructor(cv: HTMLCanvasElement) { this.cv = cv; cv.style.aspectRatio = `${MAP_W} / ${MAP_H}`; }
  layout() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), cssW = this.cv.clientWidth || 260;
    const w = Math.round(cssW * dpr), h = Math.round(w * MAP_H / MAP_W);
    if (w === this.w && h === this.h) return false; this.w = w; this.h = h;
    this.cv.width = w; this.cv.height = h; // its CSS height follows from its aspect-ratio, so a resize never stretches it
    const key = `${w}x${h}`, hit = cellCache.get(key);
    if (hit) { this.cell = hit; return true; }
    this.cell = new Int32Array(w * h).fill(-1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [c, r] = cellAt(MAP_X0 + ((x + 0.5) / w) * MAP_W, MAP_Y0 + ((y + 0.5) / h) * MAP_H);
      if (inGrid(c, r)) { const i = r * COLS + c; if (stateIdx[i]) this.cell[y * w + x] = i; }
    }
    cellCache.clear(); cellCache.set(key, this.cell); // one size at a time is enough
    return true;
  }
  /** district id under a point in CSS pixels, or "" */
  at(px: number, py: number) {
    const b = this.cv.getBoundingClientRect(), x = Math.floor(((px - b.left) / b.width) * this.w), y = Math.floor(((py - b.top) / b.height) * this.h);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return "";
    // a tap may land on a border pixel: look a few pixels around for the nearest district
    for (let rad = 0; rad <= 3; rad++) for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) continue;
      const i = this.cell[yy * this.w + xx]; if (i >= 0 && districtIdx[i]) { const id = districtIdOf(districtIdx[i]); if (id) return id; }
    }
    return "";
  }
  /** paint: land by state in two muted shades, marked districts in their colour */
  draw(marks: Map<number, string>) {
    this.layout();
    const g = this.cv.getContext("2d")!, img = g.createImageData(this.w, this.h), px = img.data;
    const shade = [[214, 196, 150], [199, 178, 128], [226, 210, 168], [190, 170, 122]];
    for (let p = 0; p < this.cell.length; p++) {
      const i = this.cell[p]; if (i < 0) continue;
      const m = marks.get(districtIdx[i]);
      const col = m ? hex(m) : shade[stateIdx[i] % 4];
      px[p * 4] = col[0]; px[p * 4 + 1] = col[1]; px[p * 4 + 2] = col[2]; px[p * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }
}
const hex = (s: string) => [1, 3, 5].map((k) => parseInt(s.slice(k, k + 2), 16));
const COL = { win: "#2e8b3e", near: "#d8b02a", mid: "#d9772b", far: "#b8332b", pick: "#2f6f9e" } as const;

// ---------- the dialog ----------
let inited = false, mini: Mini | null = null, picked = "", today = 0, answer: DistrictInfo | null = null, rec: Day = { g: [] };
let saved: Saved = { days: {} }, timer = 0, ro: ResizeObserver | null = null;
const byName = () => guessable().map((d) => ({ d, label: `${d.name}, ${stName(d.state)}`, key: `${d.name} ${stName(d.state)}`.toLowerCase().replace(/,/g, " ").replace(/\s+/g, " ") }));
let names: ReturnType<typeof byName> = [];

function init() {
  if (inited) return; inited = true;
  const m = $("quiz");
  m.innerHTML = `<div class="mbox quiz-box" role="dialog" aria-modal="true" aria-labelledby="quizTitle"><div class="mh"><span id="quizTitle">Guess the district</span><button class="btn round x" aria-label="Close">✕</button></div><div class="mb" id="quizBody"></div><div id="quizLive" class="sr" role="status" aria-live="polite"></div></div>`;
  m.addEventListener("click", (e) => { const t = e.target as HTMLElement; if (t === m || t.closest(".x")) close(); });
  dialogFocus(m);
  // however it closes (✕, backdrop, the app's Escape), stop the countdown and the resize watch
  new MutationObserver(() => { if (m.hidden) { clearInterval(timer); ro?.disconnect(); } }).observe(m, { attributes: true, attributeFilter: ["hidden"] });
}
function close() { $("quiz").hidden = true; }

export async function openQuiz() {
  init();
  const m = $("quiz"), body = $("quizBody");
  m.hidden = false;
  body.innerHTML = `<p class="muted">Loading today's district…</p>`;
  await loadDetails(); // the clues use Census 2011 fields that load after the map appears
  if (m.hidden) return;
  const now = Date.now(); today = puzzleNo(now);
  // a ?quiz=N link (or the debug page) can open an earlier puzzle; never a future one
  const want = parseInt(new URLSearchParams(location.search).get("quiz") ?? "", 10);
  const n = want >= 1 && want <= today ? want : today;
  answer = answerFor(n, pool()); names = byName(); saved = loadSaved();
  rec = saved.days[n] ?? { g: [] }; saved.days[n] = rec; picked = "";
  if (n !== today && !rec.done) rec.late = true; // an earlier day's puzzle, played late: kept out of the streak
  if (app.debug) Object.assign(window as unknown as Record<string, unknown>, { __quiz: { n, answer: answer.id, name: answer.name } });
  render(n);
}

function render(n: number) {
  const a = answer!, body = $("quizBody"), cl = cluesOf(a), wrong = rec.g.filter((id) => id !== a.id).length;
  const shown = rec.done ? cl.length : Math.min(cl.length, 1 + wrong);
  const rows = rec.g.map((id, k) => {
    const d = districtById.get(id); if (!d) return "";
    const dist = id === a.id ? 0 : Math.max(1, Math.round(km(d, a))), b = bearing8(d, a), same = d.state === a.state;
    return `<li class="${tone(dist)}"><b>${k + 1}.</b> <span class="qn">${esc(d.name)}, ${esc(stName(d.state))}</span><span class="qd">${dist === 0 ? "Correct!" : `${n0(dist)} km <span aria-hidden="true">${ARROWS[b]}</span><span class="sr">to the ${DIRS[b]}</span>${same ? " · same state" : ""}`}</span></li>`;
  }).join("");
  const left = MAX_GUESSES - rec.g.length;
  body.innerHTML = `
    <div class="qtop">
      <figure class="qshape"><canvas id="quizShape" role="img" aria-label="The outline of today's district, not to scale"></canvas><figcaption>Puzzle #${n} · its shape on the map</figcaption></figure>
      <ol class="qclues">${cl.slice(0, shown).map((c) => `<li><span>${esc(c.label)}</span>${esc(c.text)}</li>`).join("")}${shown < cl.length ? `<li class="lock">${cl.length - shown} more clue${cl.length - shown > 1 ? "s" : ""} after wrong guesses</li>` : ""}</ol>
    </div>
    ${rec.done ? endCard(n) : `
    <div class="qform">
      <div class="qin"><input id="quizIn" type="text" autocomplete="off" spellcheck="false" placeholder="Type a district, or tap the map" aria-label="Your guess: a district name" role="combobox" aria-controls="quizSug" aria-autocomplete="list" aria-expanded="false" /><div id="quizSug" role="listbox" aria-label="Matching districts" hidden></div></div>
      <button class="btn go" id="quizGo" disabled>Guess</button>
    </div>
    <p class="muted" id="quizLeft">${left} guess${left === 1 ? "" : "es"} left. Each guess shows how far it is from the answer and which way to go.</p>`}
    <ol class="qguesses" aria-label="Your guesses">${rows}</ol>
    <canvas id="quizMap" class="qmap" role="img" aria-label="Map of India with your guesses marked. Tap a district to pick it."></canvas>
    <p class="src">Districts and Census 2011 figures from this map's data (see Sources). Your progress stays in this browser.</p>`;
  drawShape($("quizShape") as HTMLCanvasElement, a);
  mini = new Mini($("quizMap") as HTMLCanvasElement);
  paintMini();
  // repaint at the new size when the window (and so the dialog) is resized
  ro?.disconnect(); ro = new ResizeObserver(() => { if (!$("quiz").hidden && mini?.cv.isConnected && mini.cv.clientWidth && mini.layout()) paintMini(); }); ro.observe(mini.cv);
  if (!rec.done) wireForm(n); else wireEnd(n);
}

function marks() {
  const m = new Map<number, string>(), a = answer!;
  for (const id of rec.g) { const d = districtById.get(id), g = districtGeoById.get(id); if (d && g) m.set(g.k, COL[tone(id === a.id ? 0 : km(d, a))]); }
  if (rec.done) { const g = districtGeoById.get(a.id); if (g) m.set(g.k, COL.win); }
  if (picked && !rec.g.includes(picked)) { const g = districtGeoById.get(picked); if (g) m.set(g.k, COL.pick); }
  return m;
}
const paintMini = () => mini?.draw(marks());

function wireForm(n: number) {
  const inp = $("quizIn") as HTMLInputElement, sug = $("quizSug"), go = $("quizGo") as HTMLButtonElement;
  let hits: typeof names = [], active = -1;
  const setPick = (id: string) => { picked = id; const d = districtById.get(id); inp.value = d ? `${d.name}, ${stName(d.state)}` : ""; go.disabled = !id; hide(); paintMini(); };
  const hide = () => { sug.innerHTML = ""; sug.hidden = true; inp.setAttribute("aria-expanded", "false"); active = -1; };
  const show = () => {
    const q = inp.value.toLowerCase().replace(/,/g, " ").replace(/\s+/g, " ").trim(); picked = ""; go.disabled = true; // "Pune, Maharashtra" reads as "pune maharashtra"
    if (!q) { hide(); paintMini(); return; }
    hits = names.filter((x) => x.key.startsWith(q) || x.d.name.toLowerCase().startsWith(q)).concat(names.filter((x) => !x.key.startsWith(q) && !x.d.name.toLowerCase().startsWith(q) && x.key.includes(q))).slice(0, 7);
    const exact = hits.filter((x) => (x.d.name.toLowerCase() === q || x.key === q) && !rec.g.includes(x.d.id));
    if (exact.length === 1) { picked = exact[0].d.id; go.disabled = false; }
    sug.innerHTML = hits.map((x, k) => `<div role="option" aria-selected="false" id="quizOpt${k}" data-id="${esc(x.d.id)}"${rec.g.includes(x.d.id) ? ' aria-disabled="true"' : ""}>${esc(x.label)}${rec.g.includes(x.d.id) ? " <i>(guessed)</i>" : ""}</div>`).join("") || `<div class="none">No district by that name</div>`;
    sug.hidden = false; inp.setAttribute("aria-expanded", "true"); active = -1; inp.removeAttribute("aria-activedescendant");
    paintMini();
  };
  inp.addEventListener("input", show);
  inp.addEventListener("keydown", (e) => {
    const opts = Array.from(sug.querySelectorAll<HTMLElement>("[role=option]"));
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && opts.length) {
      e.preventDefault(); active = (active + (e.key === "ArrowDown" ? 1 : opts.length - 1)) % opts.length;
      opts.forEach((o, k) => { o.classList.toggle("on", k === active); o.setAttribute("aria-selected", String(k === active)); }); inp.setAttribute("aria-activedescendant", opts[active].id);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const ok = (o?: HTMLElement) => !!o && o.getAttribute("aria-disabled") !== "true";
      if (active >= 0 && opts[active]) { if (ok(opts[active])) setPick(opts[active].dataset.id!); else say("Already guessed."); }
      else if (picked) guess(n);
      else if (opts.length === 1 && ok(opts[0])) setPick(opts[0].dataset.id!);
    } else if (e.key === "Escape" && !sug.hidden && sug.childElementCount > 0) { e.preventDefault(); e.stopPropagation(); hide(); }
  });
  sug.addEventListener("click", (e) => { const o = (e.target as HTMLElement).closest<HTMLElement>("[role=option]"); if (o && o.getAttribute("aria-disabled") !== "true") { setPick(o.dataset.id!); inp.focus(); } });
  go.addEventListener("click", () => guess(n));
  ($("quizMap") as HTMLCanvasElement).addEventListener("click", (e) => { const id = mini?.at(e.clientX, e.clientY); if (id && !rec.g.includes(id)) setPick(id); });
  if (!matchMedia("(pointer: coarse)").matches) inp.focus({ preventScroll: true });
}

function guess(n: number) {
  const id = picked; if (!id || rec.g.includes(id) || rec.done) return;
  rec.g.push(id); picked = "";
  if (id === answer!.id) { rec.done = true; rec.won = true; }
  else if (rec.g.length >= MAX_GUESSES) { rec.done = true; rec.won = false; }
  save(saved); render(n);
  // the dialog is redrawn, so tell screen readers what the guess gave
  const d = districtById.get(id)!, a = answer!, b = bearing8(d, a), cl = cluesOf(a), wrong = rec.g.filter((x) => x !== a.id).length;
  say(rec.won ? `Correct! ${a.name} in ${rec.g.length}.` : `${d.name}: ${n0(Math.max(1, km(d, a)))} km, go ${DIRS[b]}${d.state === a.state ? ", same state" : ""}.${rec.done ? ` Out of guesses. It was ${a.name}, ${stName(a.state)}.` : ` New clue, ${cl[Math.min(cl.length - 1, wrong)].label}: ${cl[Math.min(cl.length - 1, wrong)].text}`}`);
  const focusEl = rec.done ? document.querySelector<HTMLElement>("#quizShare") : $("quizIn"); focusEl?.focus({ preventScroll: true });
}

/** a polite announcement for screen readers (cleared first so the same words are read again) */
function say(t: string) { const el = document.getElementById("quizLive"); if (!el) return; el.textContent = ""; setTimeout(() => { el.textContent = t; }, 50); }

function shareText(n: number) {
  const a = answer!, sq = rec.g.map((id) => { const d = districtById.get(id); return d ? square(id === a.id ? 0 : km(d, a)) : ""; }).join("");
  const base = import.meta.env.MODE === "web" ? location.origin + "/" : "https://indiaciv.3yp.workers.dev/";
  return `indiaciv daily district #${n}: ${rec.won ? `${rec.g.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`}\n${sq}\n${base}?quiz#quiz`; // ?quiz: the quiz's own preview card (#99)
}
const fmtLeft = (ms: number) => { const m = Math.max(0, Math.ceil(ms / 60000)); return `${Math.floor(m / 60)} h ${m % 60} min`; };

function endCard(n: number) {
  const a = answer!, st = stats(saved, today);
  return `<div class="qend ${rec.won ? "won" : "lost"}">
    <p class="qres">${rec.won ? `Got it in ${rec.g.length}!` : "Out of guesses."} ${n === today ? "Today's district" : `Puzzle #${n}`} is <b>${esc(a.name)}</b>, ${esc(stName(a.state))}.</p>
    <pre class="qshare" aria-label="Your result to share">${esc(shareText(n))}</pre>
    <div class="qbtns"><button class="btn go" id="quizShare">Share result</button><button class="btn" id="quizShow">Show ${esc(a.name)} on the map</button></div>
    <div class="qstats"><span><b>${st.played}</b>played</span><span><b>${st.played ? Math.round((st.won / st.played) * 100) : 0}%</b>won</span><span><b>${st.cur}</b>streak</span><span><b>${st.best}</b>best streak</span></div>
    <p class="muted">${n === today ? `Next district in <span id="quizNext">${fmtLeft(msToNext(Date.now()))}</span> (midnight IST).` : `This was puzzle #${n}. <a href="${location.pathname}#quiz">Play today's</a>.`}</p>
  </div>`;
}

function wireEnd(n: number) {
  $("quizShare").addEventListener("click", async () => {
    const text = shareText(n);
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ text }); return; } catch (e) { if ((e as Error)?.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(text); toast("Result copied. Paste it anywhere to share."); }
    catch { const pre = document.querySelector<HTMLElement>(".qshare"); if (pre) { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s?.removeAllRanges(); s?.addRange(r); } toast("Select the text above and copy it to share."); }
  });
  $("quizShow").addEventListener("click", () => {
    close();
    if (app.mode !== "map") { app.mode = "map"; emit("mode"); }
    const sel = { kind: "district", id: answer!.id } as const; showLayerFor(sel); select(sel);
  });
  clearInterval(timer);
  timer = window.setInterval(() => {
    const el = document.getElementById("quizNext"); if (!el || $("quiz").hidden) { clearInterval(timer); return; }
    if (puzzleNo(Date.now()) === n) { el.textContent = fmtLeft(msToNext(Date.now())); return; }
    // midnight IST passed with the dialog open: the next puzzle is out
    clearInterval(timer);
    const p = el.parentElement!; p.innerHTML = `A new district is ready. <button class="btn go" id="quizNew">Play it</button>`;
    $("quizNew").addEventListener("click", () => void openQuiz()); say("A new district is ready.");
  }, 30_000);
}

