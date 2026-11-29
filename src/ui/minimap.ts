// Minimap: overview bitmap + viewport rectangle; click/drag to move camera.
import { app, on, emit } from "../state";
import { MAP_X0, MAP_Y0, MAP_W, MAP_H } from "../core/world";
import type { TerrainLayer } from "../render/terrain";
import { INDIA_BOX, stopMotion } from "../view";
import { $ } from "./hud";

let layer: TerrainLayer; let cv: HTMLCanvasElement; let ctx: CanvasRenderingContext2D;
let mw = 200, mh = 220, k = 1, ox = 0, oy = 0; // k = minimap px per km over India box
let lastKey = "";
function layout() {
  const b = INDIA_BOX, pad = 120; const w = b.x1 - b.x0 + pad * 2, h = b.y1 - b.y0 + pad * 2;
  mw = app.W < 900 ? 150 : 190; k = mw / w; mh = Math.round(h * k); ox = b.x0 - pad; oy = b.y0 - pad;
  cv.style.width = mw + "px"; cv.style.height = mh + "px"; cv.width = mw * app.dpr; cv.height = mh * app.dpr;
  document.documentElement.style.setProperty("--mm-h", mh + "px");
  lastKey = "";
}
export function initMinimap(l: TerrainLayer) {
  layer = l; cv = $<HTMLCanvasElement>("minimap"); ctx = cv.getContext("2d")!;
  layout(); on("resize", layout);
  let drag = false;
  const move = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); app.cx = ox + (e.clientX - r.left) / k; app.cy = oy + (e.clientY - r.top) / k; stopMotion(); emit("camera"); };
  cv.addEventListener("pointerdown", (e) => { drag = true; cv.setPointerCapture(e.pointerId); move(e); });
  cv.addEventListener("pointermove", (e) => { if (drag) move(e); });
  cv.addEventListener("pointerup", () => (drag = false)); cv.addEventListener("pointercancel", () => (drag = false));
}
export function drawMinimap() {
  if (!cv || cv.offsetParent === null) return;
  const key = `${app.cx.toFixed(1)}|${app.cy.toFixed(1)}|${app.s.toFixed(4)}|${layer.overview.width}|${app.lens}|${layer.version}`;
  if (key === lastKey) return; lastKey = key;
  const d = app.dpr; ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.fillStyle = "#0e2a4a"; ctx.fillRect(0, 0, mw, mh);
  const ov = layer.overview, sc = layer.ovScale;
  ctx.drawImage(ov, (MAP_X0 - ox) * k, (MAP_Y0 - oy) * k, (ov.width / sc) * k, (ov.height / sc) * k);
  void MAP_W; void MAP_H;
  const vw = app.W / app.s, vh = app.H / app.s;
  const x = (app.cx - vw / 2 - ox) * k, y = (app.cy - vh / 2 - oy) * k;
  ctx.fillStyle = "rgba(255,224,138,0.12)"; ctx.fillRect(x, y, vw * k, vh * k);
  ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, Math.max(3, vw * k), Math.max(3, vh * k));
}
