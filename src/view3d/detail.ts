// Near-camera TRUE-SCALE detail, Google-Maps style: procedural buildings for every city's real urban area (size from
// population) and real-size trees on forested land, generated per 0.5 km tile around the camera, cached, and packed
// into a few InstancedMeshes. Density falls off from the city centre; big metros get CBD towers. Nothing is placed in
// water, on rivers / rail / expressways, or on landmark, map-object and district footprints.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Terrain } from "../core/types";
import { terrain, hash2 } from "../core/world";
import { cellIndexAt, surfaceH, LAND_BASE } from "./terrain";
import { sampleLake, sampleCover } from "./relief";
import { patch, depthMat, type SharedUniforms } from "./shaders";
import { rAt, type CityFoot, type Seg } from "./props";

export interface ClearC { x: number; z: number; r: number }
export interface Detail {
  group: THREE.Group; buildings: THREE.InstancedMesh; trees: THREE.Group;
  /** city blocks at true size for every city, seen from mid / far zoom (the per-plot buildings replace them up close) */
  mass: THREE.InstancedMesh;
  update(target: THREE.Vector3, cam: THREE.Vector3, dist: number, showCities: boolean, showTrees: boolean): void;
  setShadows(on: boolean): void;
  stats(): { buildings: number; trees: number; tiles: number; pending: number; blocks: number };
  /** finish generating everything in range now (screenshots / tests) */
  flush(): void;
}

const TILE = 0.5; // km
const PLOT = 0.024; // 24 m building plots
const STREET = 6; // every 6th plot row / column is a street, every 25th a wide road

interface TileData { b: Float32Array; nb: number; tc: Float32Array; ntc: number; tr: Float32Array; ntr: number }
// building record: x, z, w, d, h, rot, r, g, b, aH, glow, imp  (12 floats)
const BF = 12;
// tree record: x, z, s, sy, rot, r, g, b, aH, imp (10 floats)
const TF = 10;

const tmpC = new THREE.Color();
const rgbOf = (hex: string) => { tmpC.set(hex); return [tmpC.r, tmpC.g, tmpC.b]; };

export function buildDetail(U: SharedUniforms, feet: CityFoot[], clears: ClearC[], segs: Seg[], opts: { mobile: boolean; shadows: boolean }): Detail {
  const group = new THREE.Group(); group.name = "detail";
  const CAP_B = opts.mobile ? 40_000 : 150_000, CAP_T = opts.mobile ? 15_000 : 60_000;
  const RMAX = opts.mobile ? 5 : 9;

  // ---- spatial indexes (2 km cells)
  const G = 2;
  const gk = (x: number, z: number) => Math.floor(x / G) * 100003 + Math.floor(z / G);
  const segGrid = new Map<number, Seg[]>(), clrGrid = new Map<number, ClearC[]>(), cityGrid = new Map<number, CityFoot[]>();
  const put = <T,>(m: Map<number, T[]>, k: number, v: T) => { let a = m.get(k); if (!a) m.set(k, (a = [])); if (a[a.length - 1] !== v) a.push(v); };
  for (const s of segs) {
    const x0 = Math.min(s.ax, s.bx) - s.hw, x1 = Math.max(s.ax, s.bx) + s.hw, z0 = Math.min(s.az, s.bz) - s.hw, z1 = Math.max(s.az, s.bz) + s.hw;
    if ((x1 - x0) / G > 40 || (z1 - z0) / G > 40) continue;
    for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++) for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) put(segGrid, gx * 100003 + gz, s);
  }
  for (const c of clears) for (let gx = Math.floor((c.x - c.r) / G); gx <= Math.floor((c.x + c.r) / G); gx++) for (let gz = Math.floor((c.z - c.r) / G); gz <= Math.floor((c.z + c.r) / G); gz++) put(clrGrid, gx * 100003 + gz, c);
  for (const f of feet) { const R = f.r0 * 1.45; for (let gx = Math.floor((f.x - R) / G); gx <= Math.floor((f.x + R) / G); gx++) for (let gz = Math.floor((f.z - R) / G); gz <= Math.floor((f.z + R) / G); gz++) put(cityGrid, gx * 100003 + gz, f); }
  const pal = new Map<CityFoot, number[][]>(); for (const f of feet) pal.set(f, f.pal.map(rgbOf));
  const GLASS = ["#8fb0c4", "#a8c0cc", "#7f9fb4", "#c8d4dc", "#d8d2c6"].map(rgbOf);

  const blocked = (x: number, z: number, r: number) => {
    const k = gk(x, z);
    const cl = clrGrid.get(k); if (cl) for (const c of cl) { const dx = x - c.x, dz = z - c.z, rr = c.r + r; if (dx * dx + dz * dz < rr * rr) return true; }
    const sg = segGrid.get(k); if (sg) for (const s of sg) {
      const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / L2));
      const ex = s.ax + dx * u - x, ez = s.az + dz * u - z, rr = s.hw + r;
      if (ex * ex + ez * ez < rr * rr) return true;
    }
    return false;
  };

  // ---- tile generation
  function genTile(tx: number, tz: number): TileData {
    const x0 = tx * TILE, z0 = tz * TILE;
    const B: number[] = [], TC: number[] = [], TR: number[] = [];
    const cs = new Set<CityFoot>();
    for (const [qx, qz] of [[x0, z0], [x0 + TILE, z0], [x0, z0 + TILE], [x0 + TILE, z0 + TILE]]) { const a = cityGrid.get(gk(qx, qz)); if (a) a.forEach((f) => cs.add(f)); }
    const urban = new Float32Array(100); // 10x10 urban mask for tree suppression
    for (const f of cs) {
      const c = Math.cos(f.rot), s = Math.sin(f.rot), P = pal.get(f)!;
      // tile corners in city-local (rotated) coords
      let i0 = 1e9, i1 = -1e9, j0 = 1e9, j1 = -1e9;
      for (const [qx, qz] of [[x0, z0], [x0 + TILE, z0], [x0, z0 + TILE], [x0 + TILE, z0 + TILE]]) {
        const lx = (qx - f.x) * c + (qz - f.z) * s, lz = -(qx - f.x) * s + (qz - f.z) * c;
        i0 = Math.min(i0, lx); i1 = Math.max(i1, lx); j0 = Math.min(j0, lz); j1 = Math.max(j1, lz);
      }
      const big = f.city.tier === 1;
      for (let i = Math.floor(i0 / PLOT); i <= Math.ceil(i1 / PLOT); i++) {
        const im = ((i % STREET) + STREET) % STREET; if (im === 0) continue;
        if (big && ((i % 25) + 25) % 25 === 1) continue;
        for (let j = Math.floor(j0 / PLOT); j <= Math.ceil(j1 / PLOT); j++) {
          const jm = ((j % STREET) + STREET) % STREET; if (jm === 0) continue;
          const lx = (i + 0.5) * PLOT, lz = (j + 0.5) * PLOT;
          const x = f.x + lx * c - lz * s, z = f.z + lx * s + lz * c;
          if (x < x0 || x >= x0 + TILE || z < z0 || z >= z0 + TILE) continue;
          const d = Math.hypot(x - f.x, z - f.z), ang = Math.atan2(z - f.z, x - f.x), ur = d / rAt(f, ang);
          if (ur > 1.3) continue;
          const rho = ur < 1 ? 0.15 + 0.85 * Math.pow(1 - Math.pow(ur, 3), 0.6) : 0.15 * (1 - (ur - 1) / 0.3);
          const h1 = hash2(i * 7 + f.seed, j * 13 + 11), h2 = hash2(i * 31 + 5, j * 17 + f.seed), h3 = hash2(i * 3 + f.seed * 7, j * 29 + 3);
          const mx = Math.min(9, Math.max(0, ((x - x0) / TILE) * 10 | 0)), mz = Math.min(9, Math.max(0, ((z - z0) / TILE) * 10 | 0));
          urban[mz * 10 + mx] = Math.max(urban[mz * 10 + mx], rho);
          if (h1 > rho * 0.95) {
            // open plot: a tree now and then (parks, compounds)
            if (h2 < 0.25 && !blocked(x, z, 0.004)) { const hh = surfaceH(x, z); if (hh >= 0) TR.push(x + (h3 - 0.5) * 0.02, z + (h2 - 0.5) * 0.02, 0.007 + h3 * 0.005, 1, h1 * 6.3, 0.24, 0.42, 0.2, hh, h3); }
            continue;
          }
          // footprint: bigger, regular blocks in the centre, small houses on the fringe
          const fw = (0.011 + h2 * (ur < 0.5 ? 0.011 : 0.008)) * (0.75 + 0.25 * rho), fd = (0.011 + h3 * (ur < 0.5 ? 0.011 : 0.008)) * (0.75 + 0.25 * rho);
          const rr = Math.max(fw, fd) * 0.6;
          if (sampleLake(x, z) > 0.4) continue;
          const hh = surfaceH(x, z); if (hh < 0) continue;
          if (blocked(x, z, rr)) continue;
          // storeys: mostly 2-5; CBD towers in metros
          let st = 1 + Math.floor(hash2(i * 11 + 1, j * 5 + f.seed) * (1.5 + 3.5 * rho));
          let glass = false;
          // business district: a cluster of towers off the centre (not the whole city), apartment blocks scattered
          const cbdR = 0.07 + 0.07 * f.cbd, cd = Math.hypot(x - f.x - f.r0 * 0.12 * Math.cos(f.rot), z - f.z - f.r0 * 0.12 * Math.sin(f.rot)) / f.r0;
          const h4 = hash2(i * 17 + 9, j * 23 + f.seed);
          if (f.cbd > 0 && cd < cbdR && h4 < f.cbd * f.hk * f.hk * Math.pow(1 - cd / cbdR, 1.5) * 0.35) { st = 10 + Math.floor(hash2(i, j + 7) * 32 * f.cbd * Math.min(1, f.hk)); glass = hash2(j, i + 3) < 0.6; }
          else if (f.cbd > 0 && ur > 0.2 && ur < 0.8 && h4 < 0.012 * f.cbd + 0.004) st = 7 + Math.floor(h2 * 9); // apartment blocks
          st = Math.max(1, Math.round(st * (st > 6 ? 1 : f.hk)));
          const h = st * 0.0032 + 0.0012;
          const col = glass ? GLASS[Math.floor(h1 * 997) % GLASS.length] : P[Math.floor(h2 * 997) % P.length];
          const rot = f.rot + (hash2(i + 3, j) < 0.15 ? (h1 - 0.5) * 0.3 : 0);
          const fwk = st > 9 ? 1.3 : 1;
          B.push(x, z, fw * fwk, fd * fwk, h, rot, col[0], col[1], col[2], hh, st > 9 ? 0.6 : 0, st > 9 ? 0 : h1);
        }
      }
    }
    // ---- natural trees (real size: 8-20 m) on land with tree cover / forest terrain, outside built-up plots
    {
      const ci = cellIndexAt(x0 + TILE / 2, z0 + TILE / 2), t = ci >= 0 ? terrain[ci] : Terrain.Ocean;
      const cov = sampleCover(x0 + TILE / 2, z0 + TILE / 2, 0);
      let dens = cov * 1400; // trees per km² (shown canopy, not every real tree)
      if (t === Terrain.Forest) dens = Math.max(dens, 1300); else if (t === Terrain.Jungle) dens = Math.max(dens, 1800); else if (t === Terrain.Mangrove) dens = Math.max(dens, 1500);
      else if (t === Terrain.Desert || t === Terrain.SaltFlat || t === Terrain.Snow || t === Terrain.ColdDesert) dens = Math.min(dens, 15);
      else dens = Math.max(dens, t === Terrain.Farmland || t === Terrain.Plains || t === Terrain.Grassland ? 70 : 40);
      const n = Math.round(dens * TILE * TILE);
      const pal = t === Terrain.Jungle ? [[0.16, 0.42, 0.17], [0.12, 0.35, 0.15], [0.22, 0.47, 0.18]] : t === Terrain.Mangrove ? [[0.24, 0.43, 0.33], [0.18, 0.37, 0.28]] : [[0.25, 0.44, 0.18], [0.31, 0.5, 0.21], [0.21, 0.38, 0.16], [0.35, 0.54, 0.23]];
      const conifer = t === Terrain.Hills || t === Terrain.Mountains || t === Terrain.Snow;
      for (let k = 0; k < n; k++) {
        const hx = hash2(tx * 131 + k, tz * 71 - k * 3), hz = hash2(tz * 97 - k * 5, tx * 37 + k * 11);
        const x = x0 + hx * TILE, z = z0 + hz * TILE;
        // clumpy forests: thin out with a cheap value-noise mask
        const nz = hash2(Math.floor(x * 6), Math.floor(z * 6)); if (nz < 0.25) continue;
        const ub = urban[Math.min(9, (hz * 10) | 0) * 10 + Math.min(9, (hx * 10) | 0)]; if (ub > 0.15) continue;
        const hh = surfaceH(x, z); if (hh < 0 || hh > 3.9 || sampleLake(x, z) > 0.4) continue;
        if (blocked(x, z, 0.004)) continue;
        const hs = hash2(k * 7 + tx, k * 3 + tz), sz = (conifer ? 0.009 : 0.008) + hs * 0.008, col = pal[k % pal.length];
        const cone = conifer ? hs < 0.85 : hs < 0.12;
        (cone ? TC : TR).push(x, z, sz, 0.85 + 0.35 * hash2(k, tx + tz), hx * 6.28, col[0], col[1], col[2], hh, hz);
      }
    }
    return { b: new Float32Array(B), nb: B.length / BF, tc: new Float32Array(TC), ntc: TC.length / TF, tr: new Float32Array(TR), ntr: TR.length / TF };
  }

  // ---- meshes
  const boxG = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  { // roofs a little darker / greyer than walls
    const p = boxG.getAttribute("position"), n = boxG.getAttribute("normal"), c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const roof = n.getY(i) > 0.5; c[i * 3] = roof ? 0.8 : 1; c[i * 3 + 1] = roof ? 0.79 : 1; c[i * 3 + 2] = roof ? 0.77 : 1; }
    boxG.setAttribute("color", new THREE.BufferAttribute(c, 3));
  }
  const bMat = patch(new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.04, vertexColors: true }), U, { key: "bldg", windows: true });
  const mkInst = (geo: THREE.BufferGeometry, mat: THREE.Material, cap: number, key: string, glow: boolean) => {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    const aH = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); aH.setUsage(THREE.DynamicDrawUsage); geo.setAttribute("aH", aH);
    if (glow) { const g = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); g.setUsage(THREE.DynamicDrawUsage); geo.setAttribute("aGlow", g); }
    m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = opts.shadows; m.customDepthMaterial = depthMat(U, key);
    return m;
  };
  const buildings = mkInst(boxG, bMat, CAP_B, "bldg", true); buildings.name = "buildings";
  const ni = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
  const vcol = (g: THREE.BufferGeometry, split: number) => { const p = g.getAttribute("position"), c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const tr = p.getY(i) < split; c[i * 3] = tr ? 0.42 : 1; c[i * 3 + 1] = tr ? 0.29 : 1; c[i * 3 + 2] = tr ? 0.18 : 1; } g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g; };
  // unit trees ~1 tall: crown + trunk
  const coneG = vcol(mergeGeometries([new THREE.ConeGeometry(0.3, 0.8, 6).translate(0, 0.6, 0), new THREE.CylinderGeometry(0.05, 0.07, 0.2, 5).translate(0, 0.1, 0)].map(ni))!, 0.19);
  const roundG = vcol(mergeGeometries([new THREE.IcosahedronGeometry(0.36, 0).scale(1, 0.85, 1).translate(0, 0.62, 0), new THREE.CylinderGeometry(0.05, 0.07, 0.32, 5).translate(0, 0.16, 0)].map(ni))!, 0.29);
  const treeMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), U, { key: "tree" });
  const treeC = mkInst(coneG, treeMat, CAP_T, "tree", false), treeR = mkInst(roundG, treeMat, CAP_T, "tree", false);
  const trees = new THREE.Group(); trees.add(treeC, treeR);
  group.add(buildings, trees);

  // ---- city massing: one true-size block per street block over every city's urban area, built once.
  // Same density / height rules as the per-plot buildings (average storeys of the block), so the transition is seamless.
  const MB: number[] = [];
  const CAP_M = opts.mobile ? 45_000 : 120_000;
  {
    let total = 0; for (const f of feet) total += Math.PI * (f.r0 * 1.15) ** 2;
    // block pitch: ~170 m in cities, coarser if the whole country would exceed the cap
    const M0 = Math.max(0.17, Math.sqrt(total / (CAP_M * 0.55)));
    for (const f of feet) {
      const M = f.city.tier === 1 ? M0 : M0 * 1.15, c = Math.cos(f.rot), s = Math.sin(f.rot), P = pal.get(f)!;
      const n = Math.ceil((f.r0 * 1.2) / M);
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        if (MB.length / 10 >= CAP_M) break;
        const lx = (i + 0.5) * M, lz = (j + 0.5) * M;
        const x = f.x + lx * c - lz * s, z = f.z + lx * s + lz * c;
        const d = Math.hypot(x - f.x, z - f.z), ur = d / rAt(f, Math.atan2(z - f.z, x - f.x));
        if (ur > 1.12) continue;
        const rho = ur < 1 ? 0.15 + 0.85 * Math.pow(1 - Math.pow(ur, 3), 0.6) : 0.15 * (1 - (ur - 1) / 0.3);
        const h1 = hash2(i * 7 + f.seed, j * 13 + 5), h2 = hash2(i * 29 + 3, j * 19 + f.seed);
        if (h1 > 0.25 + rho * 0.8) continue; // parks, open land, compounds
        if (sampleLake(x, z) > 0.4) continue;
        const hh = surfaceH(x, z); if (hh < 0) continue;
        const fw = M * (0.55 + 0.25 * rho), fd = M * (0.55 + 0.25 * rho * (0.7 + 0.6 * h2));
        if (blocked(x, z, Math.max(fw, fd) * 0.5)) continue;
        // average storeys over the block: 1.5-4 normally, towers in the business district of big metros
        let st = (1.5 + 1.9 * rho) * f.hk;
        const cbdR = 0.07 + 0.07 * f.cbd, cd = Math.hypot(x - f.x - f.r0 * 0.12 * Math.cos(f.rot), z - f.z - f.r0 * 0.12 * Math.sin(f.rot)) / f.r0;
        if (f.cbd > 0 && cd < cbdR) st = Math.max(st, 4 + 22 * f.cbd * Math.min(1, f.hk) * Math.pow(1 - cd / cbdR, 1.2) * (0.6 + 0.8 * h2));
        else if (f.cbd > 0 && ur > 0.2 && ur < 0.8 && h2 < 0.06) st += 4 + h1 * 6;
        const h = st * 0.0032 + 0.0012;
        const col = P[Math.floor(h2 * 997) % P.length];
        MB.push(x, z, fw, fd, h, f.rot, col[0], col[1], col[2], hh);
      }
    }
  }
  const NM = Math.floor(MB.length / 10);
  const holeU = { value: new THREE.Vector3(0, 0, 0) };
  const mMat = patch(new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.02, vertexColors: true }), U, { key: "mass", windows: true, hole: holeU });
  const massG = boxG.clone();
  const mass = mkInst(massG, mMat, Math.max(1, NM), "mass", true); mass.name = "cityBlocks"; mass.castShadow = false;
  {
    const gA = massG.getAttribute("aGlow").array as Float32Array;
    for (let k = 0; k < NM; k++) { const o = k * 10; writeInst(mass, k, MB[o], LAND_BASE - 0.006, MB[o + 1], MB[o + 2], MB[o + 4] + 0.006, MB[o + 3], MB[o + 5], MB[o + 6], MB[o + 7], MB[o + 8], MB[o + 9]); gA[k] = 0; }
    mass.count = NM; mass.instanceMatrix.needsUpdate = true; mass.instanceColor!.needsUpdate = true;
    (massG.getAttribute("aH") as THREE.InstancedBufferAttribute).needsUpdate = true;
    (massG.getAttribute("aGlow") as THREE.InstancedBufferAttribute).needsUpdate = true;
    mass.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  }
  group.add(mass);

  // ---- per-frame
  const cache = new Map<number, TileData>(); const order: number[] = [];
  const tkey = (tx: number, tz: number) => tx * 1000003 + tz;
  let lastKey = "", pending = 0, need: { tx: number; tz: number; d: number }[] = [], dirty = false;
  let nB = 0, nT = 0;

  function writeInst(m: THREE.InstancedMesh, k: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, rot: number, r: number, g: number, b: number, h: number) {
    const a = m.instanceMatrix.array as Float32Array, o = k * 16, c = Math.cos(rot), s = Math.sin(rot);
    a[o] = c * sx; a[o + 1] = 0; a[o + 2] = -s * sx; a[o + 3] = 0;
    a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = s * sz; a[o + 9] = 0; a[o + 10] = c * sz; a[o + 11] = 0;
    a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
    const ca = m.instanceColor!.array as Float32Array; ca[k * 3] = r; ca[k * 3 + 1] = g; ca[k * 3 + 2] = b;
    (m.geometry.getAttribute("aH").array as Float32Array)[k] = h;
  }
  function assemble(cx: number, cz: number, camH: number) {
    // tiles nearest the camera first; far tiles keep only their taller / more important buildings
    const list = need.filter((t) => cache.has(tkey(t.tx, t.tz)));
    list.sort((a, b) => a.d - b.d);
    let b = 0, tc = 0, tr = 0;
    const gA = buildings.geometry.getAttribute("aGlow").array as Float32Array;
    const full = opts.mobile ? 1.4 : 2.6;
    for (const t of list) {
      const T = cache.get(tkey(t.tx, t.tz))!;
      const dd = Math.hypot(t.d, camH);
      const keep = THREE.MathUtils.clamp(Math.pow(full / Math.max(dd, 0.01), 1.4), 0.1, 1);
      const keepT = THREE.MathUtils.clamp(Math.pow((full * 0.7) / Math.max(dd, 0.01), 2), 0.04, 1);
      for (let k = 0; k < T.nb && b < CAP_B; k++) {
        const o = k * BF; if (T.b[o + 11] > keep) continue;
        writeInst(buildings, b, T.b[o], LAND_BASE - 0.006, T.b[o + 1], T.b[o + 2], T.b[o + 4] + 0.006, T.b[o + 3], T.b[o + 5], T.b[o + 6], T.b[o + 7], T.b[o + 8], T.b[o + 9]);
        gA[b] = T.b[o + 10]; b++;
      }
      for (let k = 0; k < T.ntc && tc < CAP_T; k++) { const o = k * TF; if (T.tc[o + 9] > keepT) continue; const s = T.tc[o + 2]; writeInst(treeC, tc++, T.tc[o], LAND_BASE - 0.001, T.tc[o + 1], s, s * T.tc[o + 3] * 1.2, s, T.tc[o + 4], T.tc[o + 5], T.tc[o + 6], T.tc[o + 7], T.tc[o + 8]); }
      for (let k = 0; k < T.ntr && tr < CAP_T; k++) { const o = k * TF; if (T.tr[o + 9] > keepT) continue; const s = T.tr[o + 2]; writeInst(treeR, tr++, T.tr[o], LAND_BASE - 0.001, T.tr[o + 1], s, s * T.tr[o + 3], s, T.tr[o + 4], T.tr[o + 5], T.tr[o + 6], T.tr[o + 7], T.tr[o + 8]); }
    }
    for (const [m, n] of [[buildings, b], [treeC, tc], [treeR, tr]] as [THREE.InstancedMesh, number][]) {
      m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true;
      m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16);
      m.instanceColor!.clearUpdateRanges(); m.instanceColor!.addUpdateRange(0, n * 3);
      const aH = m.geometry.getAttribute("aH") as THREE.InstancedBufferAttribute; aH.needsUpdate = true; aH.clearUpdateRanges(); aH.addUpdateRange(0, n);
    }
    const ag = buildings.geometry.getAttribute("aGlow") as THREE.InstancedBufferAttribute; ag.needsUpdate = true; ag.clearUpdateRanges(); ag.addUpdateRange(0, b);
    nB = b; nT = tc + tr; void cx; void cz;
  }

  let lastAsm = 0, camH0 = 0, cx0 = 0, cz0 = 0;
  function update(target: THREE.Vector3, cam: THREE.Vector3, dist: number, showCities: boolean, showTrees: boolean) {
    buildings.visible = showCities && dist < 30; trees.visible = showTrees && dist < 30;
    mass.visible = showCities && dist < 900;
    if (dist >= 30) { holeU.value.z = 0; return; }
    const camH = Math.max(0, cam.y - target.y);
    const Rd = THREE.MathUtils.clamp(dist * 1.5 + 0.8, 1.2, RMAX);
    // focus between the target and the point under the camera (the near part of the view is the most detailed)
    const fx = target.x * 0.75 + cam.x * 0.25, fz = target.z * 0.75 + cam.z * 0.25;
    const key = Math.round(fx / TILE) + "," + Math.round(fz / TILE) + "," + Math.round(Math.log(Rd) * 6);
    if (key !== lastKey) {
      lastKey = key;
      need = [];
      for (let tx = Math.floor((fx - Rd) / TILE); tx <= Math.floor((fx + Rd) / TILE); tx++) for (let tz = Math.floor((fz - Rd) / TILE); tz <= Math.floor((fz + Rd) / TILE); tz++) {
        const mx = (tx + 0.5) * TILE, mz = (tz + 0.5) * TILE, d = Math.hypot(mx - fx, mz - fz); if (d > Rd + TILE) continue;
        need.push({ tx, tz, d: Math.hypot(mx - cam.x, mz - cam.z) });
      }
      need.sort((a, b) => a.d - b.d);
      dirty = true;
    }
    // generate missing tiles within a per-frame budget (nearest first)
    const t0 = performance.now(); pending = 0;
    for (const t of need) {
      const k = tkey(t.tx, t.tz); if (cache.has(k)) continue;
      if (performance.now() - t0 > (opts.mobile ? 5 : 7)) { pending++; continue; }
      cache.set(k, genTile(t.tx, t.tz)); order.push(k); dirty = true;
    }
    while (order.length > 2500) cache.delete(order.shift()!);
    const now = performance.now();
    if (dirty && (pending === 0 || now - lastAsm > 250)) { assemble(fx, fz, camH); lastAsm = now; dirty = pending > 0; camH0 = camH; cx0 = fx; cz0 = fz; }
    // blocks give way to the per-plot buildings where those are generated (only once the ring is complete)
    // blocks give way only where the per-plot buildings are already generated: the largest complete disc around the focus
    let rDone = Rd;
    for (const t of need) { if (cache.has(tkey(t.tx, t.tz))) continue; const r = Math.hypot((t.tx + 0.5) * TILE - fx, (t.tz + 0.5) * TILE - fz) - TILE * 0.75; if (r < rDone) rDone = r; }
    holeU.value.set(fx, fz, Math.max(0, rDone - 0.35));
    void camH0; void cx0; void cz0;
  }
  return {
    group, buildings, trees, mass, update,
    setShadows: (on) => { buildings.castShadow = on; treeC.castShadow = on; treeR.castShadow = on; },
    stats: () => ({ buildings: nB, trees: nT, tiles: cache.size, pending, blocks: NM }),
    flush: () => { for (const t of need) { const k = tkey(t.tx, t.tz); if (!cache.has(k)) { cache.set(k, genTile(t.tx, t.tz)); order.push(k); } } dirty = true; lastKey = ""; },
  };
}
