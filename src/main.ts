// Boot. Single-file build: data is already inlined (see core/data.ts). Web build: fetch the hashed data assets first.
import "./style.css";
import { initData } from "./core/data";

const bar = () => document.querySelector<HTMLElement>("#loading .lbar i");
async function boot() {
  if (import.meta.env.MODE === "web") {
    const { loadRaw } = await import("./core/data-web");
    const raw = await loadRaw((p) => { const b = bar(); if (b) b.style.width = Math.round(p * 40) + "%"; });
    initData(raw);
  }
  await import("./app");
}
boot().catch((e) => {
  console.error(e);
  const t = document.querySelector("#loading .ltxt"); if (t) t.textContent = "Could not load the map data. Please reload.";
});
