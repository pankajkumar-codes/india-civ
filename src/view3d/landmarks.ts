// Landmarks: one procedural model per wonder, at its own real lat/lon and TRUE size (1 model unit = 1 m), built lazily
// when the camera comes near. No enlarged models and no 2D-style icons: from far away a landmark is simply too small to
// see (its text label remains).
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Wonder } from "../core/types";
import { projectLonLat } from "../core/geo";
import { heightAt, cellIndexAt, LAND_BASE } from "./terrain";
import { patch, depthMat, type SharedUniforms } from "./shaders";
import { MB, KINDS, type MK } from "./mb";
import { EXTRA, defFor, type Def } from "./lmdefs";
import { LM_FOOT } from "./foot";

type Foot = [number, number, number, number, number];
/** world units (km) per real metre: every model is life size, on the same scale as the terrain, cities and roads */
export const LM_SCALE = 0.001;
/** real-dimension corrections [x, y, z] for models whose plan was authored compressed (models.ts: "large complexes are
 * compressed horizontally"), so the result matches the real monument: Red Fort ~550 x 900 m and Agra Fort ~2.5 km
 * walls (model 160 x 230 m), hill forts with km-long ramparts, Howrah Bridge 705 m long (model 410 m) */
export const LM_FIX: Record<string, readonly [number, number, number]> = {
  "red-fort": [4.2, 1, 4.2], "agra-fort": [4.2, 1, 4.2],
  "chittorgarh-fort": [5, 1, 2.5], kumbhalgarh: [3, 1, 3], golconda: [3, 1, 3], "maratha-forts": [2, 1, 2],
  "jaisalmer-fort": [2, 1, 1.4], "amber-fort": [1.5, 1, 1.5],
  "howrah-bridge": [1.72, 1, 1],
};
/** pad top above the ground under the footprint (m-scale: pads have 24 m deep skirts for slopes) */
export const PAD_LIFT = 0.0005;

export interface LmSite {
  w: Wonder; x: number; z: number; i: number; top: number;
  /** footprint circle (world units) for clearing city buildings / trees */
  cx: number; cz: number; r: number;
  /** circumscribed clearance radius (city buildings are pushed outside it) */
  rc: number;
  group: THREE.Group; base: number; hmax: number; lod: number;
  /** world AABB of the footprint */
  x0: number; x1: number; z0: number; z1: number;
  fix?: readonly [number, number, number]; def: Def; built: boolean;
}
export interface Landmarks {
  group: THREE.Group; sites: LmSite[]; mats: LmMats;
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
  // 2) EXACT coordinates and true size: at life size real neighbours do not overlap, so nothing is shrunk or moved
  const sites: LmSite[] = [];
  for (const w of list) {
    const def: Def = defFor(w);
    const f0 = (LM_FOOT[w.id]?.[0] as Foot | undefined) ?? measure(def, false);
    const fix = LM_FIX[w.id], kx = fix?.[0] ?? 1, ky = fix?.[1] ?? 1, kz = fix?.[2] ?? 1;
    const f: Foot = [f0[0] * kx, f0[1] * kx, f0[2] * kz, f0[3] * kz, f0[4] * ky];
    const [x, z] = projectLonLat(w.lon, w.lat);
    const i = cellIndexAt(x, z);
    const fx0 = x + f[0] * S, fx1 = x + f[1] * S, fz0 = z + f[2] * S, fz1 = z + f[3] * S;
    // pad sits on the highest ground under the footprint (the model's 24 m pad skirt covers the slope below)
    let hmax = -1, landN = 0, n = 0;
    for (let u = 0; u <= 1; u += 0.25) for (let v = 0; v <= 1; v += 0.25) {
      const hh = heightAt(fx0 + (fx1 - fx0) * (0.05 + 0.9 * u), fz0 + (fz1 - fz0) * (0.05 + 0.9 * v), 1); n++;
      if (hh > 0) { landN++; hmax = Math.max(hmax, hh - LAND_BASE); }
    }
    const onLand = heightAt(x, z, 1) > 0 || landN > n * 0.3;
    const base = onLand ? LAND_BASE + PAD_LIFT : 0.002; // sea sites: quay / island deck at the water line
    const g = new THREE.Group(); g.name = "lm-" + w.id; g.position.set(x, base, z); g.visible = false;
    group.add(g);
    const wd = fx1 - fx0, dd = fz1 - fz0, size = Math.max(wd, dd, f[4] * S);
    sites.push({
      w, x, z, i: Math.max(0, i), top: f[4] * S, cx: (fx0 + fx1) / 2, cz: (fz0 + fz1) / 2,
      r: Math.max(wd, dd) * 0.5, rc: Math.hypot(wd, dd) * 0.5, group: g, base, hmax: onLand ? Math.max(0, hmax) : 0,
      // visible from a few km (a 300 m complex at 15 km is still ~30 px tall on a phone)
      lod: THREE.MathUtils.clamp(3 + size * 40, 4, 22), x0: fx0, x1: fx1, z0: fz0, z1: fz1, fix, def, built: false,
    });
  }
  const queue: LmSite[] = [];
  function buildSite(s: LmSite) {
    const b = new MB(); s.def.build(b);
    meshesFrom(b.build(LM_SCALE, s.fix), mats, 0, shadows).forEach((m) => s.group.add(m));
    s.built = true;
  }

  const n = sites.length;
  const camP = new THREE.Vector3();
  function update(cam: THREE.Camera, _dist: number, enabled: boolean, _pr: number, lodK = 1) {
    cam.getWorldPosition(camP);
    const ex = U.uEx.value;
    for (let k = 0; k < n; k++) {
      const s = sites[k];
      const y = s.base + s.hmax * ex;
      const d = Math.hypot(camP.x - s.cx, camP.y - y, camP.z - s.cz);
      const want = enabled && d < s.lod * lodK;
      if (want && !s.built && !queue.includes(s)) queue.push(s);
      const near = want && s.built;
      if (near) s.group.position.y = y;
      s.group.visible = near;
    }
    // lazy building, nearest first, within ~8 ms per frame
    if (queue.length) {
      queue.sort((p, q) => Math.hypot(camP.x - p.cx, camP.z - p.cz) - Math.hypot(camP.x - q.cx, camP.z - q.cz));
      const t0 = performance.now();
      while (queue.length && performance.now() - t0 < 8) buildSite(queue.shift()!);
    }
  }
  const buildAll = () => { for (const s of sites) if (!s.built) buildSite(s); queue.length = 0; };
  return { group, sites, update, mats, buildAll };
}
