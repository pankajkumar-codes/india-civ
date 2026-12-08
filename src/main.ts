// Boot. Single-file build: data is already inlined (see core/data.ts). Web build: fetch the hashed data assets first.
import { report } from "./core/report"; // first: starts catching failures before anything else runs
import "./style.css";
import "./ui/device";
import { initData, setLateLoader, setDetailLoader, loadDetails } from "./core/data";
import { DETAIL_FILES } from "./core/late";
import { trackView, initTracking } from "./core/track";
import { adoptViewQuery } from "./core/viewquery";

adoptViewQuery(); // a shared link's place, lens and mode: from the query into the hash (#99)
trackView(); // the page view, before any data loads (#94)

const bar = () => document.querySelector<HTMLElement>("#loading .lbar i");
// Web (hosted) build: a web app manifest + touch icon so "Add to Home Screen" gives a proper app (the single-file build has no sibling files)
if (import.meta.env.MODE === "web") {
  const link = (rel: string, href: string, extra: Record<string, string> = {}) => { const l = document.createElement("link"); l.rel = rel; l.href = href; for (const k in extra) l.setAttribute(k, extra[k]); document.head.appendChild(l); };
  link("manifest", "/manifest.webmanifest");
  link("apple-touch-icon", "/apple-touch-icon.png", { sizes: "180x180" });
  link("icon", "/icon-192.png", { type: "image/png", sizes: "192x192" });
}
async function boot() {
  if (import.meta.env.MODE === "web") {
    const { loadRaw, loadLate, loadDetail } = await import("./core/data-web");
    // a shared link that opens a place, a lens or an advisor shows details on its first paint, so fetch them alongside
    // the startup files (#74); otherwise they load once the map is up (app.ts)
    const linkNeedsDetails = /[#&](sel|lens|adv)=/.test(location.hash);
    if (linkNeedsDetails) for (const n of DETAIL_FILES) void loadDetail(n).catch(() => {}); // failures are reported by loadDetail
    const raw = await loadRaw((p) => { const b = bar(); if (b) b.style.width = Math.round(p * 40) + "%"; });
    initData(raw);
    setLateLoader(loadLate);
    setDetailLoader(loadDetail);
    if (linkNeedsDetails) await loadDetails();
  }
  await import("./app");
  try { initTracking((await import("./ui/hash")).applyingLink); } catch { /* counting must never break the page */ }
}
boot().catch((e) => {
  console.error(e);
  report("boot", e);
  const t = document.querySelector("#loading .ltxt"); if (t) t.textContent = "Could not load the map data. Please reload.";
});
