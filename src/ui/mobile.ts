// Phone chrome: compact one-row header (search icon + ☰ menu sheet), bottom-docked quick bar, legend pill,
// layers sheet, drag-to-dismiss bottom sheets, iOS gesture guards and the CSS size variables the layout uses.
import { app, emit, on } from "../state";
import { $, setLens } from "./hud";
import { isPhone, isLand, isTouch, applyDeviceClasses } from "./device";

const root = document.documentElement;
const appEl = () => $("app");

// ---------------- menu sheet ----------------
let menuOpen = false;
export function openMenu() {
  menuOpen = true; $("menuSheet").hidden = false; $("sheetScrim").hidden = false; $("btnMenu").setAttribute("aria-expanded", "true");
  setTimeout(() => $("menuSheet").querySelector<HTMLElement>("#menuBody button")?.focus({ preventScroll: true }), 60);
}
export function closeMenu() {
  if (!menuOpen) return; menuOpen = false; $("menuSheet").hidden = true; $("btnMenu").setAttribute("aria-expanded", "false");
  syncScrim();
}
// ---------------- layers sheet (phones: its own opaque sheet above everything, not a dropdown under the panel) ----------------
function layersOpen() { return !$("layers").hidden; }
function closeLayers() { $("layers").hidden = true; $("btnLayers").setAttribute("aria-expanded", "false"); syncScrim(); }
function syncScrim() { $("sheetScrim").hidden = !(menuOpen || (isPhone() && (layersOpen() || $("legend").classList.contains("open")))); }

/** move the action buttons + data chip between the top bar (desktop/tablet) and the ☰ menu (phones) */
function placeChrome() {
  const phone = isPhone();
  const acts = document.querySelector<HTMLElement>(".top-actions")!, body = $("menuBody"), tb = $("topbar"), asof = $("asof"), layers = $("layers");
  if (phone && acts.parentElement !== body) { body.appendChild(acts); acts.appendChild($("btnLayersM")); body.appendChild(asof); }
  if (!phone && acts.parentElement === body) { tb.appendChild(acts); appEl().insertBefore(asof, $("view3d")); closeMenu(); }
  // the layers list leaves its (low z-index) wrapper on phones so it can stack above the side panel / sheets
  if (phone && layers.parentElement !== appEl()) appEl().appendChild(layers);
  if (!phone && layers.parentElement !== $("layersWrap")) $("layersWrap").appendChild(layers);
  if (!phone) { root.classList.remove("searching"); $("legend").classList.remove("open"); }
  syncScrim();
}

function setVars() {
  const qb = $("quickbar"), tb = $("topbar");
  const qbh = isPhone() && qb.offsetParent ? qb.offsetHeight : 0;
  root.style.setProperty("--qb-h", qbh + "px");
  const tbh = tb.offsetHeight;
  root.style.setProperty("--tb-h", tbh + "px");
  // the 3D view's own controls sit between the app's header and the bottom chrome
  root.style.setProperty("--v3d-top", tbh + 8 + "px");
  root.style.setProperty("--v3d-bottom", (isPhone() ? qbh + 60 : 70) + "px");
}

// ---------------- drag-to-dismiss sheets ----------------
const SHEETS = ".modal > div, #panel, .adv, #menuSheet, #legend.open, #layers, #events.open";
const HANDLES = ".mh, .ph, .adv-h, .sh-h, #legend.open h5, #events h4";
function dismiss(sheet: HTMLElement) {
  if (sheet.id === "panel") sheet.querySelector<HTMLElement>(".close")?.click();
  else if (sheet.classList.contains("adv")) { if (!sheet.classList.contains("peek")) sheet.classList.add("peek"); else sheet.querySelector<HTMLElement>(".adv-x")?.click(); }
  else if (sheet.id === "menuSheet") closeMenu();
  else if (sheet.id === "legend") { sheet.classList.remove("open"); syncScrim(); }
  else if (sheet.id === "layers") closeLayers();
  else if (sheet.id === "events") sheet.classList.remove("open");
  else sheet.querySelector<HTMLElement>(".x")?.click();
}
function expand(sheet: HTMLElement) {
  if (sheet.id === "panel") sheet.classList.add("full");
  else if (sheet.classList.contains("adv")) sheet.classList.remove("peek");
}
function initSheetDrag() {
  document.addEventListener("pointerdown", (e) => {
    if (!isPhone() || e.pointerType === "mouse" || !e.isPrimary) return;
    const t = e.target as HTMLElement;
    if (t.closest("button, input, select, textarea, a, label, .mode-sw")) return;
    const handle = t.closest<HTMLElement>(HANDLES); if (!handle) return;
    const sheet = handle.closest<HTMLElement>(SHEETS); if (!sheet) return;
    if (isLand() && (sheet.id === "panel" || sheet.classList.contains("adv"))) return;
    const y0 = e.clientY; let dy = 0;
    sheet.style.transition = "none";
    const move = (ev: PointerEvent) => { if (ev.pointerId !== e.pointerId) return; dy = ev.clientY - y0; sheet.style.transform = dy > 0 ? `translateY(${dy}px)` : `translateY(${Math.max(-30, dy / 4)}px)`; };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      sheet.style.transition = ""; sheet.style.transform = "";
      if (dy > 70) dismiss(sheet);
      else if (dy < -30) expand(sheet);
      else if (Math.abs(dy) < 6 && sheet.id === "panel") sheet.classList.toggle("full"); // tap the handle: half <-> tall
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  });
}

export function initMobile() {
  // header: search icon expands the field over the bar; ☰ opens the menu sheet
  const inp = $<HTMLInputElement>("search");
  const closeSearch = () => { root.classList.remove("searching"); setVars(); };
  $("btnSearch").addEventListener("click", () => { closeMenu(); root.classList.add("searching"); inp.focus(); });
  $("btnSearchClose").addEventListener("pointerdown", (e) => e.preventDefault());
  $("btnSearchClose").addEventListener("click", () => { inp.value = ""; inp.blur(); $("results").classList.remove("open"); closeSearch(); });
  inp.addEventListener("blur", () => setTimeout(() => { if (isPhone() && document.activeElement !== inp) closeSearch(); }, 180));
  $("btnMenu").addEventListener("click", () => (menuOpen ? closeMenu() : openMenu()));
  // History and Advisors sit in the phone header, one tap away (#98); the menu keeps Advisors too
  const hist = $("btnHistM");
  // off goes back to the map with the lens the visitor had (history mode leaves app.lens as it was)
  hist.addEventListener("click", () => { closeMenu(); if (app.mode === "history") { app.mode = "map"; emit("mode"); } else setLens("mode:history"); });
  const syncHist = () => { const h = app.mode === "history"; hist.classList.toggle("on", h); hist.setAttribute("aria-pressed", String(h)); };
  on("mode", syncHist); syncHist();
  $("btnAdvM").addEventListener("click", () => { closeMenu(); $("btnAdvisors").click(); });
  $("menuClose").addEventListener("click", closeMenu);
  // any action in the menu closes it (after the button's own handler has run)
  $("menuBody").addEventListener("click", (e) => { if ((e.target as HTMLElement).closest("button")) setTimeout(closeMenu, 0); });
  $("sheetScrim").addEventListener("click", () => { closeMenu(); closeLayers(); $("legend").classList.remove("open"); syncScrim(); });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeMenu(); if (isPhone()) { closeLayers(); $("legend").classList.remove("open"); syncScrim(); } } });

  // the menu also opens the layers sheet (the floating Layers button sits under an open panel)
  const lm = document.createElement("button");
  lm.id = "btnLayersM"; lm.className = "btn"; lm.type = "button"; lm.innerHTML = `◫&#xFE0E;<span class="tl"> Map layers</span>`;
  lm.addEventListener("click", () => { $("layers").hidden = false; $("btnLayers").setAttribute("aria-expanded", "true"); setTimeout(syncScrim, 0); });
  document.querySelector(".top-actions")!.appendChild(lm);
  // layers sheet: a header with a close button (phones only, via CSS)
  const layers = $("layers");
  layers.insertAdjacentHTML("afterbegin", `<div class="sh-h"><span class="sh-t">Map layers</span><button class="btn round x" type="button" aria-label="Close layers">✕</button></div>`);
  layers.addEventListener("click", (e) => { if ((e.target as HTMLElement).closest(".sh-h .x")) closeLayers(); });
  $("btnLayers").addEventListener("click", () => { if (isPhone()) { closeMenu(); $("legend").classList.remove("open"); } setTimeout(syncScrim, 0); });
  // the legend pill expands into a sheet; tapping outside closes it
  $("legend").addEventListener("click", () => setTimeout(syncScrim, 0));
  document.addEventListener("pointerdown", (e) => {
    const t = e.target as Node;
    if (isPhone() && $("legend").classList.contains("open") && !$("legend").contains(t) && t !== $("sheetScrim")) { $("legend").classList.remove("open"); syncScrim(); }
    if (isPhone() && layersOpen() && !layers.contains(t) && !$("btnLayers").contains(t)) setTimeout(syncScrim, 0);
  });
  // a new selection / dialog closes the transient sheets
  on("select", () => { if (isPhone()) { closeLayers(); closeMenu(); } $("panel").classList.remove("full"); });

  // iOS: no page pinch-zoom / rubber-banding over the map (the map handles its own pinch)
  for (const ev of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false } as AddEventListenerOptions);
  document.addEventListener("touchmove", (e) => {
    // only scrollable panels may scroll; everything else (map, bars) stays put
    const t = e.target as HTMLElement;
    if (e.touches.length > 1 && !t.closest?.(".adv, .modal, #panel")) e.preventDefault();
  }, { passive: false });

  // touch wording for the onboarding hint
  if (isTouch()) $("hint").innerHTML = `<span>🖐&#xFE0E; Drag to pan</span><span>⇳ Pinch or double-tap to zoom</span><span>◉ Tap a city or district</span>`;

  const relayout = () => { applyDeviceClasses(); placeChrome(); setVars(); app.dirty = true; };
  window.addEventListener("resize", relayout);
  window.addEventListener("orientationchange", () => setTimeout(relayout, 250));
  window.visualViewport?.addEventListener("resize", () => setVars());
  if (typeof ResizeObserver === "function") { const ro = new ResizeObserver(setVars); ro.observe($("quickbar")); ro.observe($("topbar")); }
  on("mode", () => setTimeout(setVars, 30)); on("view3d", () => setTimeout(setVars, 30));
  initSheetDrag();
  relayout();
}

/** where the map stays visible when a selection opens the panel: camera offsets (px) and the free area */
export function panelInsets() {
  if (!isPhone()) {
    const wide = app.W > 900;
    return { offX: wide ? 185 : 0, offY: 0, aw: app.W - (wide ? 420 : 40), ah: app.H - 160 };
  }
  const tb = $("topbar").offsetHeight;
  if (isLand()) { const pw = Math.min(400, app.W * 0.5); return { offX: pw / 2, offY: -tb / 4, aw: app.W - pw - 30, ah: app.H - tb - 70 }; }
  const sheet = app.H * 0.52, free = app.H - sheet - tb;
  return { offX: 0, offY: sheet / 2 - tb / 2, aw: app.W - 30, ah: free - 30 };
}
