// India Civ - 3D diorama view (three.js). Mount into any positioned container:
//   const v = mount3D(div, { onSelectCity, onSelectHex, onExit }); ... v.dispose();
import * as THREE from "three";
import { MapControls } from "three/examples/jsm/controls/MapControls.js";
import { cities as allCities, wonders as allWonders, infra, resources, military, nature, history, commerce } from "../core/data";
import { COLS, ROWS, HW, RS, OX, OY, MAP_X0, MAP_Y0, MAP_W, MAP_H, cellX, cellY } from "../core/world";
import { buildTerrain, buildCoastTexture, heightAt, cellIndexAt, hUnit, isLand, LAND_BASE } from "./terrain";
import { buildProps } from "./props";
import { badgeURL, DISTRICT_COLOR } from "../render/icons";
import { buildLandmarks, type Landmarks } from "./landmarks";
import { buildObjects, type Objects } from "./objects";
import { makeShared, waterMaterial, skyMaterial } from "./shaders";
import { sampleTod, TOD_LABEL } from "./tod";
import { CSS } from "./style";
import type { RGB } from "../render/palette";

export interface View3DOptions {
  onSelectCity?(id: string): void;
  onSelectHex?(col: number, row: number): void;
  onExit?(): void;
  /** world km (same plane as the 2D map); zoom = 2D css px per km (app.s) */
  initialFocus?: { x: number; y: number; zoom?: number };
  /** start time of day, 0 dawn .. 1 noon .. 2 dusk .. 3 night (default 0.75) */
  timeOfDay?: number;
}
export interface View3DHandle {
  dispose(): void;
  flyTo(x: number, y: number, dist?: number): void;
  setLens?(colorFn: ((cellIndex: number) => string | null) | null): void;
  resize(): void;
  /** extra controls / diagnostics */
  setTimeOfDay(t: number): void;
  setExaggeration(ex: number): void;
  /** jump (no animation) to look at world km (x,y) from dist km; polar/azimuth in degrees (0 = from south) */
  setCamera(x: number, y: number, dist: number, polarDeg?: number, azimDeg?: number): void;
  stats(): { timings: Record<string, number>; buildMs: number; frameMs: number; calls: number; triangles: number };
  /** diagnostics: scene graph pieces */
  _debug?: { scene: THREE.Scene; L: Landmarks; O: Objects };
}

const DEFAULT = { x: 60, y: 120, dist: 4300, polar: 0.82, azim: 0 };

export function mount3D(container: HTMLElement, opts: View3DOptions = {}): View3DHandle {
  const tBuild0 = performance.now();
  const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const narrow = typeof matchMedia === "function" && matchMedia("(max-width: 700px)").matches;
  const mobile = coarse || narrow;
  /** LOD distance factor: lighter on phones */
  const lodK = coarse ? 0.6 : 1;
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let shadowsOn = !coarse;

  // ---------- DOM ----------
  const root = document.createElement("div");
  root.className = "v3d-root" + (mobile ? " v3d-mobile" : "");
  const style = document.createElement("style"); style.textContent = CSS;
  root.appendChild(style);
  if (getComputedStyle(container).position === "static") container.style.position = "relative";
  container.appendChild(root);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = "v3d-canvas";
  root.appendChild(renderer.domElement);
  // iOS: keep pinch / double-tap from zooming the page
  const noGesture = (e: Event) => e.preventDefault();
  for (const ev of ["gesturestart", "gesturechange", "gestureend"]) root.addEventListener(ev, noGesture, { passive: false } as AddEventListenerOptions);
  const noTouchScroll = (e: TouchEvent) => { if (e.target === renderer.domElement) e.preventDefault(); };
  renderer.domElement.addEventListener("touchmove", noTouchScroll, { passive: false });
  // WebGL context loss (common on iOS when backgrounded / memory pressure)
  const lost = document.createElement("div"); lost.className = "v3d-lost"; lost.hidden = true;
  lost.innerHTML = '<button type="button">Tap to reload 3D</button>';
  root.appendChild(lost);
  let contextLost = false;
  const onLost = (e: Event) => { e.preventDefault(); contextLost = true; lost.hidden = false; };
  const onRestored = () => { contextLost = false; lost.hidden = true; };
  renderer.domElement.addEventListener("webglcontextlost", onLost, false);
  renderer.domElement.addEventListener("webglcontextrestored", onRestored, false);
  lost.querySelector("button")!.addEventListener("click", () => {
    const ext = renderer.getContext().getExtension("WEBGL_lose_context");
    if (ext && contextLost) { try { ext.restoreContext(); return; } catch { /* fall through */ } }
    location.reload();
  });
  const labelLayer = document.createElement("div"); labelLayer.className = "v3d-labels"; root.appendChild(labelLayer);

  // ---------- scene ----------
  const U = makeShared();
  U.uEx.value = 2; // [relief] heights are real km: default 2x vertical exaggeration (diorama readability)
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe0ee, 3000, 12000);
  const camera = new THREE.PerspectiveCamera(40, 1, 2, 60000);

  const hemi = new THREE.HemisphereLight(0xcfe2f5, 0x6b6450, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = shadowsOn;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  scene.add(hemi, sun, sun.target);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(20000, 32, 16), skyMaterial());
  sky.renderOrder = -1000; sky.frustumCulled = false;
  (sky.material as THREE.ShaderMaterial).depthTest = false;
  scene.add(sky);

  const tm: Record<string, number> = {}; let tl = performance.now();
  const lap = (k: string) => { const n = performance.now(); tm[k] = Math.round(n - tl); tl = n; };
  lap("setup");
  // [relief] continuous real-DEM terrain (terrain.ts): LOD chunks culled / re-levelled every frame by T.update()
  const T = buildTerrain(U, { mobile: coarse, shadows: shadowsOn }); lap("terrain");
  scene.add(T.object);

  const coastTex = buildCoastTexture(); lap("coast");
  const waterMat = waterMaterial(U, coastTex, { ox: OX, oy: OY, hw: HW, rs: RS, cols: COLS, rows: ROWS });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(50000, 50000).rotateX(-Math.PI / 2), waterMat);
  water.position.set(MAP_X0 + MAP_W / 2, 0, MAP_Y0 + MAP_H / 2);
  scene.add(water);

  const L = buildLandmarks(U, renderer, allWonders, true); lap("landmarks");
  const O = buildObjects({ infra, resources, military, parks: nature.parks, peaks: nature.peaks, passes: nature.passes, sites: history.sites, traffic: commerce.traffic, cities: allCities },
    L.mats, L.sites, true); lap("objects");
  const clear = [...L.sites.map((s) => ({ x: s.cx, z: s.cz, r: s.rc, lm: true })), ...O.points];
  const P = buildProps(U, allCities, clear, true); lap("props");
  scene.add(P.group, L.group, L.icons, O.group);

  // selection ring: thin, translucent, occluded by models so it never hides them
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0.55, depthTest: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(7.55, 8.0, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2), ringMat);
  ring.visible = false; ring.renderOrder = 10; scene.add(ring);
  let ringCell = -1;

  const buildMs = performance.now() - tBuild0;

  // ---------- controls ----------
  const controls = new MapControls(camera, renderer.domElement);
  controls.enableDamping = !reduced; controls.dampingFactor = 0.09;
  controls.minDistance = 2.5; controls.maxDistance = 11000;
  controls.maxPolarAngle = 1.32; controls.minPolarAngle = 0.02;
  controls.zoomToCursor = true; controls.zoomSpeed = 1.3; controls.panSpeed = 1.1;
  controls.screenSpacePanning = false;
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };

  const setView = (x: number, y: number, dist: number, polar = DEFAULT.polar, azim = DEFAULT.azim) => {
    const h = heightAt(x, y, U.uEx.value);
    controls.target.set(x, h, y);
    camera.position.set(x + dist * Math.sin(polar) * Math.sin(azim), h + dist * Math.cos(polar), y + dist * Math.sin(polar) * Math.cos(azim));
    camera.lookAt(controls.target);
  };
  const fitDist = () => {
    const w = root.clientWidth || 800, hh = root.clientHeight || 600;
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (w / hh);
    return Math.max(DEFAULT.dist, 1500 / tanH);
  };
  if (opts.initialFocus) {
    const f = opts.initialFocus, hgt = root.clientHeight || 700;
    const d = f.zoom ? (hgt / f.zoom) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) : 900;
    setView(f.x, f.y, THREE.MathUtils.clamp(d, 40, 6000));
  } else setView(DEFAULT.x, DEFAULT.y, fitDist());
  controls.update();

  // ---------- fly-to animation ----------
  let anim: null | { t0: number; dur: number; from: THREE.Vector3; to: THREE.Vector3; d0: number; d1: number } = null;
  function flyTo(x: number, y: number, dist?: number) {
    const to = new THREE.Vector3(x, heightAt(x, y, U.uEx.value), y);
    const d0 = camera.position.distanceTo(controls.target);
    const d1 = THREE.MathUtils.clamp(dist ?? 260, controls.minDistance, controls.maxDistance);
    if (reduced) { const dir = camera.position.clone().sub(controls.target).normalize(); controls.target.copy(to); camera.position.copy(to).addScaledVector(dir, d1); return; }
    const travel = controls.target.distanceTo(to);
    anim = { t0: performance.now(), dur: THREE.MathUtils.clamp(700 + travel * 0.5, 900, 2200), from: controls.target.clone(), to, d0, d1 };
  }
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function stepAnim(now: number) {
    if (!anim) return;
    const t = Math.min(1, (now - anim.t0) / anim.dur), e = ease(t);
    const dir = camera.position.clone().sub(controls.target).normalize();
    const travel = anim.from.distanceTo(anim.to);
    const bump = 1 + Math.sin(Math.PI * e) * Math.min(1.2, travel / Math.max(anim.d0, anim.d1, 1)) * 0.6;
    const d = Math.exp(THREE.MathUtils.lerp(Math.log(anim.d0), Math.log(anim.d1), e)) * bump;
    controls.target.lerpVectors(anim.from, anim.to, e);
    camera.position.copy(controls.target).addScaledVector(dir, d);
    if (t >= 1) anim = null;
  }

  // keep target on the surface, stay inside the map, never go underground
  const tmpV = new THREE.Vector3();
  function groundFollow() {
    const t = controls.target;
    const cx = THREE.MathUtils.clamp(t.x, MAP_X0, MAP_X0 + MAP_W), cz = THREE.MathUtils.clamp(t.z, MAP_Y0, MAP_Y0 + MAP_H);
    if (cx !== t.x || cz !== t.z) { tmpV.set(cx - t.x, 0, cz - t.z); t.add(tmpV); camera.position.add(tmpV); }
    const hy = heightAt(t.x, t.z, U.uEx.value);
    const dy = (hy - t.y) * (anim ? 1 : 0.12);
    if (Math.abs(dy) > 1e-3) { t.y += dy; camera.position.y += dy; }
    const ground = heightAt(camera.position.x, camera.position.z, U.uEx.value) + 4;
    if (camera.position.y < ground) camera.position.y = ground;
  }

  // ---------- time of day ----------
  let tod = THREE.MathUtils.clamp(opts.timeOfDay ?? 0.75, 0, 3);
  const TS = sampleTod(tod);
  const skyU = (sky.material as THREE.ShaderMaterial).uniforms;
  function applyTod() {
    sampleTod(tod, TS);
    sun.color.copy(TS.sun); sun.intensity = TS.sunI * 0.85;
    hemi.color.copy(TS.sky); hemi.groundColor.copy(TS.ground); hemi.intensity = TS.hemiI * 0.9;
    skyU.uTop.value.copy(TS.top); skyU.uHorizon.value.copy(TS.horizon); skyU.uBottom.value.copy(TS.horizon).multiplyScalar(0.8);
    skyU.uSunDir.value.copy(TS.sunDir); skyU.uSunCol.value.copy(TS.sun).multiplyScalar(TS.night > 0.8 ? 0.4 : 1); skyU.uNight.value = TS.night;
    (scene.fog as THREE.Fog).color.copy(TS.horizon);
    const wu = waterMat.uniforms;
    wu.uSunDir.value.copy(TS.sunDir); wu.uSunCol.value.copy(TS.sun).multiplyScalar(TS.night > 0.8 ? 0.35 : 1);
    wu.uDeep.value.copy(TS.deep); wu.uShallow.value.copy(TS.shallow); wu.uSky.value.copy(TS.horizon).lerp(TS.top, 0.3);
    U.uNight.value = TS.night;
    (P.cityGlow.material as THREE.MeshBasicMaterial).opacity = Math.max(0, TS.night - 0.1) * 0.85;
    root.classList.toggle("v3d-night", TS.night > 0.6);
  }
  applyTod();

  // ---------- lens ----------
  const cssCache = new Map<string, RGB | null>();
  const cv2 = document.createElement("canvas").getContext("2d");
  function parseCss(s: string): RGB | null {
    let v = cssCache.get(s); if (v !== undefined) return v;
    v = null;
    if (cv2) {
      cv2.fillStyle = "#000"; cv2.fillStyle = s; const n = cv2.fillStyle as string;
      if (n[0] === "#") { const k = parseInt(n.slice(1), 16); v = [(k >> 16) & 255, (k >> 8) & 255, k & 255]; }
      else { const m = n.match(/[\d.]+/g); if (m && m.length >= 3) v = [+m[0], +m[1], +m[2]]; }
    }
    cssCache.set(s, v); return v;
  }
  function setLens(fn: ((cellIndex: number) => string | null) | null) {
    if (!fn) { T.setColors(null); return; }
    T.setColors((i) => { const s = fn(i); return s ? parseCss(s) : null; });
  }

  // ---------- labels ----------
  interface Lbl { el: HTMLDivElement; x: number; z: number; i: number; top: number; pri: number; w: number; minTier: number; kind: "city" | "wonder" | "district"; id: string; shown: boolean; rx: number; ry: number }
  const labels: Lbl[] = [];
  for (const p of P.cityPts) {
    const c = p.city; if (c.tier > 3 && !c.capital) continue;
    const el = document.createElement("div");
    el.className = `v3d-lbl v3d-t${c.tier}` + (c.capital ? " v3d-cap" : "");
    el.textContent = (c.capital === "national" ? "★ " : c.capital === "state" ? "✦ " : "") + c.name;
    labelLayer.appendChild(el);
    const fs = [0, 15, 13, 11.5, 11][c.tier];
    labels.push({ el, x: p.x, z: p.z, i: p.i, top: p.top + 1, pri: c.tier * 10 - (c.capital ? 5 : 0), w: el.textContent.length * fs * 0.58 + 14, minTier: c.tier, kind: "city", id: c.id, shown: false, rx: 0, ry: 0 });
  }
  for (const p of L.sites) {
    const el = document.createElement("div"); el.className = "v3d-lbl v3d-wonder"; el.textContent = "◆ " + p.w.name;
    labelLayer.appendChild(el);
    labels.push({ el, x: p.cx, z: p.cz, i: p.i, top: p.top + 0.6, pri: 25, w: el.textContent.length * 6.3 + 14, minTier: 3, kind: "wonder", id: p.w.id, shown: false, rx: 0, ry: 0 });
  }
  // city districts (IIT, secretariat, holy sites, ports...): the same badges as the 2D map, shown when zoomed in
  for (const d of P.districtPts) {
    const el = document.createElement("div"); el.className = "v3d-lbl v3d-dist";
    const img = document.createElement("img"); img.src = badgeURL(d.type, DISTRICT_COLOR[d.type] ?? "#777", 22, "hex"); img.alt = "";
    const sp = document.createElement("span"); sp.textContent = d.name;
    el.append(img, sp); el.title = `${d.name} (${d.type} district)`; labelLayer.appendChild(el);
    labels.push({ el, x: d.x, z: d.z, i: d.i, top: 0.8, pri: 30, w: d.name.length * 6 + 40, minTier: 4, kind: "district", id: d.city, shown: false, rx: 0, ry: 0 });
  }
  labels.sort((a, b) => a.pri - b.pri);
  const proj = new THREE.Vector3();
  let showLabels = true;
  function updateLabels(dist: number) {
    const W = root.clientWidth, H = root.clientHeight, ex = U.uEx.value;
    const placed: number[] = [];
    const maxTier = dist < 420 ? 4 : dist < 1100 ? 3 : dist < 5200 ? 2 : 1;
    for (const L of labels) {
      let vis = showLabels && (L.kind === "wonder" ? dist < 1400 && P.cities.visible : L.kind === "district" ? dist < 560 && P.cities.visible : L.minTier <= maxTier && P.cities.visible);
      let sx = 0, sy = 0;
      if (vis) {
        const y = !isLand(L.i) ? 0 : LAND_BASE + hUnit[L.i] * ex;
        proj.set(L.x, y + L.top, L.z);
        const dCam = proj.distanceTo(camera.position);
        proj.project(camera);
        sx = (proj.x * 0.5 + 0.5) * W; sy = (-proj.y * 0.5 + 0.5) * H;
        vis = proj.z < 1 && sx > -60 && sx < W + 60 && sy > -20 && sy < H + 30 && dCam < dist * 2.4 + 300;
        if (vis) {
          // try above the anchor, then below it
          let ok = false;
          for (const oy of [0, 24]) {
            const x0 = sx - L.w / 2, x1 = sx + L.w / 2, y0 = sy + oy - 20, y1 = sy + oy;
            let hit = false;
            for (let k = 0; k < placed.length; k += 4) {
              if (x0 < placed[k + 2] && x1 > placed[k] && y0 < placed[k + 3] && y1 > placed[k + 1]) { hit = true; break; }
            }
            if (!hit) { placed.push(x0 - 3, y0 - 2, x1 + 3, y1 + 2); sy += oy; ok = true; break; }
          }
          vis = ok;
        }
      }
      if (vis) { L.rx = sx; L.ry = sy; L.el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`; }
      if (vis !== L.shown) { L.el.style.display = vis ? "" : "none"; L.shown = vis; }
    }
  }
  labels.forEach((L) => (L.el.style.display = "none"));

  // ---------- picking ----------
  const ray = new THREE.Raycaster();
  function pickCell(cx: number, cy: number): number {
    const r = root.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
    const o = ray.ray.origin, d = ray.ray.direction, ex = U.uEx.value;
    const ymax = LAND_BASE + 70 * ex + 1;
    let t = 0;
    if (o.y > ymax) { if (d.y >= 0) return -1; t = (o.y - ymax) / -d.y; }
    for (let k = 0; k < 20000; k++, t += 0.8) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y < -2) break;
      const i = cellIndexAt(x, z);
      const h = i < 0 || !isLand(i) ? 0 : LAND_BASE + hUnit[i] * ex;
      if (y <= h) return i;
    }
    return -1;
  }
  function pickCity(cx: number, cy: number): string | null {
    const r = root.getBoundingClientRect(), W = r.width, H = r.height, ex = U.uEx.value;
    let best: string | null = null, bd = 1e9;
    if (!P.cities.visible) return null;
    // labels first (they sit above their anchor: rect = [rx - w/2, rx + w/2] x [ry - 22, ry])
    for (const L of labels) {
      if (!L.shown || L.kind === "wonder") continue;
      const lx = cx - r.left, ly = cy - r.top;
      if (lx > L.rx - L.w / 2 && lx < L.rx + L.w / 2 && ly > L.ry - 22 && ly < L.ry) return L.id;
    }
    for (const p of P.cityPts) {
      proj.set(p.x, LAND_BASE + hUnit[p.i] * ex + p.top * 0.4, p.z).project(camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * W + r.left, sy = (-proj.y * 0.5 + 0.5) * H + r.top;
      const d = Math.hypot(sx - cx, sy - cy) - (5 - p.city.tier) * 3;
      if (d < bd) { bd = d; best = p.city.id; }
    }
    return bd < 14 ? best : null;
  }
  function selectCell(i: number) {
    ringCell = i; ring.visible = i >= 0;
  }
  let down: { x: number; y: number; t: number } | null = null;
  const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; anim = null; };
  const onUp = (e: PointerEvent) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null;
    if (moved > 6 || dt > 700 || e.button !== 0) return;
    const cid = pickCity(e.clientX, e.clientY);
    if (cid) {
      const p = P.cityPts.find((q) => q.city.id === cid)!; selectCell(p.i);
      opts.onSelectCity?.(cid); return;
    }
    const i = pickCell(e.clientX, e.clientY);
    if (i >= 0) { selectCell(i); opts.onSelectHex?.(i % COLS, (i / COLS) | 0); }
  };
  const onWheel = () => { anim = null; };
  renderer.domElement.addEventListener("pointerdown", onDown);
  renderer.domElement.addEventListener("pointerup", onUp);
  renderer.domElement.addEventListener("wheel", onWheel, { passive: true });

  // ---------- control panel ----------
  const panel = document.createElement("div");
  panel.className = "v3d-panel";
  panel.innerHTML = `
    <div class="v3d-row v3d-head"><button class="v3d-fold" aria-expanded="true" title="Show or hide 3D settings">▾ <b>${mobile ? "3D" : "3D Diorama"}</b></button>${opts.onExit ? '<button class="v3d-btn v3d-exit" title="Return to the 2D map">⬅ Back to 2D</button>' : ""}</div>
    <label class="v3d-row"><span>Relief</span><input type="range" class="v3d-ex" min="0" max="5" step="0.1" value="${U.uEx.value}" aria-label="Vertical exaggeration"><output class="v3d-exv">${U.uEx.value.toFixed(1)}×</output></label>
    <label class="v3d-row"><span>Time</span><input type="range" class="v3d-tod" min="0" max="3" step="0.01" value="${tod}" aria-label="Time of day"><output class="v3d-todv"></output></label>
    <div class="v3d-row v3d-toggles">
      <label><input type="checkbox" data-t="trees" checked> Trees</label>
      <label><input type="checkbox" data-t="cities" checked> Cities</label>
      <label><input type="checkbox" data-t="labels" checked> Labels</label>
      <label><input type="checkbox" data-t="borders" checked> Borders</label>
      <label><input type="checkbox" data-t="rivers" checked> Rivers</label>
      <label><input type="checkbox" data-t="transport" checked> Rail &amp; roads</label>
      <label><input type="checkbox" data-t="shadows" ${shadowsOn ? "checked" : ""}> Shadows</label>
      <label><input type="checkbox" data-t="hexgrid"> Hex grid</label>
    </div>
    <div class="v3d-row v3d-hint">Drag to pan · right-drag / two fingers to rotate & tilt · scroll to zoom <button class="v3d-btn v3d-home" title="Whole India">⌂</button></div>`;
  root.appendChild(panel);
  const q = <E extends Element>(s: string) => panel.querySelector(s) as E;
  const exIn = q<HTMLInputElement>(".v3d-ex"), exOut = q<HTMLOutputElement>(".v3d-exv");
  const todIn = q<HTMLInputElement>(".v3d-tod"), todOut = q<HTMLOutputElement>(".v3d-todv");
  todOut.textContent = TOD_LABEL(tod);
  const setEx = (v: number) => { U.uEx.value = v; exOut.textContent = v.toFixed(1) + "×"; exIn.value = String(v); };
  const setTod = (v: number) => { tod = v; todIn.value = String(v); todOut.textContent = TOD_LABEL(v); applyTod(); };
  exIn.addEventListener("input", () => setEx(+exIn.value));
  todIn.addEventListener("input", () => setTod(+todIn.value));
  let showTrees = true;
  panel.querySelectorAll<HTMLInputElement>("input[type=checkbox]").forEach((cb) => cb.addEventListener("change", () => {
    const on = cb.checked;
    switch (cb.dataset.t) {
      case "trees": showTrees = on; break;
      case "cities": P.cities.visible = on; break;
      case "labels": showLabels = on; break;
      case "borders": P.borders.visible = on; break;
      case "rivers": P.rivers.visible = on; break;
      case "transport": P.transport.visible = on; break;
      case "shadows": shadowsOn = on; sun.castShadow = on; T.setShadows(on); break;
      case "hexgrid": T.setHexGrid(on); break; // [relief]
    }
  }));
  q<HTMLButtonElement>(".v3d-exit")?.addEventListener("click", () => opts.onExit?.());
  q<HTMLButtonElement>(".v3d-home").addEventListener("click", () => {
    anim = null; flyTo(DEFAULT.x, DEFAULT.y, fitDist());
  });
  const fold = q<HTMLButtonElement>(".v3d-fold");
  fold.addEventListener("click", () => {
    const open = !panel.classList.toggle("v3d-folded"); fold.setAttribute("aria-expanded", String(open));
    fold.firstChild!.textContent = open ? "▾ " : "▸ ";
    root.style.setProperty("--v3d-panel-h", panel.offsetHeight + "px");
  });
  if (mobile) fold.click();
  // keep keyboard/pointer events in the panel from reaching the map
  panel.addEventListener("pointerdown", (e) => e.stopPropagation());

  // ---------- resize ----------
  function resize() {
    const w = Math.max(1, root.clientWidth), h = Math.max(1, root.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => resize()) : null;
  ro?.observe(root);
  window.addEventListener("resize", resize);
  resize();

  // ---------- loop ----------
  let raf = 0, frameMs = 16;
  const sc = sun.shadow.camera;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const f0 = performance.now();
    U.uTime.value = reduced ? 0 : now / 1000;
    stepAnim(now);
    controls.update();
    groundFollow();
    const dist = camera.position.distanceTo(controls.target);
    U.uLineW.value = THREE.MathUtils.clamp(dist / 600, 1, 9);
    P.treesFar.visible = showTrees && dist < 4200;
    P.treesNear.visible = showTrees && dist < 1100;
    const fog = scene.fog as THREE.Fog;
    fog.near = dist * 1.05; fog.far = dist * 4.2 + 1500;
    // near plane follows the zoom so small (shrunk) landmarks can be inspected up close without clipping
    const nr = THREE.MathUtils.clamp(dist * 0.2, 0.4, 2); if (Math.abs(camera.near - nr) > 0.05) { camera.near = nr; camera.updateProjectionMatrix(); }
    sky.position.copy(camera.position);
    // shadow frustum hugs the view for crisp shadows when zoomed in
    if (sun.castShadow) {
      const ext = THREE.MathUtils.clamp(dist * 1.1, 90, 2600);
      sun.position.copy(controls.target).addScaledVector(TS.sunDir, 4000);
      sun.target.position.copy(controls.target);
      sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 100; sc.far = 8000; sc.updateProjectionMatrix();
    }
    if (ring.visible && ringCell >= 0) {
      const c = ringCell % COLS, r = (ringCell / COLS) | 0;
      ring.position.set(cellX(c, r), (!isLand(ringCell) ? 0 : LAND_BASE + hUnit[ringCell] * U.uEx.value) + 0.36, cellY(r));
    }
    L.update(camera, dist, P.cities.visible, renderer.getPixelRatio(), lodK);
    O.update(camera, P.cities.visible, reduced ? 0 : now / 1000, U.uEx.value, lodK);
    if (contextLost) return;
    T.update(camera); // [relief] terrain LOD + culling
    renderer.render(scene, camera);
    updateLabels(dist);
    const ft = performance.now() - f0; frameMs = frameMs * 0.9 + ft * 0.1;
  }
  raf = requestAnimationFrame(frame);

  // ---------- dispose ----------
  let disposed = false;
  function dispose() {
    if (disposed) return; disposed = true;
    cancelAnimationFrame(raf);
    ro?.disconnect(); window.removeEventListener("resize", resize);
    renderer.domElement.removeEventListener("pointerdown", onDown);
    renderer.domElement.removeEventListener("pointerup", onUp);
    renderer.domElement.removeEventListener("wheel", onWheel);
    renderer.domElement.removeEventListener("touchmove", noTouchScroll);
    renderer.domElement.removeEventListener("webglcontextlost", onLost);
    renderer.domElement.removeEventListener("webglcontextrestored", onRestored);
    for (const ev of ["gesturestart", "gesturechange", "gestureend"]) root.removeEventListener(ev, noGesture);
    controls.dispose();
    const mats = new Set<THREE.Material>(), geos = new Set<THREE.BufferGeometry>(), texs = new Set<THREE.Texture>();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) geos.add(m.geometry);
      const add = (x: THREE.Material | undefined) => { if (!x) return; mats.add(x); const mm = x as THREE.MeshBasicMaterial; if (mm.map) texs.add(mm.map); };
      if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(add);
      add(m.customDepthMaterial);
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    });
    geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); texs.forEach((t) => t.dispose());
    coastTex.dispose(); T.dispose();
    sun.shadow.map?.dispose();
    renderer.dispose(); renderer.forceContextLoss();
    root.remove();
  }

  return {
    dispose, flyTo, setLens, resize,
    setTimeOfDay: setTod, setExaggeration: setEx,
    setCamera: (x, y, dist, polarDeg, azimDeg) => { anim = null; setView(x, y, dist, polarDeg === undefined ? DEFAULT.polar : THREE.MathUtils.degToRad(polarDeg), THREE.MathUtils.degToRad(azimDeg ?? 0)); controls.update(); },
    _debug: { scene, L, O },
    stats: () => ({ timings: tm, buildMs, frameMs, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
  };
}
