// Intro title card, with one-tap "Start here" tiles that each open a ready-made view (#95).
import { showLayerFor, type Selection } from "../state";
import { $, setLens } from "./hud";
import { select } from "./panel";
import { OFFICIAL_DISTRICTS as OD } from "../core/official";
import { openHometown, openView, PIN_SVG } from "./hometown";

/** the "Start here" tiles: id, glyph, title, one-line subtitle */
export const START_TILES: [string, string, string, string][] = [
  ["history", "⏳&#xFE0E;", "4,600 years of empires", "Watch history play out"],
  ["ls2024", "🗳&#xFE0E;", "Lok Sabha 2024", "Who won every seat"],
  ["taj3d", "3D", "Taj Mahal in 3D", "Fly over it"],
  ["gdp", "📈&#xFE0E;", "India's GDP since 1950", "Growth, year by year"],
  ["find", PIN_SVG, "Find your district", "Search your hometown"],
];

const visible = (el: Element | null): el is HTMLElement => !!el && (el as HTMLElement).getClientRects().length > 0;
/** keyboard focus goes to the first shown control of the view a tile opened, once it exists (up to 5 s) */
function focusWhenShown(selectors: string[], t0 = performance.now()) {
  const el = selectors.map((s) => document.querySelector(s)).find(visible);
  if (el) el.focus({ preventScroll: true });
  else if (performance.now() - t0 < 5000) requestAnimationFrame(() => focusWhenShown(selectors, t0));
}

/** what each tile opens. Each one also moves focus to that view's own control, so keyboard users carry on from there */
const START: Record<string, () => void> = {
  // play from the first year (the timeline starts at 2600 BCE until the visitor moves it)
  history: () => { setLens("mode:history"); const p = $("tlPlay"); p.focus({ preventScroll: true }); p.click(); },
  // the lens waits for the election details if they are still loading; its quick-bar button appears when it switches
  ls2024: () => { setLens("ls2024"); focusWhenShown(['#quickbar [data-lens="ls2024"]']); },
  // select first, so the 3D view opens on the Taj (it flies to the selected wonder)
  taj3d: () => {
    const sel: Selection = { kind: "wonder", id: "taj-mahal" };
    showLayerFor(sel); select(sel);
    void import("./view3dctl").then((m) => m.enter3D()).then(() => focusWhenShown(["#btn3d", "#view3d .v3d-exit"]));
  },
  // the Gold chip already opens GDP growth (#80); focused first, so closing the panel gives focus back to it
  gdp: () => { const g = document.querySelector<HTMLElement>('#stats [data-stat="gold"]'); g?.focus({ preventScroll: true }); g?.click(); },
  // "Where are you from?" (#96), with focus in its field
  find: () => openHometown(true, true),
};

export function initIntro(show: boolean) {
  const intro = $("intro");
  intro.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-labelledby="introTitle" tabindex="-1"><div class="sub kicker">A view-and-explore atlas</div>
    <div class="big" id="introTitle">indiaciv</div><div class="sub">India as a strategy map, from real data</div><div class="rule"></div>
    <p>All ${OD.count} districts on a hex map, with real data. Start here:</p>
    <div class="tiles">${START_TILES.map(([id, ic, t, s]) => `<button type="button" class="tile" data-start="${id}" data-track="start-${id}"><span class="ti" aria-hidden="true">${ic}</span><span class="tt">${t}</span><span class="ts">${s}</span></button>`).join("")}</div>
    <button class="btn go" id="btnExplore">Explore</button>
    <div class="hint">Drag to pan · scroll or pinch to zoom · click anything · press / to search</div>
    <div class="credits">Data: Census of India 2011, NFHS-5, MoSPI/RBI, IMD, Natural Earth, DataMeet, © OpenStreetMap contributors (ODbL), SRTM &amp; others — vintages in the Almanac. Inspired by Karpathy's USA map; original code &amp; art.</div></div>`;
  const card = intro.querySelector<HTMLElement>(".card")!;
  // while the card is up, the app behind it is out of the Tab order and hidden from screen readers
  const behind = () => Array.from($("app").children).filter((el) => el !== intro && el.id !== "loading") as HTMLElement[];
  const close = () => {
    if (intro.classList.contains("gone")) return;
    intro.classList.add("gone"); behind().forEach((el) => (el.inert = false));
    setTimeout(() => (intro.style.display = "none"), 550);
  };
  // Explore (the button, or Enter) goes on to ask where the visitor is from (#96); Escape and a click outside do not
  // From the keyboard (Enter, or the button pressed with a key) focus goes into its field; a click or tap leaves it
  // unfocused, so a phone does not pop up its keyboard uninvited
  const explore = (kb: boolean) => {
    const was = !intro.classList.contains("gone"); close(); if (!was) return;
    // a view a pasted link opened under the card (/#quiz, an advisor, a place's panel) gets the focus instead of the
    // prompt: its text field from the keyboard, else a button, so a tap does not pop up a phone's keyboard
    const v = openView(); if (!v) return openHometown(kb);
    ((kb && v.querySelector<HTMLElement>("input:not([type=hidden])")) || v.querySelector<HTMLElement>("button"))?.focus();
  };
  $("btnExplore").onclick = (e) => explore(e.detail === 0);
  intro.querySelector(".tiles")!.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-start]"); if (!b) return;
    close(); START[b.dataset.start!]?.();
  });
  intro.addEventListener("click", (e) => { if (e.target === intro) close(); });
  window.addEventListener("keydown", (e) => {
    if (intro.classList.contains("gone")) return;
    // Enter on a tile is that tile's click; anywhere else it is Explore
    if (e.key === "Escape") close();
    else if (e.key === "Enter" && !(e.target as HTMLElement).closest?.("[data-start]")) { e.preventDefault(); explore(true); }
  });
  // While the card is up, the map's shortcuts (L, A, R, arrows, +/-) must not change the view behind it, wherever focus
  // is (a click on the loading screen leaves it on the page): stop every key but Escape, Enter and Tab before any other
  // handler sees it. "/" opens search, as the card's hint says.
  window.addEventListener("keydown", (e) => {
    if (intro.classList.contains("gone") || e.key === "Escape" || e.key === "Enter" || e.key === "Tab") return;
    e.stopPropagation();
    if (e.key === "/") { e.preventDefault(); close(); $("search").getClientRects().length ? $("search").focus() : $("btnSearch").click(); }
  }, true);
  // Tab and Shift+Tab wrap inside the card
  card.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const els = Array.from(card.querySelectorAll<HTMLElement>("button")), first = els[0], last = els[els.length - 1], a = document.activeElement;
    if (e.shiftKey && (a === first || a === card)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  });
  if (!show) { intro.classList.add("gone"); intro.style.display = "none"; return; }
  behind().forEach((el) => (el.inert = true));
  // the card itself takes focus: the first Tab reaches the first tile, and Enter is still Explore
  card.focus({ preventScroll: true });
}
