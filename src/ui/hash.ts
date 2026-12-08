// URL hash <-> state (camera, lens, mode, year, selection) for shareable links.
import { app, emit, showLayerFor, type Selection } from "../state";
import { hasLens } from "../render/lens";
import { select } from "./panel";
import { clampView } from "../view";
import { YEAR_MIN, YEAR_MAX } from "./history";

let timer = 0, applying = false;
/** True while a link's state is being applied (at boot or pasted into the open tab): visit counts skip it (#94). */
export const applyingLink = () => applying;
export function writeHashSoon() {
  if (applying) return;
  clearTimeout(timer);
  timer = window.setTimeout(writeHashNow, 250);
}
/** Write the hash at once (and drop a pending write), so a link copied right after picking a place names that place (#97). */
export function writeHashNow() {
  clearTimeout(timer);
  if (applying) return;
  // a sandboxed srcdoc frame (the single-file build inside a chat) refuses replaceState: never let that stop the caller
  try { history.replaceState(null, "", viewHash()); } catch { /* the view code is built from state instead */ }
}
/** "#x=…" for the current camera, lens, mode, year, selection and advisor. */
export function viewHash(): string {
  const p = new URLSearchParams();
  p.set("x", app.cx.toFixed(1)); p.set("y", app.cy.toFixed(1)); p.set("z", app.s.toFixed(4));
  if (app.lens !== "terrain") p.set("lens", app.lens);
  if (app.lens.startsWith("elhist") && app.elYear !== 9999) p.set("ey", String(app.elYear));
  if (app.mode !== "map") { p.set("mode", app.mode); p.set("year", String(app.year)); }
  if (app.selection) p.set("sel", `${app.selection.kind}:${app.selection.id}`);
  if (app.advisor !== null) p.set("adv", app.advisor || "council");
  return "#" + p.toString();
}
/** advisor named in the hash ("" = the council list), or null */
export function hashAdvisor(): string | null {
  const v = new URLSearchParams(location.hash.slice(1)).get("adv");
  return v === null ? null : v === "council" ? "" : v;
}
/** after readHash: open the advisor the link names, or close an open one when it names none (app.ts listens) */
export function applyHashAdvisor() {
  const adv = hashAdvisor();
  if (adv !== null) window.dispatchEvent(new CustomEvent("open-advisor", { detail: adv }));
  else if (app.advisor !== null) window.dispatchEvent(new Event("close-advisor"));
}
export function readHash(): boolean {
  const h = location.hash.slice(1); if (!h) return false;
  const p = new URLSearchParams(h); applying = true;
  try {
    const x = parseFloat(p.get("x") ?? ""), y = parseFloat(p.get("y") ?? ""), z = parseFloat(p.get("z") ?? "");
    if (isFinite(x) && isFinite(y)) { app.cx = x; app.cy = y; }
    if (isFinite(z) && z > 0) app.s = z;
    clampView(); // a hand-edited or truncated link must still land on the map
    // election year first, so a new lens is built once with it; "lens" also re-renders the legend (setLens is a no-op
    // when the lens id is unchanged, so a year change on the same lens recolours through "elYear")
    const ey = parseInt(p.get("ey") ?? "", 10), ey2 = ey >= 1951 && ey <= 9999 ? ey : 9999;
    const yearChanged = ey2 !== app.elYear; app.elYear = ey2;
    // a parameter the link leaves out means its default (links never write defaults), so a link pasted into an open tab
    // lands where it would in a new tab (#67); at boot these are already the defaults
    const lens = p.get("lens"), lensOk = !!lens && hasLens(lens), want = lensOk ? lens! : "terrain", lensChanged = want !== app.lens;
    app.lens = want;
    if (lensChanged) { app.legendRange = null; app.previewRange = null; } // a legend filter belongs to the old lens, as in setLens
    if (yearChanged && !lensChanged) emit("elYear");
    if (lensOk || lensChanged || yearChanged) emit("lens");
    const mode = p.get("mode"); if (mode === "history") { app.mode = "history"; const yr = parseInt(p.get("year") ?? "", 10); if (isFinite(yr)) { app.year = Math.max(YEAR_MIN, Math.min(YEAR_MAX, yr)); app.yearTouched = true; } emit("mode"); emit("year"); }
    else if (app.mode !== "map") { app.mode = "map"; emit("mode"); }
    const sel = p.get("sel"); if (sel && sel.includes(":")) { const i = sel.indexOf(":"); const sl = { kind: sel.slice(0, i), id: sel.slice(i + 1) } as Selection; showLayerFor(sl); select(sl, !(isFinite(x) && isFinite(y))); } // keep an explicit camera from the link
    else if (app.selection) select(null); // a new link without a place closes the previous place's panel (#67)
    emit("camera");
  } finally { applying = false; }
  if (p.get("sel") && !app.selection) writeHashSoon(); // an unknown place was dropped: take it out of the address too (#68)
  return true;
}
