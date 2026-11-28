// Intro title card + About/credits dialog.
import { worldFile } from "../core/data";
import { $, esc } from "./hud";

export const CREDITS = {
  inspiration: "Inspired by Andrej Karpathy's \"USA civ\" map. Original implementation: all code and art here are procedurally drawn; no game assets, fonts, icons or text are used.",
  sources: [
    "Natural Earth (public domain) — country outlines and coastlines",
    "India state boundaries by DataMeet India community (CC BY 4.0)",
    "Census of India 2011 — population, literacy, sex ratio, urbanisation",
    "MoSPI / RBI Handbook of Statistics on Indian States — GSDP and per-capita income (latest available years)",
    "India Meteorological Department — normal annual rainfall by state",
    "Elevation & bathymetry: AWS Terrain Tiles (Mapzen terrarium) — SRTM (NASA), GMTED2010 (USGS), ETOPO1 (NOAA) and others",
    "UNESCO, NTCA, MoEFCC, Ramsar, Survey of India — heritage, reserves, wetlands and peaks",
    "Wikipedia and official sources for cities, wonders, parks, peaks and historical summaries (paraphrased)",
  ],
  disclaimer: "All figures are approximate and simplified for a game-style view; empire extents are rough sketches. Boundaries follow India's official depiction (J&K and Ladakh including PoK, Gilgit-Baltistan and Aksai Chin; Arunachal Pradesh in full), simplified to a hex grid — not a survey-grade map. Code is MIT-licensed; data keeps its source licenses.",
};

export function initIntro(show: boolean) {
  const intro = $("intro");
  const src = worldFile?.meta?.sources?.length ? worldFile.meta.sources.join(" · ") : "";
  void esc;
  intro.innerHTML = `<div class="card"><div class="sub" style="font-size:13px;letter-spacing:.3em;text-transform:uppercase;color:#b08d57">A view-and-explore atlas</div>
    <div class="big">India Civ</div><div class="sub">the subcontinent as a strategy map</div><div class="rule"></div>
    <p>Hex terrain from the Himalaya to Kanyakumari. Cities with yields, GDP as gold, industries as districts, plus wonders, resources, lenses for people and prosperity, and a history mode that shows empires rising and falling.</p>
    <button class="btn go" id="btnExplore">Explore</button>
    <div class="hint">Drag to pan · scroll or pinch to zoom · click anything · press / to search</div>
    <div class="credits">Data: Census of India, MoSPI/RBI, IMD, Natural Earth, DataMeet, SRTM &amp; others (approximate; see About). Inspired by Karpathy's USA map; original code &amp; art.</div></div>`;
  const close = () => { intro.classList.add("gone"); setTimeout(() => (intro.style.display = "none"), 550); };
  $("btnExplore").onclick = close;
  intro.addEventListener("click", (e) => { if (e.target === intro) close(); });
  window.addEventListener("keydown", (e) => { if (!intro.classList.contains("gone") && (e.key === "Enter" || e.key === "Escape")) close(); });
  if (!show) { intro.classList.add("gone"); intro.style.display = "none"; }

  const about = $("about");
  about.innerHTML = `<div class="mbox"><div class="mh">About India Civ<button class="btn round x" title="Close">✕</button></div><div class="mb">
    <p><b>India Civ</b> renders India's real geography and economy as a 4X-strategy-style hex map you can explore — no gameplay, just looking around.</p>
    <p>${esc(CREDITS.inspiration)}</p>
    <h3 style="font-family:Georgia,serif;color:#6a4a22;margin:12px 0 4px">Sources</h3><ul style="margin:0;padding-left:20px">${(src ? src.split(" · ").map((x) => "Map grid — " + x) : []).concat(CREDITS.sources).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
    <p class="muted" style="margin-top:12px">${esc(CREDITS.disclaimer)}</p>
    <h3 style="font-family:Georgia,serif;color:#6a4a22;margin:12px 0 4px">Controls</h3>
    <p style="margin:0">Drag / arrows / WASD to pan · wheel, pinch or +/− to zoom · double-click to zoom in · click a city, state, wonder or hex · <b>/</b> search · <b>Esc</b> close · the URL keeps your view so links are shareable.</p>
  </div></div>`;
  about.addEventListener("click", (e) => { const t = e.target as HTMLElement; if (t === about || t.closest(".x")) about.hidden = true; });
  $("btnAbout").onclick = () => (about.hidden = false);
}
