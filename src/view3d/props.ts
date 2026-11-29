// Decorations: trees, crop fields, city skylines (regional character), rivers and border ribbons. Landmarks: landmarks.ts; map objects: objects.ts.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Terrain, type City } from "../core/types";
import { railnet, routes } from "../core/data";
import { cityGeo } from "../render/scene";
import rivers3d from "../../data/rivers3d.json";
import { DISTRICT_COLOR } from "../render/icons";
import { COLS, ROWS, R, neighbor, inGrid, terrain, elevation, cellX, cellY, hash2, rivers, borders } from "../core/world";
import { projectLonLat } from "../core/geo";
import { hUnit, isLand, cellIndexAt, hMaxAround, LAND_BASE, surfaceH } from "./terrain";
import { patch, depthMat, type SharedUniforms } from "./shaders";

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0);
const tmpC = new THREE.Color();

interface Inst { x: number; y: number; z: number; sx: number; sy: number; sz: number; rot: number; col: THREE.ColorRepresentation; h: number; glow?: number }

/** InstancedMesh with per-instance aH (and optional aGlow) from a list */
function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, list: Inst[], U: SharedUniforms, key: string, opts: { glow?: boolean; cast?: boolean; receive?: boolean } = {}) {
  const n = Math.max(1, list.length);
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const aH = new Float32Array(n), aGlow = new Float32Array(n);
  list.forEach((p, k) => {
    tmpQ.setFromAxisAngle(UPV, p.rot); tmpS.set(p.sx, p.sy, p.sz); tmpP.set(p.x, p.y, p.z);
    tmpM.compose(tmpP, tmpQ, tmpS); mesh.setMatrixAt(k, tmpM);
    mesh.setColorAt(k, tmpC.set(p.col)); aH[k] = p.h; aGlow[k] = p.glow ?? 0;
  });
  mesh.count = list.length;
  geo.setAttribute("aH", new THREE.InstancedBufferAttribute(aH, 1));
  if (opts.glow) geo.setAttribute("aGlow", new THREE.InstancedBufferAttribute(aGlow, 1));
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false; // shader lift + scattered instances
  if (opts.cast) { mesh.castShadow = true; mesh.customDepthMaterial = depthMat(U, key); }
  mesh.receiveShadow = opts.receive ?? true;
  return mesh;
}

function vcolor(g: THREE.BufferGeometry, fn: (y: number, i: number) => [number, number, number]) {
  const p = g.getAttribute("position"); const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const [r, gg, b] = fn(p.getY(i), i); c[i * 3] = r; c[i * 3 + 1] = gg; c[i * 3 + 2] = b; }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g;
}
const ni = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
const lin = (hex: string): [number, number, number] => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// ---------------------------------------------------------------------------------------------------------
export interface Props {
  group: THREE.Group;
  treesNear: THREE.Object3D; treesFar: THREE.Object3D; cities: THREE.Group;
  borders: THREE.Group; rivers: THREE.Object3D; transport: THREE.Group; cityGlow: THREE.Mesh;
  /** city district hexes (same cells as the 2D map), for the badges in index.ts */
  districtPts: { city: string; name: string; type: string; x: number; z: number; i: number }[];
  cityPts: { city: City; x: number; z: number; i: number; top: number }[];
}
/** footprint circle of a landmark / map object that city buildings, trees and fields keep clear of */
export interface Clear { x: number; z: number; r: number; lm?: boolean }

// regional skyline character: palette + height factor
const REGION: Record<string, { pal?: string[]; hk?: number }> = {
  jaipur: { pal: ["#e0957a", "#d98468", "#e8a68c", "#cf7a60", "#efb59a"], hk: 0.55 },
  jodhpur: { pal: ["#7aa6d8", "#8fb6e0", "#6b98cc", "#a8c6e8", "#e8dcc4"], hk: 0.5 },
  udaipur: { pal: ["#f2eee6", "#ebe4d6", "#f6f2ea", "#e2d8c4"], hk: 0.55 },
  varanasi: { pal: ["#e0b070", "#d89a5a", "#ecc890", "#c98a4a", "#f0dcb0"], hk: 0.6 },
  "new-delhi": { pal: ["#e8dcc8", "#d8c4a4", "#c9a888", "#e6d6bc", "#b88a6a"], hk: 0.62 },
  delhi: { pal: ["#e8dcc8", "#d8c4a4", "#c9a888", "#e6d6bc", "#b88a6a"], hk: 0.62 },
  mumbai: { pal: ["#cfd8de", "#bfcad2", "#e8e6e0", "#a8b8c4", "#dcdcd8", "#9fb2c0"], hk: 1.3 },
  kolkata: { pal: ["#e2c9a8", "#d8b894", "#c9a888", "#e8d8bc", "#b9a080"], hk: 0.8 },
  jaisalmer: { pal: ["#d9b26a", "#e0bd78", "#cfa65c"], hk: 0.5 },
};

export function buildProps(U: SharedUniforms, cities: City[], clear: Clear[], shadows: boolean): Props {
  const group = new THREE.Group();
  // ---- city footprints first (to keep trees/fields off them)
  const cityPts: Props["cityPts"] = [];
  const blocked = new Uint8Array(COLS * ROWS);
  const RAD = [0, 11, 7, 4.2, 2.6], HMAX = [0, 8.5, 5, 3, 1.9], NB = [0, 34, 16, 8, 4];
  for (const city of cities) {
    const [x, z] = projectLonLat(city.lon, city.lat);
    const i = cellIndexAt(x, z); if (i < 0) continue;
    cityPts.push({ city, x, z, i, top: HMAX[city.tier] * (city.tier === 1 ? 1.8 : 1.1) });
    const rad = RAD[city.tier] + R;
    for (let dz = -rad; dz <= rad; dz += R) for (let dx = -rad; dx <= rad; dx += R) {
      const j = cellIndexAt(x + dx, z + dz); if (j >= 0) blocked[j] = 1;
    }
  }

  for (const c of clear) {
    const rr = c.r * 0.9;
    for (let dz = -rr; dz <= rr; dz += R * 0.6) for (let dx = -rr; dx <= rr; dx += R * 0.6) {
      if (dx * dx + dz * dz > rr * rr) continue;
      const j = cellIndexAt(c.x + dx, c.z + dz); if (j >= 0) blocked[j] = 1;
    }
  }

  // ---- trees
  const coneG = vcolor(mergeGeometries([
    new THREE.ConeGeometry(0.95, 2.4, 6).translate(0, 1.75, 0),
    new THREE.CylinderGeometry(0.16, 0.2, 0.6, 5).translate(0, 0.3, 0),
  ].map(ni))!, (y) => (y < 0.58 ? lin("#6b4a2e") : [1, 1, 1]));
  const roundG = vcolor(mergeGeometries([
    new THREE.IcosahedronGeometry(1.05, 0).translate(0, 1.6, 0),
    new THREE.CylinderGeometry(0.16, 0.22, 0.7, 5).translate(0, 0.35, 0),
  ].map(ni))!, (y) => (y < 0.68 ? lin("#6b4a2e") : [1, 1, 1]));
  const near: { cone: Inst[]; round: Inst[] } = { cone: [], round: [] }, far: { cone: Inst[]; round: Inst[] } = { cone: [], round: [] };
  const FOREST = ["#3f6f2e", "#4f7f36", "#36602a", "#5a8a3a"], JUNGLE = ["#2a6a2c", "#1f5a26", "#38782f", "#2d7038"], MANG = ["#3c6e55", "#2f5e48"];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c, t = terrain[i];
    if (blocked[i] || !isLand(i)) continue;
    let n = 0, kind: "cone" | "round" = "cone", pal = FOREST;
    if (t === Terrain.Forest) { n = 4; kind = hash2(c, r) < 0.6 ? "cone" : "round"; }
    else if (t === Terrain.Jungle) { n = 5; kind = "round"; pal = JUNGLE; }
    else if (t === Terrain.Mangrove) { n = 4; kind = "round"; pal = MANG; }
    else if (t === Terrain.Grassland || t === Terrain.Marsh) { n = hash2(c * 3, r * 5) < 0.18 ? 1 : 0; kind = "round"; }
    else if (t === Terrain.Hills) { n = hash2(c * 5, r * 3) < 0.25 ? 2 : 0; kind = "cone"; }
    else if (t === Terrain.OutsideLand && elevation[i] > 200 && elevation[i] < 3200) { n = hash2(c * 9, r * 7) < 0.08 ? 2 : 0; kind = "cone"; }
    for (let k = 0; k < n; k++) {
      const a = hash2(c * 31 + k, r * 17) * Math.PI * 2, d = (k === 0 ? 0.15 : 0.35 + 0.3 * hash2(c + k * 7, r * 3)) * R;
      const s = (0.75 + 0.6 * hash2(c * 11 + k, r * 23)) * (t === Terrain.Jungle ? 1.25 : 1);
      const tx = cellX(c, r) + Math.cos(a) * d, tz = cellY(r) + Math.sin(a) * d, th = surfaceH(tx, tz);
      if (th < 0 || th > 4.0) continue; // in water or above the treeline
      const p: Inst = { x: tx, y: LAND_BASE, z: tz, sx: s, sy: s * (0.85 + 0.4 * hash2(c, r + k)), sz: s, rot: a, col: pal[(c + r + k) % pal.length], h: th };
      ((k === 0 ? far : near)[kind]).push(p);
    }
  }
  const treeMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), U, { key: "tree" });
  const mk = (set: { cone: Inst[]; round: Inst[] }, tag: string) => {
    const g = new THREE.Group();
    g.add(instanced(coneG.clone(), treeMat, set.cone, U, "tree", { cast: shadows }), instanced(roundG.clone(), treeMat, set.round, U, "tree", { cast: shadows }));
    g.name = tag; return g;
  };
  const treesFar = mk(far, "treesFar"), treesNear = mk(near, "treesNear");
  coneG.dispose(); roundG.dispose();
  group.add(treesFar, treesNear);

  // (mountain relief is drawn by the terrain itself; no generic peak / hill cones)

  // (crop fields: the terrain shader draws the real field patchwork up close)

  // ---- cities
  const bP: Inst[] = [], plinthP: Inst[] = [], glowP: Inst[] = [];
  const STONE = ["#efe4d0", "#e2d3b8", "#d4c3a6", "#c6ced4", "#dcd6cc", "#bfc9cf", "#e9d9bf"];
  // push a building out of every landmark / object footprint it falls into
  const nudge = (bx: number, bz: number, k: number): [number, number] => {
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (const c of clear) {
        const dx = bx - c.x, dz = bz - c.z, d = Math.hypot(dx, dz), need = c.r + (c.lm ? 1.6 : 0.9);
        if (d >= need) continue;
        const a = d > 1e-3 ? Math.atan2(dz, dx) : k * 2.4;
        const to = need + 0.3 + hash2(k, 77) * 1.2;
        bx = c.x + Math.cos(a) * to; bz = c.z + Math.sin(a) * to; moved = true;
      }
      if (!moved) break;
    }
    return [bx, bz];
  };
  cityPts.forEach(({ city, x, z, i }, ci) => {
    const tier = city.tier, h = hUnit[i];
    const reg = REGION[city.id] ?? REGION[city.name.toLowerCase()] ?? {};
    const pal = reg.pal ?? STONE, hk = reg.hk ?? 1;
    // slightly smaller clusters where a landmark shares the city's ground
    const lms = clear.filter((c) => c.lm && Math.hypot(c.x - x, c.z - z) < RAD[tier] + c.r + 6);
    const crowded = lms.length > 0;
    // buildings near a landmark stay low so the monument reads (diorama "protected zone")
    const lowK = (bx: number, bz: number) => { let k = 1; for (const c of lms) { const d = Math.hypot(bx - c.x, bz - c.z) - c.r; k = Math.min(k, 0.22 + 0.78 * THREE.MathUtils.smoothstep(d, 1, 9)); } return k; };
    // ...and smaller in plan, so landmarks that were shrunk to fit their exact coordinates are not dwarfed
    const fpK = (bx: number, bz: number) => { let k = 1; for (const c of lms) { const d = Math.hypot(bx - c.x, bz - c.z) - c.r; k = Math.min(k, 0.4 + 0.6 * THREE.MathUtils.smoothstep(d, 0.5, 8)); } return k; };
    const rad = RAD[tier] * (crowded ? 0.85 : 1), hm = HMAX[tier] * hk;
    plinthP.push({ x, y: LAND_BASE + 0.2, z, sx: rad * 1.18, sy: 1, sz: rad * 1.18, rot: Math.PI / 6, col: "#b5ab9a", h });
    glowP.push({ x, y: LAND_BASE + 0.45, z, sx: rad * 4.5 + 10, sy: 1, sz: rad * 4.5 + 10, rot: 0, col: "#ffffff", h });
    const nb = NB[tier];
    for (let k = 0; k < nb; k++) {
      const u = hash2(ci * 97 + k, 13 + k * 7), w = hash2(ci * 31 + k * 3, 5 + k);
      const d = Math.sqrt(u) * rad * 0.95, a = w * Math.PI * 2 + k * 2.4;
      const fall = Math.pow(1 - d / rad, 1.4);
      const fp = (tier === 1 ? 1.5 : tier === 2 ? 1.25 : 0.95) * (0.7 + 0.6 * hash2(k, ci));
      const hh = hm * (0.28 + 0.72 * fall) * (0.55 + 0.75 * hash2(ci + k * 5, k));
      const [bx, bz] = nudge(x + Math.cos(a) * d, z + Math.sin(a) * d, ci * 131 + k);
      const fk = fpK(bx, bz);
      bP.push({ x: bx, y: LAND_BASE, z: bz, sx: fp * fk, sy: Math.max(0.35, hh * lowK(bx, bz)), sz: fp * fk * (0.7 + 0.6 * hash2(ci, k * 3)), rot: Math.round(a * 2) * 0.3, col: pal[(ci + k) % pal.length], h });
    }
    if (tier <= 2) {
      const nt = tier === 1 ? 4 : 1;
      for (let k = 0; k < nt; k++) {
        const a = k * 1.7 + ci, d = k === 0 ? 0 : rad * 0.25;
        const fp = tier === 1 ? 1.5 : 1.1;
        const [bx, bz] = nudge(x + Math.cos(a) * d, z + Math.sin(a) * d, ci * 17 + k + 900);
        if (hk < 0.7 && k > 0) continue; // low-rise historic cities: no glass towers
        bP.push({ x: bx, y: LAND_BASE, z: bz, sx: fp * fpK(bx, bz), sy: hm * (tier === 1 ? 1.75 - k * 0.18 : 1.3) * lowK(bx, bz), sz: fp * fpK(bx, bz), rot: a, col: "#cfe0ea", h, glow: tier === 1 ? 1 : 0.6 });
      }
    }
  });
  const cityGroup = new THREE.Group();
  const bMat = patch(new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.05 }), U, { key: "bldg", windows: true });
  cityGroup.add(instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), bMat, bP, U, "bldg", { glow: true, cast: shadows }));
  // built-up area: a translucent tint on the ground (not a slab), so rivers, riverfronts and landmarks stay visible
  const plinthMat = patch(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), U, { key: "plinth" });
  const plinth = instanced(new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2), plinthMat, plinthP, U, "plinth", { receive: false }); plinth.renderOrder = 1;
  cityGroup.add(plinth);
  // night glow pools (additive)
  const glowTex = radialTexture();
  const glowMat = patch(new THREE.MeshBasicMaterial({ map: glowTex, color: "#ffb15a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), U, { key: "glow", grow: true });
  const cityGlow = instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glowMat, glowP, U, "glow", { receive: false });
  cityGlow.renderOrder = 3;
  cityGroup.add(cityGlow);
  group.add(cityGroup);

  // ---- rivers (ribbons, width grows with camera distance via uLineW)
  const cut = clear.filter((c) => c.lm);
  const norm = (n: string) => n.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
  const ALIAS: Record<string, string> = { ganga: "ganges", kaveri: "cauvery", mahanadi: "mahananadi", godavari: "godavari", ghaghara: "ghaghara", teesta: "tista", brahmaputra: "brahmaputra" };
  const real = (rivers3d as { lines: { n: string; w: number; p: number[] }[] }).lines;
  const realNames = new Set(real.map((l) => norm(l.n)).filter(Boolean));
  const riverLines = real.map((l) => {
    const pts: [number, number][] = []; for (let i = 0; i < l.p.length; i += 2) pts.push(projectLonLat(l.p[i], l.p[i + 1]) as [number, number]);
    return { pts, w: [1.5, 1.1, 0.8][l.w] ?? 0.8, lift: 0.3 };
  });
  // smaller rivers Natural Earth lacks (Gomti, Sabarmati, Kosi...) keep the map's traced course
  for (const rv of rivers) { const k = norm(rv.name ?? ""); if (k && !realNames.has(ALIAS[k] ?? k) && rv.size <= 2) riverLines.push({ pts: rv.points, w: [0, 0.7, 0.9, 1.2][rv.size] ?? 0.7, lift: 0.3 }); }
  const riverGroup = ribbons(riverLines, 1.5, cut.map((c) => ({ ...c, r: c.r * 0.62 })));
  const rMat = patch(new THREE.MeshLambertMaterial({ color: "#3d9ad6", emissive: new THREE.Color("#0b2c48"), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), U, { key: "river", side: true, sideExp: 0.6 });
  const riverMesh = new THREE.Mesh(riverGroup, rMat); riverMesh.frustumCulled = false; riverMesh.receiveShadow = true;
  group.add(riverMesh);

  // ---- city districts: tinted hex plates on the same cells as the 2D map (badges + names are HTML in index.ts)
  const districtPts: Props["districtPts"] = [];
  const plateP: Inst[] = [];
  for (const g of cityGeo) for (const d of g.districts) {
    if (!inGrid(d.col, d.row)) continue;
    const i = d.row * COLS + d.col, x = cellX(d.col, d.row), z = cellY(d.row);
    districtPts.push({ city: g.c.id, name: d.name, type: d.type, x, z, i });
    plateP.push({ x, y: LAND_BASE + 0.22, z, sx: R * 0.9, sy: 1, sz: R * 0.9, rot: Math.PI / 6, col: DISTRICT_COLOR[d.type] ?? "#8a6a3a", h: isLand(i) ? Math.max(0, hUnit[i]) : 0 });
  }
  if (plateP.length) {
    const plateMat = patch(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), U, { key: "dplate" });
    const plates = instanced(new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2), plateMat, plateP, U, "dplate", { receive: false });
    plates.renderOrder = 2; plates.name = "districtPlates"; cityGroup.add(plates);
  }

  // ---- transport: the real rail network (data/railnet.json) and expressways, draped on the terrain
  const transport = new THREE.Group(); transport.name = "transport";
  const railLines = railnet.lines.filter((l) => l.t >= 6).map((l) => {
    const pts: [number, number][] = []; for (let i = 0; i < l.p.length; i += 2) pts.push(projectLonLat(l.p[i], l.p[i + 1]) as [number, number]);
    return { pts, w: l.t >= 60 ? 0.17 : l.t >= 20 ? 0.14 : 0.11, lift: 0.28 };
  });
  const branch = railnet.lines.filter((l) => l.t < 6).map((l) => {
    const pts: [number, number][] = []; for (let i = 0; i < l.p.length; i += 2) pts.push(projectLonLat(l.p[i], l.p[i + 1]) as [number, number]);
    return { pts, w: 0.09, lift: 0.28 };
  });
  const flatMat = (color: string, key: string, order: number) => patch(new THREE.MeshBasicMaterial({ color, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), U, { key, side: true });
  if (railLines.length) { const m = new THREE.Mesh(ribbons([...railLines, ...branch], 3, cut), flatMat("#4a3b31", "rail", 3)); m.frustumCulled = false; m.renderOrder = 3; m.name = "rail"; transport.add(m); }
  const xw = routes.filter((r) => r.kind === "expressway" && r.path && r.path.length > 1).map((r) => ({ pts: r.path!.map(([lo, la]) => projectLonLat(lo, la) as [number, number]), w: /construction/.test(r.status ?? "") ? 0.18 : 0.28, lift: 0.32 }));
  if (xw.length) { const m = new THREE.Mesh(ribbons(xw, 2.5, cut), flatMat("#d9d2c3", "xway", 4)); m.frustumCulled = false; m.renderOrder = 4; m.name = "expressways"; transport.add(m); }
  group.add(transport);

  // ---- borders: state (pale glowing) + international (gold, with halo)
  const bordersGroup = new THREE.Group();
  const st = borders.filter((b) => b.kind === "state"), intl = borders.filter((b) => b.kind === "international");
  const lineMat = (color: string, opacity: number, key: string, add = false) => patch(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), U, { key, side: true });
  const mkLine = (list: typeof borders, w: number, lift: number, mat: THREE.Material, order: number) => {
    const m = new THREE.Mesh(ribbons(list.map((b) => ({ pts: b.points, w, lift })), 3), mat); m.frustumCulled = false; m.renderOrder = order; return m;
  };
  bordersGroup.add(mkLine(st, 0.55, 0.3, lineMat("#fff4cf", 0.75, "bstate"), 4));
  bordersGroup.add(mkLine(intl, 2.6, 0.35, lineMat("#f2b53a", 0.28, "bintl-halo", true), 5));
  bordersGroup.add(mkLine(intl, 0.85, 0.4, lineMat("#ffd166", 0.95, "bintl"), 6));
  group.add(bordersGroup);

  return { group, treesNear, treesFar, cities: cityGroup, borders: bordersGroup, rivers: riverMesh, transport, cityGlow, cityPts, districtPts };
}

/** polylines -> ribbon geometry with aSide (perpendicular * halfwidth) and aH draped on hex tops */
function ribbons(lines: { pts: [number, number][]; w: number; lift: number }[], step: number, cut: Clear[] = []): THREE.BufferGeometry {
  const P: number[] = [], S: number[] = [], H: number[] = [], I: number[] = [];
  if (cut.length) { // break each line where it passes over a landmark pad (the model carries its own riverfront / ground)
    const G = 40, buckets = new Map<string, Clear[]>();
    for (const c of cut) for (let gx = Math.floor((c.x - c.r) / G); gx <= Math.floor((c.x + c.r) / G); gx++) for (let gz = Math.floor((c.z - c.r) / G); gz <= Math.floor((c.z + c.r) / G); gz++) {
      const k = gx + "," + gz; let a = buckets.get(k); if (!a) buckets.set(k, (a = [])); a.push(c);
    }
    const inside = (x: number, z: number) => { const a = buckets.get(Math.floor(x / G) + "," + Math.floor(z / G)); return !!a && a.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r); };
    const out: typeof lines = [];
    for (const ln of lines) {
      let cur: [number, number][] = [];
      const flush = () => { if (cur.length > 1) out.push({ ...ln, pts: cur }); cur = []; };
      for (let k = 0; k < ln.pts.length; k++) {
        const [ax, az] = ln.pts[k];
        if (inside(ax, az)) flush(); else cur.push([ax, az]);
        const b = ln.pts[k + 1]; if (!b) break;
        const n = Math.ceil(Math.hypot(b[0] - ax, b[1] - az) / 0.3);
        let was = inside(ax, az), lastOut: [number, number] = [ax, az];
        for (let s2 = 1; s2 < n; s2++) {
          const x = ax + ((b[0] - ax) * s2) / n, z = az + ((b[1] - az) * s2) / n, inn = inside(x, z);
          if (inn && !was) { if (cur.length && (cur[cur.length - 1][0] !== lastOut[0] || cur[cur.length - 1][1] !== lastOut[1])) cur.push(lastOut); flush(); }
          else if (!inn && was) cur.push([x, z]);
          if (!inn) lastOut = [x, z];
          was = inn;
        }
      }
      flush();
    }
    lines = out;
  }
  for (const ln of lines) {
    // densify
    const d: [number, number][] = [];
    for (let k = 0; k < ln.pts.length - 1; k++) {
      const [x0, y0] = ln.pts[k], [x1, y1] = ln.pts[k + 1];
      const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / step));
      for (let s = 0; s < n; s++) d.push([x0 + ((x1 - x0) * s) / n, y0 + ((y1 - y0) * s) / n]);
    }
    d.push(ln.pts[ln.pts.length - 1]);
    if (d.length < 2) continue;
    const base = P.length / 3;
    for (let k = 0; k < d.length; k++) {
      const a = d[Math.max(0, k - 1)], b = d[Math.min(d.length - 1, k + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const nx = -tz * ln.w, nz = tx * ln.w;
      const hm = hMaxAround(d[k][0], d[k][1], tx * 2.2, tz * 2.2);
      const y = hm < 0 ? 0.12 : LAND_BASE + ln.lift, h = Math.max(0, hm);
      P.push(d[k][0], y, d[k][1], d[k][0], y, d[k][1]);
      S.push(nx, nz, -nx, -nz); H.push(h, h);
      if (k > 0) { const q = base + (k - 1) * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  const nrm = new Float32Array(P.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  g.setAttribute("aSide", new THREE.Float32BufferAttribute(S, 2));
  g.setAttribute("aH", new THREE.Float32BufferAttribute(H, 1));
  g.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1));
  return g;
}

function radialTexture(): THREE.Texture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64;
  const g = cv.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
