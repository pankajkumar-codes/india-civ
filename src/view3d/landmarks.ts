// Landmarks: one procedural model per wonder, at its own real lat/lon, with LOD (model near, billboard icon far).
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Wonder } from "../core/types";
import { projectLonLat } from "../core/geo";
import { heightAt, cellIndexAt, LAND_BASE } from "./terrain";
import { patch, depthMat, type SharedUniforms } from "./shaders";
import { MB, KINDS, type MK } from "./mb";
import { ICONS, ICON_BG, EXTRA, defFor, type Def } from "./lmdefs";
import { LM_FOOT } from "./foot";
import { allocate, type Foot } from "./layout";

/** world units (km) per real metre for landmark models: heights are proportional across all landmarks */
export const LM_SCALE = 0.07;
/** lift of landmark pads above the hex top (keeps them above city plinths) */
export const PAD_LIFT = 0.42;

export interface LmSite {
  w: Wonder; x: number; z: number; i: number; top: number;
  /** footprint circle (world units) for clearing city buildings / trees */
  cx: number; cz: number; r: number;
  /** circumscribed clearance radius (city buildings are pushed outside it) */
  rc: number;
  group: THREE.Group; base: number; hmax: number; lod: number; icon: number;
  /** uniform model scale (1 = full diorama size) and trimmed-grounds flag, from neighbour conflicts */
  k: number; compact: boolean; def: Def; built: boolean;
}
export interface Landmarks {
  group: THREE.Group; icons: THREE.Points; sites: LmSite[]; mats: LmMats;
  update(cam: THREE.Camera, dist: number, enabled: boolean, pixelRatio: number, lodK?: number): void;
  /** build every model now (tests / screenshots) */
  buildAll(): void;
}
function measure(def: Def, compact: boolean): [number, number, number, number, number] {
  const b = new MB(); b.compact = compact; def.build(b);
  const geos = b.build(1), bb = new THREE.Box3();
  for (const k of KINDS) if (geos[k]) { bb.union(geos[k]!.boundingBox!); geos[k]!.dispose(); }
  return [bb.min.x, bb.max.x, bb.min.z, bb.max.z, bb.max.y];
}

/** shared landmark/object materials (vertex colours, floodlit at night, gilded metal with an env map) */
export interface LmMats { stone: THREE.Material; metal: THREE.Material; water: THREE.Material; lamp: THREE.Material; env: THREE.Texture | null; depth: THREE.Material }
export function makeMats(U: SharedUniforms, renderer: THREE.WebGLRenderer, key: string): LmMats {
  let env: THREE.Texture | null = null;
  try { const pm = new THREE.PMREMGenerator(renderer); const room = new RoomEnvironment(); env = pm.fromScene(room, 0.04).texture; pm.dispose(); room.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); }); } catch { env = null; }
  const stone = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide }), U, { key: key + "-stone", night: 0.32 });
  const metal = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.85, envMap: env, envMapIntensity: 1.1 }), U, { key: key + "-metal", night: 0.55 });
  const waterM = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.25, envMap: env, envMapIntensity: 0.5 }), U, { key: key + "-water" });
  const lamp = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), U, { key: key + "-lamp", lamp: true });
  return { stone, metal, water: waterM, lamp, env, depth: depthMat(U, key) };
}
export function meshesFrom(geos: Partial<Record<MK, THREE.BufferGeometry>>, mats: LmMats, aH: number | null, shadows: boolean): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  for (const k of KINDS) {
    const g = geos[k]; if (!g) continue;
    if (aH !== null) g.setAttribute("aH", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(aH), 1));
    const m = new THREE.Mesh(g, mats[k]);
    m.castShadow = shadows && k !== "water"; m.receiveShadow = true;
    if (m.castShadow) m.customDepthMaterial = mats.depth;
    out.push(m);
  }
  return out;
}


export function buildLandmarks(U: SharedUniforms, renderer: THREE.WebGLRenderer, wonders: Wonder[], shadows: boolean): Landmarks {
  const group = new THREE.Group(); group.name = "landmarks";
  const mats = makeMats(U, renderer, "lm");
  const list = [...wonders, ...EXTRA.filter((e) => !wonders.some((w) => w.id === e.id))];
  // 1) footprints (precomputed in foot.ts so nothing is built at startup; measured on the fly for unknown ids)
  const S = LM_SCALE;
  const pre = list.map((w) => {
    const def: Def = defFor(w);
    let full = LM_FOOT[w.id]?.[0] as Foot | undefined, comp = LM_FOOT[w.id]?.[1] as Foot | undefined;
    if (!full || !comp) { full = measure(def, false); comp = measure(def, true); }
    const [x, z] = projectLonLat(w.lon, w.lat);
    return { w, def, full, comp, x, z, k: 1, compact: false, pri: def.pri ?? 1 };
  });
  // 2) EXACT coordinates: origins never move; conflicts are resolved by trimming grounds and shrinking (layout.ts)
  allocate(pre, S);
  const foot = (p: (typeof pre)[number]) => (p.compact ? p.comp : p.full);
  // 3) sites: pad sits PAD_LIFT above the highest ground under the (scaled) footprint; models are built lazily
  const sites: LmSite[] = [];
  for (const p of pre) {
    const f = foot(p), sk = S * p.k;
    const i = cellIndexAt(p.x, p.z);
    const fx0 = p.x + f[0] * sk, fx1 = p.x + f[1] * sk, fz0 = p.z + f[2] * sk, fz1 = p.z + f[3] * sk;
    let hmax = -1, landN = 0, n = 0;
    for (let u = 0; u <= 1; u += 0.25) for (let v = 0; v <= 1; v += 0.25) {
      const hh = heightAt(fx0 + (fx1 - fx0) * (0.05 + 0.9 * u), fz0 + (fz1 - fz0) * (0.05 + 0.9 * v), 1); n++;
      if (hh > 0) { landN++; hmax = Math.max(hmax, hh - LAND_BASE); }
    }
    const onLand = heightAt(p.x, p.z, 1) > 0 || landN > n * 0.3;
    const base = onLand ? LAND_BASE + PAD_LIFT : 0.3; // sea sites: quay / island deck clears the water surface
    const g = new THREE.Group(); g.name = "lm-" + p.w.id; g.position.set(p.x, base, p.z); g.visible = false;
    group.add(g);
    const w = fx1 - fx0, dd = fz1 - fz0;
    sites.push({
      w: p.w, x: p.x, z: p.z, i: Math.max(0, i), top: f[4] * sk, cx: (fx0 + fx1) / 2, cz: (fz0 + fz1) / 2,
      r: Math.max(w, dd) * 0.46, rc: Math.hypot(w, dd) * 0.5 + 0.4, group: g, base, hmax: onLand ? Math.max(0, hmax) : 0,
      lod: THREE.MathUtils.clamp(170 + Math.max(w, dd) * 17, 230, 800), icon: ICONS.indexOf(p.def.icon),
      k: p.k, compact: p.compact, def: p.def, built: false,
    });
  }
  const queue: LmSite[] = [];
  function buildSite(s: LmSite) {
    const b = new MB(); b.compact = s.compact; s.def.build(b);
    meshesFrom(b.build(LM_SCALE * s.k), mats, 0, shadows).forEach((m) => s.group.add(m));
    s.built = true;
  }

  // 4) far LOD: billboard icons (one Points draw call)
  const n = sites.length;
  const pos = new Float32Array(n * 3), aIcon = new Float32Array(n), aA = new Float32Array(n);
  sites.forEach((s, k) => { pos[k * 3] = s.cx; pos[k * 3 + 2] = s.cz; aIcon[k] = s.icon; });
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pg.setAttribute("aIcon", new THREE.BufferAttribute(aIcon, 1));
  pg.setAttribute("aA", new THREE.BufferAttribute(aA, 1));
  const atlas = iconAtlas();
  const pm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true,
    uniforms: { uAtlas: { value: atlas }, uSize: { value: 26 } },
    vertexShader: /* glsl */`
      attribute float aIcon; attribute float aA; varying float vI; varying float vA; uniform float uSize;
      void main() { vI = aIcon; vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_Position.z -= 0.002 * gl_Position.w; gl_PointSize = aA > 0.01 ? uSize : 0.0; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uAtlas; varying float vI; varying float vA;
      void main() { vec2 uv = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y); float c = mod(vI, 4.0), r = floor(vI / 4.0);
        vec4 t = texture2D(uAtlas, vec2((c + uv.x) / 4.0, 1.0 - (r + 1.0 - uv.y) / 3.0)); if (t.a < 0.05) discard; gl_FragColor = vec4(t.rgb, t.a * vA);
        #include <colorspace_fragment>
      }`,
  });
  const icons = new THREE.Points(pg, pm); icons.frustumCulled = false; icons.renderOrder = 8;

  const camP = new THREE.Vector3();
  function update(cam: THREE.Camera, dist: number, enabled: boolean, pr: number, lodK = 1) {
    cam.getWorldPosition(camP);
    const ex = U.uEx.value;
    pm.uniforms.uSize.value = 26 * pr;
    for (let k = 0; k < n; k++) {
      const s = sites[k];
      const y = s.base + s.hmax * ex;
      const d = Math.hypot(camP.x - s.cx, camP.y - y, camP.z - s.cz);
      const lod = s.lod * lodK, want = enabled && d < lod;
      if (want && !s.built && !queue.includes(s)) queue.push(s);
      const near = want && s.built;
      if (near) s.group.position.y = y;
      s.group.visible = near;
      pos[k * 3 + 1] = y + Math.min(s.top, 3) + 1.2;
      // icons fade in past the model LOD; hidden when the whole country is in view
      const a = !enabled || near ? 0 : want ? 1 : THREE.MathUtils.clamp((d - lod) / (lod * 0.3), 0, 1) * (1 - THREE.MathUtils.smoothstep(dist, 3600, 5200));
      aA[k] = a;
    }
    pg.attributes.position.needsUpdate = true; pg.attributes.aA.needsUpdate = true;
    // lazy building, nearest first, within ~8 ms per frame
    if (queue.length) {
      queue.sort((p, q) => Math.hypot(camP.x - p.cx, camP.z - p.cz) - Math.hypot(camP.x - q.cx, camP.z - q.cz));
      const t0 = performance.now();
      while (queue.length && performance.now() - t0 < 8) buildSite(queue.shift()!);
    }
  }
  const buildAll = () => { for (const s of sites) if (!s.built) buildSite(s); queue.length = 0; };
  return { group, icons, sites, update, mats, buildAll };
}

function iconAtlas(): THREE.Texture {
  const S = 64, cv = document.createElement("canvas"); cv.width = S * 4; cv.height = S * 3;
  const g = cv.getContext("2d")!;
  ICONS.forEach((ic, k) => {
    const ox = (k % 4) * S, oy = Math.floor(k / 4) * S, cx = ox + S / 2, cy = oy + S / 2;
    g.save();
    g.beginPath(); g.arc(cx, cy, S * 0.44, 0, Math.PI * 2); g.fillStyle = "rgba(20,24,30,0.78)"; g.fill();
    g.lineWidth = 3; g.strokeStyle = ICON_BG[ic]; g.stroke();
    g.fillStyle = ICON_BG[ic]; g.strokeStyle = ICON_BG[ic];
    g.translate(cx, cy);
    const P = (pts: number[][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    switch (ic) {
      case "dome": g.fillRect(-14, 4, 28, 10); g.beginPath(); g.moveTo(-10, 4); g.bezierCurveTo(-14, -8, -4, -12, 0, -18); g.bezierCurveTo(4, -12, 14, -8, 10, 4); g.fill(); g.fillRect(-19, -8, 3, 22); g.fillRect(16, -8, 3, 22); break;
      case "temple": P([[-12, 14], [-9, -4], [-4, -14], [0, -19], [4, -14], [9, -4], [12, 14]]); break;
      case "fort": g.fillRect(-16, -2, 32, 16); for (let x = -16; x < 16; x += 8) g.fillRect(x, -8, 5, 6); g.fillStyle = "rgba(20,24,30,0.9)"; g.beginPath(); g.arc(0, 14, 5, Math.PI, 0); g.fill(); break;
      case "tower": P([[-6, 16], [-3, -16], [3, -16], [6, 16]]); g.fillRect(-7, -4, 14, 2); g.fillRect(-6, 6, 12, 2); break;
      case "arch": g.fillRect(-15, -12, 30, 26); g.fillStyle = "rgba(20,24,30,0.95)"; g.beginPath(); g.moveTo(-7, 14); g.lineTo(-7, 0); g.arc(0, 0, 7, Math.PI, 0); g.lineTo(7, 14); g.fill(); break;
      case "tree": P([[0, -17], [-12, 6], [12, 6]]); g.fillRect(-2, 6, 4, 9); break;
      case "falls": g.fillRect(-14, -14, 10, 28); g.fillRect(4, -14, 10, 28); g.fillStyle = "#ffffff"; g.fillRect(-4, -14, 8, 26); break;
      case "peak": P([[-17, 13], [-3, -14], [4, -3], [8, -8], [17, 13]]); break;
      case "lake": for (let k = -1; k <= 1; k++) { g.beginPath(); g.lineWidth = 3; g.moveTo(-14, k * 8); g.bezierCurveTo(-7, k * 8 - 5, 0, k * 8 + 5, 14, k * 8); g.stroke(); } break;
      case "cave": P([[-17, 13], [-10, -10], [10, -12], [17, 13]]); g.fillStyle = "rgba(20,24,30,0.95)"; g.beginPath(); g.arc(0, 13, 7, Math.PI, 0); g.fill(); break;
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
