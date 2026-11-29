// Every point object from the data files at its exact lat/lon, as a small realistic model:
// infrastructure, resources, military sites, parks, peaks, passes, historic sites, traffic hubs.
// One InstancedMesh per (prototype, material); instances beyond each prototype's LOD distance are dropped per frame.
import * as THREE from "three";
import type { City, Infra, Resource, MilitarySite, ParkOrReserve, HistoricSite, Traffic } from "../core/types";
import { projectLonLat } from "../core/geo";
import { rivers, hash2 } from "../core/world";
import { heightAt, LAND_BASE } from "./terrain";
const landAt = (x: number, z: number) => heightAt(x, z, 1) > 0;
import { MB, KINDS, type MK } from "./mb";
import * as P from "./models2";
import { DEFS } from "./objdefs";
import { OBJ_FOOT } from "./foot";
import type { LmMats, LmSite } from "./landmarks";

/** world units per metre for small objects (half the landmark scale: these are markers, not monuments) */
export const OBJ_SCALE = 0.03;

interface Proto { key: string; geos: Partial<Record<MK, THREE.BufferGeometry>> | null; lod: number; cast: boolean; r: number; meshes: THREE.InstancedMesh[]; inst: Inst[] }
interface Inst { x: number; z: number; ry: number; h: number; lift: number; s: number }
export interface ObjPoint { x: number; z: number; r: number; kind: string; name: string }
export interface Objects { group: THREE.Group; points: ObjPoint[]; update(cam: THREE.Camera, enabled: boolean, t: number, ex: number, lodK?: number): void; buildAll(): void; stats(): { protos: number; instances: number } }

export interface ObjData { infra: Infra[]; resources: Resource[]; military: MilitarySite[]; parks: ParkOrReserve[]; peaks: { name: string; lat: number; lon: number }[]; passes: { name: string; lat: number; lon: number }[]; sites: HistoricSite[]; traffic: Traffic[]; cities: City[] }

/** unit direction (x,z) from p towards the nearest sea cell (or null) */
function seaDir(x: number, z: number): [number, number] | null {
  for (let d = 1.5; d <= 24; d += 1.5) for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    if (!landAt(x + Math.cos(a) * d, z + Math.sin(a) * d)) return [Math.cos(a), Math.sin(a)];
  }
  return null;
}
/** tangent (downstream) of the nearest river polyline segment, within maxD km */
function riverDir(x: number, z: number, maxD = 30): [number, number] | null {
  let best = maxD * maxD, t: [number, number] | null = null;
  for (const rv of rivers) for (let k = 0; k < rv.points.length - 1; k++) {
    const [x0, z0] = rv.points[k], [x1, z1] = rv.points[k + 1];
    const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2));
    const ex = x0 + dx * u - x, ez = z0 + dz * u - z, d2 = ex * ex + ez * ez;
    if (d2 < best) { best = d2; const L = Math.sqrt(L2); t = [dx / L, dz / L]; }
  }
  return t;
}
const ryToward = (d: [number, number]) => Math.atan2(d[0], d[1]); // rotation mapping local +z onto (dx, dz)

export function buildObjects(D: ObjData, mats: LmMats, landmarks: LmSite[], shadows: boolean): Objects {
  const group = new THREE.Group(); group.name = "objects";
  const protos = new Map<string, Proto>();
  const points: ObjPoint[] = [];
  const cityDisc = D.cities.map((c) => { const [x, z] = projectLonLat(c.lon, c.lat); return { x, z, r: [0, 11, 7, 4.2, 2.6][c.tier] * 1.2, h: Math.max(0, heightAt(x, z, 1) - LAND_BASE) }; });
  const nearLandmark = (x: number, z: number, pad = 0) => landmarks.some((s) => Math.hypot(s.cx - x, s.cz - z) < s.r + pad);

  function place(key: string, lon: number, lat: number, name: string, ry?: number) {
    const def = DEFS[key]; if (!def) return;
    let [x, z] = projectLonLat(lon, lat);
    let p = protos.get(key);
    if (!p) {
      // geometry is built lazily (first time an instance comes within LOD); the radius comes from foot.ts
      const s = OBJ_SCALE * (def.s ?? 1);
      p = { key, geos: null, lod: def.lod, cast: !!def.cast && shadows, r: (OBJ_FOOT[key] ?? 60) * s, meshes: [], inst: [] };
      protos.set(key, p);
    }
    // exact coordinates: an object overlapping a landmark model shrinks to fit beside it (the landmark wins);
    // only when its true position lies inside the landmark itself is it stepped just outside the footprint
    let sc = 1;
    for (const s of landmarks) {
      const dx = x - s.cx, dz = z - s.cz, d = Math.hypot(dx, dz), avail = d - s.r - 0.2;
      if (avail >= p.r * sc) continue;
      const fit = key === "wind" ? 1 : Math.max(0.3, avail / p.r);
      sc = Math.min(sc, fit);
      if (avail < p.r * sc) { const a = d > 1e-3 ? Math.atan2(dz, dx) : 0.7, to = s.r + 0.2 + p.r * sc; x = s.cx + Math.cos(a) * to; z = s.cz + Math.sin(a) * to; }
    }
    const land = landAt(x, z), pr = p.r * sc;
    // city plinths sit at the city-centre hex height: objects overlapping one must sit on top of it
    let h = land ? Math.max(0, heightAt(x, z, 1) - LAND_BASE) : 0, inCity = false;
    for (const c of cityDisc) if (Math.hypot(c.x - x, c.z - z) < c.r + pr) { inCity = true; h = Math.max(h, c.h); }
    const rot = ry ?? hash2(Math.round(x * 7), Math.round(z * 7)) * Math.PI * 2;
    p.inst.push({ x, z, ry: rot, h, lift: land ? LAND_BASE + (inCity ? 0.27 : 0.04) : 0.04, s: sc });
    points.push({ x, z, r: pr * 0.8, kind: key, name });
  }

  // --- infrastructure (exact coordinates)
  const infraKind: Record<string, string> = { port: "port", airport: "airport", "power-coal": "coal", "power-nuclear": "nuclear", "power-hydro": "hydro", dam: "hydro", "power-solar": "solar", "power-wind": "wind", refinery: "refinery", spaceport: "spaceport", iit: "iit", iim: "iim" };
  const wind: Inst[] = [];
  for (const f of D.infra) {
    const key = infraKind[f.kind]; if (!key) continue;
    const [x, z] = projectLonLat(f.lon, f.lat);
    let ry: number | undefined;
    if (key === "port" || key === "nuclear" || key === "spaceport") { const d = seaDir(x, z); if (d) ry = ryToward(d) + (key === "spaceport" ? -Math.PI / 2 : 0); }
    if (key === "hydro") { const d = riverDir(x, z); if (d) ry = ryToward(d); }
    if (key === "nuclear" && ry !== undefined) ry += 0; // cooling water (+z) towards the sea
    place(key, f.lon, f.lat, f.name, ry);
    if (key === "wind") { const p = protos.get("wind")!; wind.push(p.inst[p.inst.length - 1]); }
  }
  // traffic hubs not already covered by an infra point of the same kind (within 15 km)
  for (const t of D.traffic) {
    const [x, z] = projectLonLat(t.lon, t.lat);
    const p = protos.get(t.kind);
    if (p && p.inst.some((q) => Math.hypot(q.x - x, q.z - z) < 15)) continue;
    let ry: number | undefined; if (t.kind === "port") { const d = seaDir(x, z); if (d) ry = ryToward(d); }
    place(t.kind, t.lon, t.lat, t.name, ry);
  }
  // --- resources
  const resKind: Record<string, string> = { coal: "coal_mine", iron: "iron", bauxite: "bauxite", gold: "metal_mine", uranium: "metal_mine", diamonds: "diamonds", marble: "marble", tea: "tea", coffee: "coffee", spices: "spices", rubber: "rubber", mangoes: "mangoes", apples: "apples", silk: "silk", salt: "salt", fish: "fish", cotton: "cotton", wheat: "wheat", rice: "rice", sugarcane: "sugarcane", jute: "jute", saffron: "saffron" };
  for (const r of D.resources) {
    let key = resKind[r.kind];
    const [x, z] = projectLonLat(r.lon, r.lat); const land = landAt(x, z);
    if (r.kind === "oil") key = land ? "oil" : "oilSea";
    if (r.kind === "gas") key = land ? "gas" : "gasSea";
    if (!key) continue;
    place(key, r.lon, r.lat, r.label ?? r.kind);
  }
  // --- military (publicly known sites only; generic flag + low buildings, no sensitive detail)
  for (const m of D.military) {
    const key = /air/.test(m.kind) ? "milAir" : /naval|shipyard/.test(m.kind) ? "milNaval" : "mil";
    let ry: number | undefined; if (key === "milNaval") { const [x, z] = projectLonLat(m.lon, m.lat); const d = seaDir(x, z); if (d) ry = ryToward(d); }
    place(key, m.lon, m.lat, m.name, ry);
  }
  // --- parks & reserves (skip ones drawn as natural-wonder landmarks)
  for (const pk of D.parks) {
    const [x, z] = projectLonLat(pk.lon, pk.lat); if (nearLandmark(x, z, 3)) continue;
    const fl = (pk.flagship ?? []).join(" ").toLowerCase();
    const key = pk.kind === "ramsar" ? "bird" : /rhino/.test(fl) ? "rhino" : /lion/.test(fl) ? "lion" : pk.kind === "tiger-reserve" || /tiger/.test(fl) ? "tiger" : /elephant/.test(fl) ? "elephant" : pk.kind === "biosphere" ? "forest" : "deer";
    place(key, pk.lon, pk.lat, pk.name);
  }
  for (const pk of D.peaks) { const [x, z] = projectLonLat(pk.lon, pk.lat); if (!nearLandmark(x, z, 2)) place("peak", pk.lon, pk.lat, pk.name); }
  for (const ps of D.passes) place("pass", ps.lon, ps.lat, ps.name);
  // --- historic sites (skip those that coincide with a modelled landmark)
  for (const s of D.sites) {
    const [x, z] = projectLonLat(s.lon, s.lat); if (nearLandmark(x, z, 1.5)) continue;
    place("h_" + s.kind, s.lon, s.lat, s.name);
  }

  // instanced meshes (built on demand, capacity = instance count)
  function buildProto(p: Proto) {
    const def = DEFS[p.key];
    const b = new MB(); def.build(b);
    p.geos = b.build(OBJ_SCALE * (def.s ?? 1));
    for (const k of KINDS) {
      const g = p.geos[k]; if (!g) continue;
      g.setAttribute("aH", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
      const m = new THREE.InstancedMesh(g, mats[k], Math.max(1, p.inst.length));
      m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.visible = false;
      if (p.cast && k !== "water") { m.castShadow = true; m.customDepthMaterial = mats.depth; }
      p.meshes.push(m); group.add(m);
    }
  }
  const queue: Proto[] = [];
  // spinning wind-turbine rotors (instanced)
  const rotorG = P.rotorGeometry(); rotorG.scale(OBJ_SCALE, OBJ_SCALE, OBJ_SCALE);
  rotorG.setAttribute("aH", new THREE.BufferAttribute(new Float32Array(rotorG.attributes.position.count), 1));
  const rotors = new THREE.InstancedMesh(rotorG, mats.stone, Math.max(1, wind.length * P.WIND_POS.length));
  rotors.count = 0; rotors.frustumCulled = false; rotors.castShadow = shadows; if (shadows) rotors.customDepthMaterial = mats.depth;
  group.add(rotors);

  const cp = new THREE.Vector3(), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), pv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), sv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ZA = new THREE.Vector3(0, 0, 1);
  return {
    group, points,
    update(cam, enabled, t, ex, lodK = 1) {
      cam.getWorldPosition(cp);
      for (const p of protos.values()) {
        let n = 0;
        if (enabled) for (const s of p.inst) {
          const y = s.lift + s.h * ex;
          if (Math.hypot(cp.x - s.x, cp.y - y, cp.z - s.z) > p.lod * lodK) continue;
          if (!p.geos) { if (!queue.includes(p)) queue.push(p); break; }
          q.setFromAxisAngle(UP, s.ry); pv.set(s.x, y, s.z); sv.setScalar(s.s); mtx.compose(pv, q, sv);
          for (const m of p.meshes) m.setMatrixAt(n, mtx);
          n++;
        }
        for (const m of p.meshes) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; }
      }
      // lazy prototype builds within a small per-frame budget (landmarks get their own 8 ms)
      const t0 = performance.now();
      while (queue.length && performance.now() - t0 < 6) buildProto(queue.shift()!);
      let r = 0;
      if (enabled) for (const s of wind) {
        const y = s.lift + s.h * ex;
        if (Math.hypot(cp.x - s.x, cp.y - y, cp.z - s.z) > 700 * lodK) continue;
        const c = Math.cos(s.ry), sn = Math.sin(s.ry);
        P.WIND_POS.forEach(([lx, lz], k) => {
          const zz = lz + 7.5; // hub just in front of the nacelle
          pv.set(s.x + (lx * c + zz * sn) * OBJ_SCALE, y + 102 * OBJ_SCALE, s.z + (-lx * sn + zz * c) * OBJ_SCALE);
          q.setFromAxisAngle(UP, s.ry); qs.setFromAxisAngle(ZA, t * 1.4 + k * 0.7); q.multiply(qs);
          mtx.compose(pv, q, one); rotors.setMatrixAt(r++, mtx);
        });
      }
      rotors.count = r; rotors.visible = r > 0; if (r) rotors.instanceMatrix.needsUpdate = true;
    },
    buildAll: () => { for (const p of protos.values()) if (!p.geos) buildProto(p); queue.length = 0; },
    stats: () => ({ protos: protos.size, instances: [...protos.values()].reduce((a, p) => a + p.inst.length, 0) }),
  };
}
