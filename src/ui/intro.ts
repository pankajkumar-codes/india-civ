// Intro title card.
import { $, esc } from "./hud";
import { OFFICIAL_DISTRICTS as OD } from "../core/official";

export function initIntro(show: boolean) {
  const intro = $("intro");
  void esc;
  intro.innerHTML = `<div class="card"><div class="sub" style="font-size:13px;letter-spacing:.3em;text-transform:uppercase;color:#b08d57">A view-and-explore atlas</div>
    <div class="big">indiaciv</div><div class="sub">India as a strategy map, from real data</div><div class="rule"></div>
    <p>Hex terrain from the Himalaya to Kanyakumari. All ${OD.count} districts (official count, ${OD.asOf}), 237 cities with yields, GDP as gold, wonders and resources, over 100 lenses on people, prosperity, health and hazards, a 3D diorama, and a history mode that shows empires rising and falling.</p>
    <button class="btn go" id="btnExplore">Explore</button>
    <div class="hint">Drag to pan · scroll or pinch to zoom · click anything · press / to search</div>
    <div class="credits">Data: Census of India 2011, NFHS-5, MoSPI/RBI, IMD, Natural Earth, DataMeet, © OpenStreetMap contributors (ODbL), SRTM &amp; others — vintages in the Almanac. Inspired by Karpathy's USA map; original code &amp; art.</div></div>`;
  const close = () => { intro.classList.add("gone"); setTimeout(() => (intro.style.display = "none"), 550); };
  $("btnExplore").onclick = close;
  intro.addEventListener("click", (e) => { if (e.target === intro) close(); });
  window.addEventListener("keydown", (e) => { if (!intro.classList.contains("gone") && (e.key === "Enter" || e.key === "Escape")) close(); });
  if (!show) { intro.classList.add("gone"); intro.style.display = "none"; }

}
