// indiaciv - 3D view (three.js) at TRUE scale: terrain, rivers, roads, cities, districts and monuments all share one
// ratio (1 world unit = 1 km; models are life size), like a sketched Google Earth. Mount into any positioned container:
//   const v = mount3D(div, { onSelectCity, onSelectHex, onExit }); ... v.dispose();
import * as THREE from "three";
import { MapControls } from "three/examples/jsm/controls/MapControls.js";
import { cities as allCities, wonders as allWonders, infra, resources, military, nature, history, commerce, districtById } from "../core/data";
import { COLS, MAP_X0, MAP_Y0, MAP_W, MAP_H, cellX, cellY, districtGeo } from "../core/world";
import { buildTerrain, heightAt, cellIndexAt, hUnit, isLand, LAND_BASE } from "./terrain";
import { buildProps, type TransportOn } from "./props";
import { buildLandmarks, type Landmarks } from "./landmarks";
import { buildObjects, type Objects } from "./objects";
import { buildDistricts, type Districts3D } from "./districts3d";
import { buildDetail, type Detail } from "./detail";
import { attachTouch } from "./touch";
import { makeShared, initDrape, waterMaterial, skyMaterial } from "./shaders";
import { sampleTod, TOD_LABEL } from "./tod";
import { CSS } from "./style";
import type { RGB } from "../render/palette";
import { report } from "../core/report";

export interface View3DOptions {
  onSelectCity?(id: string): void;
  onSelectHex?(col: number, row: number): void;
  onExit?(): void;
  /** world km (same plane as the 2D map); zoom = 2D css px per km (app.s) */
  initialFocus?: { x: number; y: number; zoom?: number };
  /** a city selected in 2D: opening 3D dives into it */
  focusCity?: string;
  /** reopen exactly where the 3D camera was last time (the 2D map was not moved in between) */
  restoreView?: View3DCamera;
  /** start time of day, 0 dawn .. 1 noon .. 2 dusk .. 3 night (default 0.75) */
  timeOfDay?: number;
  /** the place selected in 2D (a wonder, airport, site...): opening 3D flies in close to it and names it (with
   *  restoreView, only names it) */
  focusPlace?: Focus3D;
  /** the route types to drape (the 2D Layers panel's routes, #72); default all */
  transport?: TransportOn;
}
/** a selected place: world km, its selection kind ("wonder", "infra", "city"...) and the name to label it with */
export interface Focus3D { x: number; y: number; kind: string; name?: string }
export interface View3DCamera { x: number; y: number; dist: number; polar: number; azim: number }
export interface View3DHandle {
  /** the camera now, plus the 2D zoom (px per km) that shows the same ground height */
  getView(): View3DCamera & { s: number };
  dispose(): void;
  flyTo(x: number, y: number, dist?: number): void;
  /** move the point the camera looks at off the canvas centre by (ox, oy) css px (left, up), e.g. to sit above a bottom sheet */
  setCenterOffset(ox: number, oy: number): void;
  /** fly in close to a selected place (life-size models only show up close) and label it */
  focusOn(p: Focus3D): void;
  /** the selection was cleared: drop the selected place's name label */
  clearFocus(): void;
  setLens?(colorFn: ((cellIndex: number) => string | null) | null): void;
  /** follow the 2D Layers panel's routes (#72); roads need roadnet loaded first */
  setTransport(on: TransportOn): void;
  resize(): void;
  /** extra controls / diagnostics */
  setTimeOfDay(t: number): void;
  setExaggeration(ex: number): void;
  /** jump (no animation) to look at world km (x,y) from dist km; polar/azimuth in degrees (0 = from south) */
  setCamera(x: number, y: number, dist: number, polarDeg?: number, azimDeg?: number): void;
  stats(): { timings: Record<string, number>; buildMs: number; frameMs: number; calls: number; triangles: number };
  /** diagnostics: scene graph pieces */
  _debug?: { scene: THREE.Scene; camera: THREE.PerspectiveCamera; controls: MapControls; L: Landmarks; O: Objects; D: Districts3D; X: Detail; flush(): void };
}

const DEFAULT = { x: 60, y: 120, dist: 4300, polar: 0.82, azim: 0 };
/** 2D <-> 3D zoom match: 3D camera distance = this × the straight-down distance that shows the 2D map's height */
const V2D_K = 0.6;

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
  const onLost = (e: Event) => { e.preventDefault(); contextLost = true; lost.hidden = false; report("3d-context-lost", "WebGL context lost"); };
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
  U.uEx.value = 2; // [relief] heights are real km: default 2x vertical exaggeration of the GROUND only (buildings and
  // monuments stand on the exaggerated surface at their real height)
  initDrape(U, LAND_BASE);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe0ee, 3000, 12000);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 60000);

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

  const waterMat = waterMaterial(U);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(50000, 50000).rotateX(-Math.PI / 2), waterMat);
  water.position.set(MAP_X0 + MAP_W / 2, 0, MAP_Y0 + MAP_H / 2);
  scene.add(water);

  const L = buildLandmarks(U, renderer, allWonders, true); lap("landmarks");
  const O = buildObjects({ infra, resources, military, parks: nature.parks, peaks: nature.peaks, passes: nature.passes, sites: history.sites, traffic: commerce.traffic, cities: allCities },
    L.mats, L.sites, true); lap("objects");
  const P = buildProps(U, allCities, L.sites.map((s) => ({ x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, bank: s.def.bank })), { mobile, transport: opts.transport }); lap("props");
  // the route meshes drawn now, for the smoke test only
  const markTransport = () => { if (typeof navigator !== "undefined" && navigator.webdriver) root.dataset.transport = P.transport.children.filter((c) => c.visible).map((c) => c.name).join(","); };
  markTransport();
  const D = buildDistricts(P.feet, L.sites, O.points, P.segs, L.mats, true); lap("districts");
  // near-camera buildings and trees keep clear of every monument, map object and district footprint
  const clears = [...L.sites.map((s) => ({ x: s.cx, z: s.cz, r: s.rc + 0.02 })), ...O.points.map((o) => ({ x: o.x, z: o.z, r: o.r / 0.8 + 0.01 })), ...D.sites.filter((d) => d.group).map((d) => ({ x: d.x, z: d.z, r: d.r + 0.01 }))];
  const X = buildDetail(U, P.feet, clears, P.segs, { mobile, shadows: shadowsOn }); lap("detail");
  scene.add(P.group, L.group, O.group, D.group, X.group);

  // selection ring: thin, translucent, occluded by models so it never hides them
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0.55, depthTest: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(7.55, 8.0, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2), ringMat);
  ring.visible = false; ring.renderOrder = 10; scene.add(ring);
  let ringCell = -1;

  const buildMs = performance.now() - tBuild0;

  // ---------- controls ----------
  const controls = new MapControls(camera, renderer.domElement);
  controls.enableDamping = !reduced; controls.dampingFactor = 0.09;
  controls.minDistance = 0.25; controls.maxDistance = 11000;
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
  if (opts.restoreView) { const v = opts.restoreView; setView(v.x, v.y, v.dist, v.polar, v.azim); }
  else if (opts.initialFocus) {
    const f = opts.initialFocus, hgt = root.clientHeight || 700;
    // the camera is tilted, so it sits a bit closer than the straight-down distance: places near the centre then look the size they did in 2D
    const d = f.zoom ? (V2D_K * hgt / f.zoom) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) : 900;
    setView(f.x, f.y, THREE.MathUtils.clamp(d, 0.3, 6000));
  } else setView(DEFAULT.x, DEFAULT.y, fitDist());
  controls.update();

  let disposed = false;
  // ---------- fly-to animation ----------
  let anim: null | { t0: number; dur: number; from: THREE.Vector3; to: THREE.Vector3; d0: number; d1: number; p0?: number; p1?: number } = null;
  const sphT = new THREE.Spherical();
  function flyTo(x: number, y: number, dist?: number, polar?: number, lift = 0) {
    tLift = lift; liftAt.set(x, y);
    const to = new THREE.Vector3(x, heightAt(x, y, U.uEx.value) + tLift, y);
    const d0 = camera.position.distanceTo(controls.target);
    // no distance given (follow a selection): keep a close view close, never zoom out past 260 km
    const d1 = THREE.MathUtils.clamp(dist ?? Math.min(d0, 260), controls.minDistance, controls.maxDistance);
    if (reduced) { const dir = camera.position.clone().sub(controls.target).normalize(); controls.target.copy(to); camera.position.copy(to).addScaledVector(dir, d1); return; }
    const travel = controls.target.distanceTo(to);
    sphT.setFromVector3(camera.position.clone().sub(controls.target));
    anim = { t0: performance.now(), dur: THREE.MathUtils.clamp(700 + travel * 0.5, 900, 2200) + (polar !== undefined ? 600 : 0), from: controls.target.clone(), to, d0, d1, p0: sphT.phi, p1: polar };
  }
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function stepAnim(now: number) {
    if (!anim) return;
    const t = Math.min(1, (now - anim.t0) / anim.dur), e = ease(t);
    const dir = camera.position.clone().sub(controls.target).normalize();
    if (anim.p1 !== undefined && anim.p0 !== undefined) { sphT.setFromVector3(dir); sphT.radius = 1; sphT.phi = THREE.MathUtils.lerp(anim.p0, anim.p1, e); dir.setFromSpherical(sphT); }
    const travel = anim.from.distanceTo(anim.to);
    const bump = 1 + Math.sin(Math.PI * e) * Math.min(1.2, travel / Math.max(anim.d0, anim.d1, 1)) * 0.6;
    const d = Math.exp(THREE.MathUtils.lerp(Math.log(anim.d0), Math.log(anim.d1), e)) * bump;
    controls.target.lerpVectors(anim.from, anim.to, e);
    camera.position.copy(controls.target).addScaledVector(dir, d);
    if (t >= 1) anim = null;
  }

  // keep target on the surface, stay inside the map, never go underground
  const tmpV = new THREE.Vector3();
  // height above the ground the camera aims at: the middle of a focused monument (its pad can sit above the smoothed
  // ground on a slope, and a tall statue would otherwise rise out of the top of the view); any user gesture resets it
  let tLift = 0; const liftAt = new THREE.Vector2();
  function groundFollow() {
    if (tLift && !anim && Math.hypot(controls.target.x - liftAt.x, controls.target.z - liftAt.y) > 0.3) tLift = 0; // panned away (any input), not mid-flight
    const t = controls.target;
    const cx = THREE.MathUtils.clamp(t.x, MAP_X0, MAP_X0 + MAP_W), cz = THREE.MathUtils.clamp(t.z, MAP_Y0, MAP_Y0 + MAP_H);
    if (cx !== t.x || cz !== t.z) { tmpV.set(cx - t.x, 0, cz - t.z); t.add(tmpV); camera.position.add(tmpV); }
    const hy = heightAt(t.x, t.z, U.uEx.value) + tLift;
    // while a touch gesture is in progress the ground plane stays put (the finger holds a point on it)
    const dy = TT.active() && !anim ? 0 : (hy - t.y) * (anim ? 1 : 0.12);
    if (Math.abs(dy) > 1e-5) { t.y += dy; camera.position.y += dy; }
    const ground = heightAt(camera.position.x, camera.position.z, U.uEx.value) + 0.03;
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
  interface Lbl { el: HTMLDivElement; x: number; z: number; i: number; top: number; pri: number; w: number; minTier: number; kind: "city" | "wonder" | "district" | "admin" | "infra"; id: string; shown: boolean; rx: number; ry: number; gh: number; maxD: number }
  const labels: Lbl[] = [];
  const gh = (x: number, z: number) => Math.max(0, heightAt(x, z, 1) - LAND_BASE);
  for (const p of P.cityPts) {
    const c = p.city;
    const el = document.createElement("div");
    el.className = `v3d-lbl v3d-t${c.tier}` + (c.capital ? " v3d-cap" : "");
    el.textContent = (c.capital === "national" ? "★ " : c.capital === "state" ? "✦ " : "") + c.name;
    labelLayer.appendChild(el);
    const fs = [0, 15, 13, 11.5, 11][c.tier];
    labels.push({ el, x: p.x, z: p.z, i: p.i, top: p.top, pri: c.tier * 10 - (c.capital ? 5 : 0), w: el.textContent.length * fs * 0.58 + 14, minTier: c.tier, kind: "city", id: c.id, shown: false, rx: 0, ry: 0, gh: gh(p.x, p.z), maxD: 1e9 });
  }
  for (const p of L.sites) {
    const el = document.createElement("div"); el.className = "v3d-lbl v3d-wonder"; el.textContent = "◆ " + p.w.name;
    labelLayer.appendChild(el);
    labels.push({ el, x: p.cx, z: p.cz, i: p.i, top: p.top + 0.01, pri: 25, w: el.textContent.length * 6.3 + 14, minTier: 3, kind: "wonder", id: p.w.id, shown: false, rx: 0, ry: 0, gh: p.hmax, maxD: 260 });
  }
  // city districts (IIT, secretariat, holy sites, ports...): a text name over the 3D model when close
  for (const d of D.sites) {
    if (d.anchor?.startsWith("lm:")) continue; // the wonder's own label names it
    const el = document.createElement("div"); el.className = "v3d-lbl v3d-dist"; el.textContent = d.name;
    el.title = `${d.name} (${d.type} district of ${d.city.name})`; labelLayer.appendChild(el);
    labels.push({ el, x: d.x, z: d.z, i: Math.max(0, cellIndexAt(d.x, d.z)), top: d.top, pri: 30, w: d.name.length * 6.2 + 16, minTier: 4, kind: "district", id: d.city.id, shown: false, rx: 0, ry: 0, gh: gh(d.x, d.z), maxD: 14 });
  }
  // admin districts (all of them): names when moderately zoomed in, like the 2D map
  for (const g of districtGeo) {
    const el = document.createElement("div"); el.className = "v3d-lbl v3d-admin"; el.textContent = districtById.get(g.id)?.name ?? g.name;
    labelLayer.appendChild(el);
    labels.push({ el, x: g.cx, z: g.cy, i: g.k, top: 0.05, pri: 45, w: el.textContent.length * 7.6 + 10, minTier: 4, kind: "admin", id: g.id, shown: false, rx: 0, ry: 0, gh: gh(g.cx, g.cy), maxD: 700 });
  }
  // airports: named like wonders when close, so a runway is never an anonymous grey strip
  for (const o of O.points) {
    if (o.kind !== "airport" || !o.name) continue;
    const el = document.createElement("div"); el.className = "v3d-lbl v3d-infra"; el.textContent = "✈ " + o.name;
    labelLayer.appendChild(el);
    labels.push({ el, x: o.x, z: o.z, i: Math.max(0, cellIndexAt(o.x, o.z)), top: 0.05, pri: 35, w: el.textContent.length * 6.3 + 14, minTier: 3, kind: "infra", id: o.name, shown: false, rx: 0, ry: 0, gh: gh(o.x, o.z), maxD: 120 });
  }
  labels.sort((a, b) => a.pri - b.pri);
  // the selected place's name, pinned over it whatever its kind (wonders and airports already have their own label)
  const selEl = document.createElement("div"); selEl.className = "v3d-lbl v3d-sel"; selEl.style.display = "none"; labelLayer.appendChild(selEl);
  let selPt: { x: number; z: number; gh: number } | null = null;
  const proj = new THREE.Vector3();
  let showLabels = true;
  function updateLabels(dist: number) {
    const W = root.clientWidth, H = root.clientHeight, ex = U.uEx.value;
    const placed: number[] = [];
    const maxTier = dist < 420 ? 4 : dist < 1100 ? 3 : dist < 5200 ? 2 : 1;
    for (const L of labels) {
      let vis = showLabels && P.cities.visible && (L.kind === "city" ? L.minTier <= maxTier : L.kind === "admin" ? dist < L.maxD && dist > 2 && P.borders.visible : dist < L.maxD);
      let sx = 0, sy = 0;
      if (vis) {
        proj.set(L.x, LAND_BASE + L.gh * ex + L.top, L.z);
        const dCam = proj.distanceTo(camera.position);
        proj.project(camera);
        sx = (proj.x * 0.5 + 0.5) * W; sy = (-proj.y * 0.5 + 0.5) * H;
        vis = proj.z < 1 && sx > -60 && sx < W + 60 && sy > -20 && sy < H + 30 && dCam < dist * 2.4 + (L.kind === "district" ? 2 : L.kind === "wonder" || L.kind === "infra" ? 20 : 300);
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
    let sv = false;
    if (selPt && showLabels && dist < 400) {
      proj.set(selPt.x, LAND_BASE + selPt.gh * ex + 0.05, selPt.z); proj.project(camera);
      const sx = (proj.x * 0.5 + 0.5) * W, sy = (-proj.y * 0.5 + 0.5) * H;
      sv = proj.z < 1 && sx > -60 && sx < W + 60 && sy > -20 && sy < H + 30;
      if (sv) selEl.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`;
    }
    selEl.style.display = sv ? "" : "none";
  }
  labels.forEach((L) => (L.el.style.display = "none"));

  // ---------- picking ----------
  const ray = new THREE.Raycaster();
  function pickCell(cx: number, cy: number): number {
    const r = root.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
    const o = ray.ray.origin, d = ray.ray.direction, ex = U.uEx.value;
    const ymax = LAND_BASE + 9 * ex + 0.1;
    let t = 0;
    if (o.y > ymax) { if (d.y >= 0) return -1; t = (o.y - ymax) / -d.y; }
    const step = THREE.MathUtils.clamp(camera.position.distanceTo(controls.target) / 300, 0.003, 0.8);
    for (let k = 0; k < 20000; k++, t += step) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y < -2) break;
      if (y <= heightAt(x, z, ex)) return cellIndexAt(x, z);
    }
    return -1;
  }
  function pickCity(cx: number, cy: number): string | null {
    const r = root.getBoundingClientRect(), W = r.width, H = r.height, ex = U.uEx.value;
    let best: string | null = null, bd = 1e9;
    if (!P.cities.visible) return null;
    // labels first (they sit above their anchor: rect = [rx - w/2, rx + w/2] x [ry - 22, ry])
    for (const L of labels) {
      if (!L.shown || L.kind === "wonder" || L.kind === "admin" || L.kind === "infra") continue;
      const lx = cx - r.left, ly = cy - r.top;
      if (lx > L.rx - L.w / 2 && lx < L.rx + L.w / 2 && ly > L.ry - 22 && ly < L.ry) return L.id;
    }
    // district models: a tap on (or near) the model selects its city
    for (const d of D.sites) {
      if (!d.group?.visible) continue;
      proj.set(d.x, heightAt(d.x, d.z, ex) + 0.01, d.z).project(camera);
      if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * W + r.left, sy = (-proj.y * 0.5 + 0.5) * H + r.top;
      const rad = (d.r / Math.max(0.05, camera.position.distanceTo(controls.target))) * H * 0.9;
      if (Math.hypot(sx - cx, sy - cy) < Math.max(14, rad)) return d.city.id;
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
  /** shared tap handling (mouse click and touch tap): city / district first, then the hex under the pointer */
  function tapAt(cx: number, cy: number) {
    const cid = pickCity(cx, cy);
    if (cid) {
      const p = P.cityPts.find((q) => q.city.id === cid)!; selectCell(p.i);
      opts.onSelectCity?.(cid); return;
    }
    const i = pickCell(cx, cy);
    if (i >= 0) { selectCell(i); opts.onSelectHex?.(i % COLS, (i / COLS) | 0); }
  }
  const onUp = (e: PointerEvent) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null;
    if (moved > 6 || dt > 700 || e.button !== 0) return;
    tapAt(e.clientX, e.clientY);
  };
  // phones / tablets: map-style touch gestures (touch.ts) replace MapControls' touch handling
  let userMoved = false; controls.addEventListener("start", () => { userMoved = true; tLift = 0; });
  const TT = attachTouch(renderer.domElement, camera, controls, { onStart: () => { anim = null; userMoved = true; tLift = 0; }, onTap: (x, y) => tapAt(x, y) });
  const onWheel = () => { anim = null; };
  renderer.domElement.addEventListener("pointerdown", onDown);
  renderer.domElement.addEventListener("pointerup", onUp);
  renderer.domElement.addEventListener("wheel", onWheel, { passive: true });

  // ---------- control panel ----------
  const panel = document.createElement("div");
  panel.className = "v3d-panel";
  panel.innerHTML = `
    <div class="v3d-row v3d-head"><button class="v3d-fold" aria-expanded="true" title="Show or hide 3D settings">▾ <b>${mobile ? "3D" : "3D View"}</b></button>${mobile ? '<button class="v3d-btn v3d-home v3d-home-m" title="Whole India" aria-label="Show the whole of India">⌂ India</button>' : ""}${opts.onExit ? '<button class="v3d-btn v3d-exit" title="Return to the 2D map">⬅ Back to 2D</button>' : ""}</div>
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
      case "cities": P.cities.visible = on; D.group.visible = on; break;
      case "labels": showLabels = on; break;
      case "borders": P.borders.visible = on; break;
      case "rivers": P.rivers.visible = on; break;
      case "transport": P.transport.visible = on; break;
      case "shadows": shadowsOn = on; sun.castShadow = on; T.setShadows(on); X.setShadows(on); break;
      case "hexgrid": T.setHexGrid(on); break; // [relief]
    }
  }));
  q<HTMLButtonElement>(".v3d-exit")?.addEventListener("click", () => opts.onExit?.());
  panel.querySelectorAll<HTMLButtonElement>(".v3d-home").forEach((b) => b.addEventListener("click", () => {
    anim = null; flyTo(DEFAULT.x, DEFAULT.y, fitDist());
  }));
  const fold = q<HTMLButtonElement>(".v3d-fold");
  fold.addEventListener("click", () => {
    const open = !panel.classList.toggle("v3d-folded"); fold.setAttribute("aria-expanded", String(open));
    fold.firstChild!.textContent = open ? "▾ " : "▸ ";
    root.style.setProperty("--v3d-panel-h", panel.offsetHeight + "px");
  });
  if (mobile) fold.click();

  // ---------- true-scale hint: buildings and monuments are life-size, so they only show up close ----------
  const nearestCity = (x: number, z: number) => {
    let best: (typeof P.cityPts)[number] | null = null, bd = Infinity;
    if (camera.position.distanceTo(controls.target) > 1000) { const dl = P.cityPts.find((p) => p.city.id === "delhi"); if (dl) return dl; } // whole-India view: start with the capital
    for (const p of P.cityPts) { const far = camera.position.distanceTo(controls.target) > 300, d = Math.hypot(p.x - x, p.z - z) * (p.city.tier === 1 ? (far ? 0.25 : 0.6) : p.city.tier === 2 ? (far ? 0.6 : 0.8) : 1); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  const CLOSE = { dist: 3.2, polar: 1.02 };
  // how close to fly for a selected place: everything is life-size, so a monument needs a few hundred metres, an airport
  // a few km; whole states / districts keep the old behaviour (no close-up)
  const NEAR: Record<string, number> = { infra: 3, military: 3, site: 1.2, resource: 6, park: 18, peak: 10, hazard: 40 };
  const siteAt = (x: number, z: number) => {
    let best: (typeof L.sites)[number] | null = null, bd = 3;
    for (const s of L.sites) { const d = Math.hypot(s.cx - x, s.cz - z); if (d < bd) { bd = d; best = s; } }
    return best;
  };
  function closeDist(p: Focus3D): number | undefined {
    if (p.kind === "wonder") {
      const best = siteAt(p.x, p.y);
      // frame the whole model: its footprint or its height, whichever is bigger (km)
      const size = best ? Math.max(best.r * 2, best.top * 1.3) : 0.2;
      return THREE.MathUtils.clamp(size * 5.5, 0.35, 5);
    }
    if (isAirport(p)) return 6;
    return NEAR[p.kind];
  }
  const isAirport = (p: Focus3D) => p.kind === "infra" && O.points.some((o) => o.kind === "airport" && Math.hypot(o.x - p.x, o.z - p.y) < 3);
  function focusOn(p: Focus3D) {
    labelPlace(p);
    const d = closeDist(p), site = p.kind === "wonder" ? siteAt(p.x, p.y) : null;
    let x = p.x, y = p.y, lift = 0;
    if (site) { x = site.cx; y = site.cz; const ex = U.uEx.value; lift = Math.max(0, site.base + site.hmax * ex + site.top * 0.45 - heightAt(x, y, ex)); }
    anim = null;
    // areas and cities keep the old follow (same distance, at most 260 km): a tap on the 3D map should not dive in
    if (d === undefined) flyTo(x, y); else flyTo(x, y, d, CLOSE.polar, lift);
  }
  function clearFocus() { selPt = null; }
  /** pin the selected place's name; wonders, cities and airports carry their own label, areas (state, district, empire) get none */
  function labelPlace(p: Focus3D) {
    const own = p.kind === "wonder" || p.kind === "city" || isAirport(p);
    const pointLike = p.kind !== "state" && p.kind !== "district" && p.kind !== "empire";
    selPt = p.name && pointLike && !own ? { x: p.x, z: p.y, gh: gh(p.x, p.y) } : null;
    if (selPt) selEl.textContent = "◆ " + p.name;
  }
  const zh = document.createElement("div"); zh.className = "v3d-zoomhint"; zh.hidden = true;
  zh.innerHTML = `<span>Buildings, monuments and trees are life-size: scroll or pinch into any city to see them.</span><button type="button" class="v3d-btn v3d-zgo"></button><button type="button" class="v3d-zx" aria-label="Hide this tip">×</button>`;
  root.appendChild(zh);
  const zgo = zh.querySelector<HTMLButtonElement>(".v3d-zgo")!;
  zh.querySelector(".v3d-zx")!.addEventListener("click", () => { zDone = true; zh.hidden = true; });
  let zCity: (typeof P.cityPts)[number] | null = null, zT = 0, zDone = false;
  zgo.addEventListener("click", () => { if (zCity) { anim = null; flyTo(zCity.x, zCity.z, CLOSE.dist, CLOSE.polar); } });
  function updateHint(now: number, dist: number) {
    if (now - zT < 400) return; zT = now;
    // only at the whole-India view, and never again once the user has zoomed in (zooming into any city shows it anyway)
    if (dist < 1400) zDone = true;
    const show = !zDone && dist >= 1400 && !anim;
    if (show) { const c = nearestCity(controls.target.x, controls.target.z); if (c && c !== zCity) { zCity = c; zgo.textContent = `Show ${c.city.name} in 3D`; } }
    if (zh.hidden === show) zh.hidden = !show;
  }
  // opened from a regional / city zoom: dive straight into the nearest city at street-block scale
  // restored camera: keep it, only name the selected place; otherwise fly in close to it
  if (opts.focusPlace && opts.restoreView) labelPlace(opts.focusPlace);
  else if (opts.focusPlace) { const fp = opts.focusPlace; setTimeout(() => { if (!userMoved && !disposed) focusOn(fp); }, 350); }
  else if (opts.initialFocus && !opts.restoreView) {
    const d0 = camera.position.distanceTo(controls.target);
    // opened while zoomed into a city in 2D: tilt down into that city's streets; otherwise keep the user's view as it is
    if (d0 > 6 && d0 < 700) {
      let c: (typeof P.cityPts)[number] | null = (opts.focusCity && P.cityPts.find((p) => p.city.id === opts.focusCity)) || null, bd = c ? 0 : Math.max(12, d0 * 0.2);
      for (const p of P.cityPts) { const dd = Math.hypot(p.x - controls.target.x, p.z - controls.target.z); if (dd < bd) { bd = dd; c = p; } }
      if (c) { const cc = c; setTimeout(() => { if (!userMoved && !disposed) { anim = null; flyTo(cc.x, cc.z, CLOSE.dist, CLOSE.polar); } }, 350); }
    }
  }
  // keep keyboard/pointer events in the panel from reaching the map
  panel.addEventListener("pointerdown", (e) => e.stopPropagation());

  // ---------- resize ----------
  // a side panel or bottom sheet covers part of the canvas: slide the rendered window (same size, so no zoom change) so
  // the camera's target lands in the middle of the part still visible; labels and picking use the same camera
  let cOff = { x: 0, y: 0 };
  function applyOffset(w: number, h: number) {
    const ox = THREE.MathUtils.clamp(cOff.x, -w * 0.4, w * 0.4), oy = THREE.MathUtils.clamp(cOff.y, -h * 0.4, h * 0.4);
    if (Math.abs(ox) < 1 && Math.abs(oy) < 1) camera.clearViewOffset();
    else camera.setViewOffset(w, h, ox, oy, w, h);
  }
  function resize() {
    const w = Math.max(1, root.clientWidth), h = Math.max(1, root.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; applyOffset(w, h); camera.updateProjectionMatrix();
  }
  function setCenterOffset(ox: number, oy: number) {
    if (Math.abs(ox - cOff.x) < 1 && Math.abs(oy - cOff.y) < 1) return;
    cOff = { x: ox, y: oy }; resize();
  }
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => resize()) : null;
  ro?.observe(root);
  window.addEventListener("resize", resize);
  resize();

  // ---------- loop ----------
  let raf = 0, frameMs = 16, distAt = -1e9;
  const WEBDRIVER = typeof navigator !== "undefined" && navigator.webdriver;
  const sc = sun.shadow.camera;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const f0 = performance.now();
    U.uTime.value = reduced ? 0 : now / 1000;
    stepAnim(now);
    TT.update();
    controls.update();
    groundFollow();
    const dist = camera.position.distanceTo(controls.target);
    U.uLineW.value = THREE.MathUtils.clamp(dist / 600, 1, 9);
    U.uPxK.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / Math.max(1, root.clientHeight);
    U.uDrape.value = THREE.MathUtils.clamp(0.0015 + dist * 0.0006, 0.0015, 1.2);
    P.adminBorders.visible = dist < 1600;
    const fog = scene.fog as THREE.Fog;
    fog.near = dist * 1.05 + 2; fog.far = dist * 4.2 + Math.min(1500, 60 + dist * 6);
    // near plane follows the zoom: life-size monuments can be inspected from a few hundred metres
    const nr = THREE.MathUtils.clamp(dist * 0.02, 0.004, 2); if (Math.abs(camera.near - nr) > nr * 0.2) { camera.near = nr; camera.updateProjectionMatrix(); }
    sky.position.copy(camera.position);
    // shadow frustum hugs the view for crisp shadows when zoomed in
    if (sun.castShadow) {
      const ext = THREE.MathUtils.clamp(dist * 1.3, 0.4, 2600);
      const back = Math.max(ext * 3, 2);
      sun.position.copy(controls.target).addScaledVector(TS.sunDir, back);
      sun.target.position.copy(controls.target);
      sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = back * 0.2; sc.far = back * 2 + 10; sc.updateProjectionMatrix();
      sun.shadow.normalBias = (ext * 2 / sun.shadow.mapSize.x) * 1.2; sun.shadow.bias = -0.0005;
    }
    if (ring.visible && ringCell >= 0) {
      const c = ringCell % COLS, r = (ringCell / COLS) | 0;
      ring.position.set(cellX(c, r), (!isLand(ringCell) ? 0 : LAND_BASE + hUnit[ringCell] * U.uEx.value) + U.uDrape.value + 0.003, cellY(r));
    }
    L.update(camera, dist, P.cities.visible, renderer.getPixelRatio(), lodK);
    O.update(camera, P.cities.visible, reduced ? 0 : now / 1000, U.uEx.value, lodK);
    D.update(camera, P.cities.visible, U.uEx.value, lodK);
    X.update(controls.target, camera.position, dist, P.cities.visible, showTrees);
    if (contextLost) return;
    T.update(camera); // [relief] terrain LOD + culling
    renderer.render(scene, camera);
    updateLabels(dist);
    updateHint(now, dist);
    if (WEBDRIVER && now - distAt >= 250) { distAt = now; root.dataset.dist = dist.toFixed(2); } // camera distance (km) every 250 ms, for the smoke test only
    const ft = performance.now() - f0; frameMs = frameMs * 0.9 + ft * 0.1;
  }
  raf = requestAnimationFrame(frame);

  // ---------- dispose ----------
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
    controls.dispose(); TT.dispose();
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
    T.dispose();
    sun.shadow.map?.dispose();
    renderer.dispose(); renderer.forceContextLoss();
    root.remove();
  }

  const getView = () => {
    const off = camera.position.clone().sub(controls.target), sp = new THREE.Spherical().setFromVector3(off);
    const s = (V2D_K * (root.clientHeight || 700)) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(0.05, sp.radius));
    return { x: controls.target.x, y: controls.target.z, dist: sp.radius, polar: sp.phi, azim: sp.theta, s };
  };
  return {
    getView, dispose, flyTo, focusOn, clearFocus, setCenterOffset, setLens, resize,
    setTransport: (on) => { if (!disposed) { P.setTransport(on); markTransport(); } },
    setTimeOfDay: setTod, setExaggeration: setEx,
    setCamera: (x, y, dist, polarDeg, azimDeg) => { anim = null; tLift = 0; setView(x, y, dist, polarDeg === undefined ? DEFAULT.polar : THREE.MathUtils.degToRad(polarDeg), THREE.MathUtils.degToRad(azimDeg ?? 0)); controls.update(); },
    _debug: { scene, camera, controls, L, O, D, X, flush: () => { L.buildAll(); D.buildAll(); X.flush(); } },
    stats: () => ({ timings: tm, buildMs, frameMs, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, detail: X.stats(), mobile: coarse } as ReturnType<View3DHandle["stats"]>),
  };
}
