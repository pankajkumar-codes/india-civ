// Camera: pan/zoom/inertia/fly-to + input handling.
import { app, emit } from "./state";
import { HW, stateGeo, MAP_X0, MAP_Y0, MAP_W, MAP_H, COLS, ROWS, stateIdx, cellX, cellY } from "./core/world";

// India bounding box (from state cells)
let ix0 = 1e9, iy0 = 1e9, ix1 = -1e9, iy1 = -1e9;
for (let r = 0; r < ROWS; r += 2) for (let c = 0; c < COLS; c += 2) if (stateIdx[r * COLS + c]) { const x = cellX(c, r), y = cellY(r); ix0 = Math.min(ix0, x); ix1 = Math.max(ix1, x); iy0 = Math.min(iy0, y); iy1 = Math.max(iy1, y); }
if (ix0 > ix1) { ix0 = MAP_X0; iy0 = MAP_Y0; ix1 = MAP_X0 + MAP_W; iy1 = MAP_Y0 + MAP_H; }
export const INDIA_BOX = { x0: ix0, y0: iy0, x1: ix1, y1: iy1 };
void stateGeo;

export const fitScale = () => Math.min(app.W / (ix1 - ix0), (app.H - 60) / (iy1 - iy0)) * 0.94;
export const minScale = () => fitScale() * 0.6;
export const maxScale = () => Math.max(app.W, 500) / (5.5 * HW);
const clampS = (s: number) => Math.max(minScale(), Math.min(maxScale(), s));
function clampPos() {
  const m = 200 / app.s;
  app.cx = Math.max(MAP_X0 - m, Math.min(MAP_X0 + MAP_W + m, app.cx));
  app.cy = Math.max(MAP_Y0 - m, Math.min(MAP_Y0 + MAP_H + m, app.cy));
}
/** a view read from a link: keep the zoom inside its limits; a centre outside India's bounding box opens the home view */
export function clampView() {
  if (!(app.cx >= ix0 && app.cx <= ix1 && app.cy >= iy0 && app.cy <= iy1)) { homeView(); return; }
  app.s = clampS(app.s);
}
export function homeView() { app.s = fitScale(); app.cx = (ix0 + ix1) / 2; app.cy = (iy0 + iy1) / 2 + 20 / app.s; }

let vx = 0, vy = 0; // inertia px/ms
let zoomTarget: { s: number; ax: number; ay: number } | null = null;
let fly: { x0: number; y0: number; s0: number; x1: number; y1: number; s1: number; t0: number; dur: number } | null = null;

export function zoomBy(f: number, ax = app.W / 2, ay = app.H / 2) {
  fly = null; const base = zoomTarget ? zoomTarget.s : app.s;
  zoomTarget = { s: clampS(base * f), ax, ay }; app.dirty = true;
}
export function flyTo(x: number, y: number, s?: number) {
  const s1 = clampS(s ?? Math.max(app.s, fitScale() * 6));
  const dist = Math.hypot(x - app.cx, y - app.cy) * Math.min(app.s, s1);
  fly = { x0: app.cx, y0: app.cy, s0: app.s, x1: x, y1: y, s1, t0: performance.now(), dur: Math.min(2200, 700 + dist * 0.6) };
  vx = vy = 0; zoomTarget = null; app.dirty = true;
}
export function stopMotion() { vx = vy = 0; fly = null; zoomTarget = null; }
export function screenToWorld(sx: number, sy: number): [number, number] { return [(sx - app.W / 2) / app.s + app.cx, (sy - app.H / 2) / app.s + app.cy]; }

/** advance animations; returns true if camera moved */
export function stepCamera(dt: number, now: number): boolean {
  let moved = false;
  if (fly) {
    const t = Math.min(1, (now - fly.t0) / fly.dur), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const d = Math.hypot(fly.x1 - fly.x0, fly.y1 - fly.y0);
    const sMid = Math.min(fly.s0, fly.s1, Math.max(minScale(), (app.W * 0.8) / Math.max(1, d)));
    const ls = Math.log(fly.s0) + (Math.log(fly.s1) - Math.log(fly.s0)) * e;
    const bump = Math.max(0, Math.log(Math.min(fly.s0, fly.s1)) - Math.log(sMid));
    app.s = Math.exp(ls - bump * Math.sin(Math.PI * e));
    app.cx = fly.x0 + (fly.x1 - fly.x0) * e; app.cy = fly.y0 + (fly.y1 - fly.y0) * e;
    if (t >= 1) fly = null; moved = true;
  }
  if (zoomTarget) {
    const { s: ts, ax, ay } = zoomTarget; const [wx, wy] = screenToWorld(ax, ay);
    const k = 1 - Math.pow(0.0001, dt / 1000 * 1.6); let ns = app.s + (ts - app.s) * Math.min(1, k * 1.0 + 0.12);
    if (Math.abs(ns - ts) / ts < 0.002) { ns = ts; zoomTarget = null; }
    app.s = ns; app.cx = wx - (ax - app.W / 2) / app.s; app.cy = wy - (ay - app.H / 2) / app.s; moved = true;
  }
  if (Math.abs(vx) + Math.abs(vy) > 0.01 && !dragging) {
    app.cx -= (vx * dt) / app.s; app.cy -= (vy * dt) / app.s;
    const decay = Math.pow(0.004, dt / 1000); vx *= decay; vy *= decay; moved = true;
  } else if (!dragging) { vx = vy = 0; }
  if (moved) { clampPos(); emit("camera"); }
  return moved;
}

// ---- input ----
let dragging = false;
const pointers = new Map<number, { x: number; y: number }>();
let downAt = { x: 0, y: 0, t: 0 }, movedFar = false, lastMoves: { x: number; y: number; t: number }[] = [];
let pinch: { d: number; s: number; mx: number; my: number } | null = null;
/** "mouse" | "touch" | "pen" of the last pointer that touched the map (touch gets bigger hit areas, double-tap zoom) */
export let lastPointerType = "mouse";
let lastTap = { x: -99, y: -99, t: 0 };

export function attachInput(cv: HTMLCanvasElement, onClick: (x: number, y: number) => void, onHover: (x: number, y: number) => void) {
  const rel = (e: PointerEvent | WheelEvent | MouseEvent) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener("pointerdown", (e) => {
    cv.setPointerCapture(e.pointerId); const p = rel(e); pointers.set(e.pointerId, p); lastPointerType = e.pointerType || "mouse";
    stopMotion(); dragging = true;
    if (pointers.size === 1) { downAt = { ...p, t: performance.now() }; movedFar = false; lastMoves = [{ ...p, t: performance.now() }]; }
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: app.s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; movedFar = true; }
  });
  cv.addEventListener("pointermove", (e) => {
    const p = rel(e);
    if (!pointers.has(e.pointerId)) { onHover(p.x, p.y); return; }
    const prev = pointers.get(e.pointerId)!; pointers.set(e.pointerId, p);
    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const [wx, wy] = screenToWorld(pinch.mx, pinch.my);
      app.s = clampS(pinch.s * (d / Math.max(1, pinch.d)));
      app.cx = wx - (mx - app.W / 2) / app.s; app.cy = wy - (my - app.H / 2) / app.s; pinch.mx = mx; pinch.my = my;
      clampPos(); emit("camera"); return;
    }
    if (pointers.size !== 1) return;
    if (Math.hypot(p.x - downAt.x, p.y - downAt.y) > 5) movedFar = true;
    if (!movedFar) return;
    app.cx -= (p.x - prev.x) / app.s; app.cy -= (p.y - prev.y) / app.s; clampPos();
    const now = performance.now(); lastMoves.push({ ...p, t: now }); while (lastMoves.length > 2 && now - lastMoves[0].t > 90) lastMoves.shift();
    emit("camera");
  });
  const up = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return;
    const p = rel(e); pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) {
      dragging = false;
      if (!movedFar && e.type === "pointerup") {
        // touch: a second tap close in time and place zooms in (the first tap already selected)
        const now = performance.now();
        if (e.pointerType !== "mouse" && now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 36) { lastTap.t = 0; zoomBy(2, p.x, p.y); }
        else { lastTap = { x: p.x, y: p.y, t: now }; onClick(p.x, p.y); }
      }
      else if (lastMoves.length >= 2) {
        const a = lastMoves[0], b = lastMoves[lastMoves.length - 1], dt = Math.max(8, b.t - a.t);
        if (performance.now() - b.t < 60) { vx = (b.x - a.x) / dt; vy = (b.y - a.y) / dt; const sp = Math.hypot(vx, vy); if (sp > 4) { vx *= 4 / sp; vy *= 4 / sp; } }
      }
      app.dirty = true;
    } else if (pointers.size === 1) { const q = [...pointers.values()][0]; downAt = { ...q, t: 0 }; lastMoves = []; }
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("pointerleave", () => onHover(-1, -1));
  cv.addEventListener("wheel", (e) => {
    e.preventDefault(); const p = rel(e);
    const dy = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
    zoomBy(Math.exp(-Math.max(-300, Math.min(300, dy)) * (e.ctrlKey ? 0.01 : 0.0022)), p.x, p.y);
  }, { passive: false });
  cv.addEventListener("dblclick", (e) => { if (lastPointerType !== "mouse") return; const p = rel(e); zoomBy(2, p.x, p.y); });
  // keyboard
  const keys = new Set<string>();
  window.addEventListener("keydown", (e) => {
    const tgt = e.target as HTMLElement; if (tgt && (tgt.tagName === "INPUT" || tgt.tagName === "SELECT" || tgt.tagName === "TEXTAREA" || tgt.isContentEditable)) return;
    // keys belong to an open dialog / the advisors drawer / the 3D view's own controls, not the 2D camera
    if (e.ctrlKey || e.metaKey || e.altKey || app.view3d || tgt?.closest?.(".modal:not([hidden]), .adv, #panel, #results")) return;
    if (Array.from(document.querySelectorAll<HTMLElement>(".modal")).some((m) => !m.hidden)) return;
    const k = e.key.toLowerCase();
    // arrows only: "A" opens the advisors, so WASD panning would fight it
    if (["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(k)) {
      e.preventDefault();
      if (!e.repeat && !keys.has(k)) { // a single tap nudges the view a visible step
        const n = 60 / app.s; stopMotion();
        if (k === "arrowleft") app.cx -= n; else if (k === "arrowright") app.cx += n; else if (k === "arrowup") app.cy -= n; else app.cy += n;
        clampPos(); emit("camera");
      }
      keys.add(k); kick();
    }
    else if (k === "+" || k === "=") zoomBy(1.6); else if (k === "-" || k === "_") zoomBy(1 / 1.6);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());
  let raf = 0, last = 0;
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const tick = (now: number) => {
    const dt = Math.min(50, now - last); last = now; const sp = 0.9 * dt;
    let dx = 0, dy = 0;
    if (keys.has("arrowleft")) dx -= sp; if (keys.has("arrowright")) dx += sp;
    if (keys.has("arrowup")) dy -= sp; if (keys.has("arrowdown")) dy += sp;
    if (dx || dy) { stopMotion(); app.cx += dx / app.s; app.cy += dy / app.s; clampPos(); emit("camera"); }
    if (keys.size) raf = requestAnimationFrame(tick); else raf = 0;
  };
}
