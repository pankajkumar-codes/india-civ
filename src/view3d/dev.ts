// Standalone harness: http://localhost:5173/src/view3d/dev.html  (?t=0..3 time of day, ?ex=1, ?cam=x,y,dist[,polar,azimuth], ?fly=x,y,dist, ?lens=1)
import { mount3D } from "./index";
const qs = new URLSearchParams(location.search);
const log = document.getElementById("log")!;
const t0 = performance.now();
const v = mount3D(document.getElementById("v")!, {
  timeOfDay: qs.has("t") ? +qs.get("t")! : undefined,
  onSelectCity: (id) => { log.textContent = "city: " + id; },
  onSelectHex: (c, r) => { log.textContent = `hex: ${c},${r}`; },
  onExit: () => { log.textContent = "exit requested"; },
});
const mountMs = performance.now() - t0;
if (qs.has("ex")) v.setExaggeration(+qs.get("ex")!);
if (qs.has("cam")) { const [x, y, d, p, a] = qs.get("cam")!.split(",").map(Number); v.setCamera(x, y, d, isNaN(p) ? undefined : p, isNaN(a) ? 0 : a); }
if (qs.has("fly")) { const [x, y, d] = qs.get("fly")!.split(",").map(Number); v.flyTo(x, y, d); }
Object.assign(window as unknown as Record<string, unknown>, { __v3d: v, __mountMs: mountMs });
// ?lens=1 : demo political lens (state colours, neighbours grey)
if (qs.has("lens")) {
  void Promise.all([import("../core/world"), import("../render/palette")]).then(([w, p]) => {
    v.setLens?.((i) => (w.stateIdx[i] ? p.POLITICAL[w.stateIdx[i] % p.POLITICAL.length] : "#8a8780"));
  });
}
