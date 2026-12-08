// Intro title card, with one-tap "Start here" tiles that each open a ready-made view (#95).
import { showLayerFor, type Selection } from "../state";
import { $, setLens } from "./hud";
import { select } from "./panel";
import { isPhone } from "./device";
import { OFFICIAL_DISTRICTS as OD } from "../core/official";

/** the "Start here" tiles: id, glyph, title, one-line subtitle */
export const START_TILES: [string, string, string, string][] = [
  ["history", "⏳&#xFE0E;", "4,600 years of empires", "Watch history play out"],
  ["ls2024", "🗳&#xFE0E;", "Lok Sabha 2024", "Who won every seat"],
  ["taj3d", "3D", "Taj Mahal in 3D", "Fly over it"],
  ["gdp", "📈&#xFE0E;", "India's GDP since 1950", "Growth, year by year"],
  ["find", "📍&#xFE0E;", "Find your district", "Search your hometown"],
];

/** what each tile opens, run once the card has started to fade */
const START: Record<string, () => void> = {
  // play from the first year (the timeline starts at 2600 BCE until the visitor moves it)
  history: () => { setLens("mode:history"); setTimeout(() => $("tlPlay").click(), 120); },
  ls2024: () => setLens("ls2024"),
  // select first, so the 3D view opens on the Taj (it flies to the selected wonder)
  taj3d: () => {
    const sel: Selection = { kind: "wonder", id: "taj-mahal" };
    showLayerFor(sel); select(sel);
    void import("./view3dctl").then((m) => m.enter3D());
  },
  // the Gold chip already opens GDP growth with its source note (#80)
  gdp: () => document.querySelector<HTMLElement>('#stats [data-stat="gold"]')?.click(),
  find: () => { if (isPhone()) $("btnSearch").click(); else $("search").focus(); },
};

export function initIntro(show: boolean) {
  const intro = $("intro");
  intro.innerHTML = `<div class="card"><div class="sub kicker">A view-and-explore atlas</div>
    <div class="big">indiaciv</div><div class="sub">India as a strategy map, from real data</div><div class="rule"></div>
    <p>All ${OD.count} districts on a hex map, with real data. Pick a place to start:</p>
    <div class="tiles">${START_TILES.map(([id, ic, t, s]) => `<button type="button" class="tile" data-start="${id}" data-track="start-${id}"><span class="ti" aria-hidden="true">${ic}</span><span class="tt">${t}</span><span class="ts">${s}</span></button>`).join("")}</div>
    <button class="btn go" id="btnExplore">Explore</button>
    <div class="hint">Drag to pan · scroll or pinch to zoom · click anything · press / to search</div>
    <div class="credits">Data: Census of India 2011, NFHS-5, MoSPI/RBI, IMD, Natural Earth, DataMeet, © OpenStreetMap contributors (ODbL), SRTM &amp; others — vintages in the Almanac. Inspired by Karpathy's USA map; original code &amp; art.</div></div>`;
  const close = () => { if (intro.classList.contains("gone")) return; intro.classList.add("gone"); setTimeout(() => (intro.style.display = "none"), 550); };
  $("btnExplore").onclick = close;
  intro.querySelector(".tiles")!.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-start]"); if (!b) return;
    close(); START[b.dataset.start!]?.();
  });
  intro.addEventListener("click", (e) => { if (e.target === intro) close(); });
  window.addEventListener("keydown", (e) => {
    if (intro.classList.contains("gone")) return;
    // Enter on a tile is that tile's click; anywhere else it is Explore
    if (e.key === "Escape" || (e.key === "Enter" && !(e.target as HTMLElement).closest?.("[data-start]"))) close();
  });
  if (!show) { intro.classList.add("gone"); intro.style.display = "none"; }
}
