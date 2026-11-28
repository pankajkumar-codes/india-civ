// Decorations: trees, peaks, hills, crop fields, city skylines, wonders, rivers and border ribbons.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Terrain, type City, type Wonder } from "../core/types";
import { COLS, ROWS, R, neighbor, inGrid, terrain, elevation, cellX, cellY, hash2, rivers, borders } from "../core/world";
import { projectLonLat } from "../core/geo";
import { hUnit, isLand, cellIndexAt, hMaxAround, LAND_BASE } from "./terrain";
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
  treesNear: THREE.Object3D; treesFar: THREE.Object3D; cities: THREE.Group; wonders: THREE.Group;
  borders: THREE.Group; rivers: THREE.Object3D; cityGlow: THREE.Mesh;
  cityPts: { city: City; x: number; z: number; i: number; top: number }[];
  wonderPts: { w: Wonder; x: number; z: number; i: number }[];
}

export function buildProps(U: SharedUniforms, cities: City[], wonders: Wonder[], shadows: boolean): Props {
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
      const p: Inst = { x: cellX(c, r) + Math.cos(a) * d, y: LAND_BASE, z: cellY(r) + Math.sin(a) * d, sx: s, sy: s * (0.85 + 0.4 * hash2(c, r + k)), sz: s, rot: a, col: pal[(c + r + k) % pal.length], h: hUnit[i] };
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

  // ---- mountain peaks + hills
  const peakSnowG = vcolor(new THREE.ConeGeometry(1, 1, 5, 2).translate(0, 0.5, 0).toNonIndexed(), (y) => (y > 0.5 ? [1, 1, 1] : lin("#8a7e70")));
  const peakRockG = vcolor(new THREE.ConeGeometry(1, 1, 5, 2).translate(0, 0.5, 0).toNonIndexed(), (y) => (y > 0.75 ? lin("#c9c2b8") : lin("#857a6c")));
  const hillG = vcolor(new THREE.SphereGeometry(1, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), () => [1, 1, 1]);
  const snowP: Inst[] = [], rockP: Inst[] = [], hillP: Inst[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c, t = terrain[i], e = elevation[i];
    if (blocked[i] || !isLand(i)) continue;
    let isMtn = t === Terrain.Mountains || t === Terrain.Snow;
    if (t === Terrain.OutsideLand && e > 1800) {
      let lo = e; for (let k = 0; k < 6; k++) { const [nc, nr] = neighbor(c, r, k); if (inGrid(nc, nr)) lo = Math.min(lo, elevation[nr * COLS + nc]); }
      const relief = e - lo;
      isMtn = (e > 5800 && relief > 200) || (relief > 550 && hash2(c * 13, r * 7) < 0.7);
    }
    const rot = hash2(c, r * 3) * 6.28;
    if (isMtn) {
      const jx = (hash2(c * 3, r) - 0.5) * R * 0.5, jz = (hash2(c, r * 5) - 0.5) * R * 0.5;
      const hgt = 3 + Math.max(0, e) / 650 * (0.8 + 0.4 * hash2(c * 7, r * 7)), rad = R * (0.62 + 0.2 * hash2(c * 2, r * 9));
      const snowy = t === Terrain.Snow || e > 4300;
      (snowy ? snowP : rockP).push({ x: cellX(c, r) + jx, y: LAND_BASE - 0.2, z: cellY(r) + jz, sx: rad, sy: hgt, sz: rad, rot, col: t === Terrain.OutsideLand ? "#d8d2c8" : "#ffffff", h: hUnit[i] });
      if (e > 3000 && hash2(c * 17, r * 3) < 0.5) {
        (snowy ? snowP : rockP).push({ x: cellX(c, r) - jx * 1.4 + 2, y: LAND_BASE - 0.2, z: cellY(r) - jz * 1.2 + 1.5, sx: rad * 0.6, sy: hgt * 0.62, sz: rad * 0.6, rot: rot + 1, col: "#f2eee8", h: hUnit[i] });
      }
    } else if (t === Terrain.Hills) {
      const rad = R * (0.34 + 0.12 * hash2(c * 3, r * 11));
      hillP.push({ x: cellX(c, r) + (hash2(c, r) - 0.5) * 4, y: LAND_BASE - 0.1, z: cellY(r) + (hash2(r, c) - 0.5) * 4, sx: rad, sy: 1.1 + hash2(c * 5, r) * 1.3, sz: rad, rot, col: "#8f9358", h: hUnit[i] });
    }
  }
  const peakMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), U, { key: "peak" });
  const hillMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), U, { key: "hill" });
  group.add(instanced(peakSnowG, peakMat, snowP, U, "peak", { cast: shadows }), instanced(peakRockG, peakMat, rockP, U, "peak", { cast: shadows }),
    instanced(hillG, hillMat, hillP, U, "hill", { cast: shadows }));

  // ---- crop fields
  const fieldP: Inst[] = [];
  const CROPS = ["#c8c25a", "#8fb04a", "#d6b55a", "#6f9a3c", "#b9c86a"];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c; if (terrain[i] !== Terrain.Farmland || blocked[i]) continue;
    const rot = Math.floor(hash2(c * 5, r * 7) * 3) * (Math.PI / 3) + Math.PI / 6;
    const ux = Math.cos(rot), uz = -Math.sin(rot);
    for (let k = -1; k <= 1; k++) {
      fieldP.push({ x: cellX(c, r) + uz * k * 3.5, y: LAND_BASE, z: cellY(r) - ux * k * 3.5, sx: 9.6 - Math.abs(k) * 2.6, sy: 0.14, sz: 3.1, rot, col: CROPS[(c * 3 + r * 7 + k + 5) % CROPS.length], h: hUnit[i] });
    }
  }
  const fieldMat = patch(new THREE.MeshLambertMaterial(), U, { key: "field" });
  group.add(instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), fieldMat, fieldP, U, "field"));

  // ---- cities
  const bP: Inst[] = [], plinthP: Inst[] = [], glowP: Inst[] = [];
  const STONE = ["#efe4d0", "#e2d3b8", "#d4c3a6", "#c6ced4", "#dcd6cc", "#bfc9cf", "#e9d9bf"];
  cityPts.forEach(({ city, x, z, i }, ci) => {
    const tier = city.tier, rad = RAD[tier], hm = HMAX[tier], h = hUnit[i];
    plinthP.push({ x, y: LAND_BASE - 0.15, z, sx: rad * 1.18, sy: 0.4, sz: rad * 1.18, rot: Math.PI / 6, col: "#a39c90", h });
    glowP.push({ x, y: LAND_BASE + 0.45, z, sx: rad * 4.5 + 10, sy: 1, sz: rad * 4.5 + 10, rot: 0, col: "#ffffff", h });
    const nb = NB[tier];
    for (let k = 0; k < nb; k++) {
      const u = hash2(ci * 97 + k, 13 + k * 7), w = hash2(ci * 31 + k * 3, 5 + k);
      const d = Math.sqrt(u) * rad * 0.95, a = w * Math.PI * 2 + k * 2.4;
      const fall = Math.pow(1 - d / rad, 1.4);
      const fp = (tier === 1 ? 1.5 : tier === 2 ? 1.25 : 0.95) * (0.7 + 0.6 * hash2(k, ci));
      const hh = hm * (0.28 + 0.72 * fall) * (0.55 + 0.75 * hash2(ci + k * 5, k));
      bP.push({ x: x + Math.cos(a) * d, y: LAND_BASE, z: z + Math.sin(a) * d, sx: fp, sy: Math.max(0.5, hh), sz: fp * (0.7 + 0.6 * hash2(ci, k * 3)), rot: Math.round(a * 2) * 0.3, col: STONE[(ci + k) % STONE.length], h });
    }
    if (tier <= 2) {
      const nt = tier === 1 ? 4 : 1;
      for (let k = 0; k < nt; k++) {
        const a = k * 1.7 + ci, d = k === 0 ? 0 : rad * 0.25;
        const fp = tier === 1 ? 1.5 : 1.1;
        bP.push({ x: x + Math.cos(a) * d, y: LAND_BASE, z: z + Math.sin(a) * d, sx: fp, sy: hm * (tier === 1 ? 1.75 - k * 0.18 : 1.3), sz: fp, rot: a, col: "#cfe0ea", h, glow: tier === 1 ? 1 : 0.6 });
      }
    }
  });
  const cityGroup = new THREE.Group();
  const bMat = patch(new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.05 }), U, { key: "bldg", windows: true });
  cityGroup.add(instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), bMat, bP, U, "bldg", { glow: true, cast: shadows }));
  const plinthMat = patch(new THREE.MeshLambertMaterial(), U, { key: "plinth" });
  cityGroup.add(instanced(new THREE.CylinderGeometry(1, 1.06, 1, 6).translate(0, 0.5, 0), plinthMat, plinthP, U, "plinth"));
  // night glow pools (additive)
  const glowTex = radialTexture();
  const glowMat = patch(new THREE.MeshBasicMaterial({ map: glowTex, color: "#ffb15a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), U, { key: "glow", grow: true });
  const cityGlow = instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glowMat, glowP, U, "glow", { receive: false });
  cityGlow.renderOrder = 3;
  cityGroup.add(cityGlow);
  group.add(cityGroup);

  // ---- wonders: golden low-poly monument (plinth + hall + dome + spire)
  const wonderPts: Props["wonderPts"] = [];
  const wP: Inst[] = [];
  for (const w of wonders) {
    const [x, z] = projectLonLat(w.lon, w.lat);
    const i = cellIndexAt(x, z); if (i < 0 || !isLand(i)) continue;
    wonderPts.push({ w, x, z, i });
    wP.push({ x, y: LAND_BASE, z, sx: 1, sy: 1, sz: 1, rot: hash2(i, 3) * 6.28, col: w.kind === "natural" ? "#9fd0a0" : "#f1c45a", h: hUnit[i] });
  }
  const wG = mergeGeometries([
    new THREE.BoxGeometry(4.2, 0.6, 4.2).translate(0, 0.3, 0),
    new THREE.BoxGeometry(2.6, 1.6, 2.6).translate(0, 1.4, 0),
    new THREE.SphereGeometry(1.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 2.2, 0),
    new THREE.ConeGeometry(0.25, 1.6, 6).translate(0, 4.0, 0),
    ...[[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].map(([a, b]) => new THREE.CylinderGeometry(0.22, 0.28, 3.0, 6).translate(a, 2.1, b)),
  ].map(ni))!;
  const wMat = patch(new THREE.MeshStandardMaterial({ color: "#ffffff", metalness: 0.35, roughness: 0.35, emissive: new THREE.Color("#4a3008") }), U, { key: "wonder" });
  const wonderGroup = new THREE.Group();
  wonderGroup.add(instanced(wG, wMat, wP, U, "wonder", { cast: shadows }));
  group.add(wonderGroup);

  // ---- rivers (ribbons, width grows with camera distance via uLineW)
  const riverGroup = ribbons(rivers.map((rv) => ({ pts: rv.points, w: [0, 1.0, 1.5, 2.2][rv.size] ?? 1, lift: 0.3 })), 2.5);
  const rMat = patch(new THREE.MeshLambertMaterial({ color: "#3d9ad6", emissive: new THREE.Color("#0b2c48"), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), U, { key: "river", side: true, sideExp: 0.6 });
  const riverMesh = new THREE.Mesh(riverGroup, rMat); riverMesh.frustumCulled = false; riverMesh.receiveShadow = true;
  group.add(riverMesh);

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

  return { group, treesNear, treesFar, cities: cityGroup, wonders: wonderGroup, borders: bordersGroup, rivers: riverMesh, cityGlow, cityPts, wonderPts };
}

/** polylines -> ribbon geometry with aSide (perpendicular * halfwidth) and aH draped on hex tops */
function ribbons(lines: { pts: [number, number][]; w: number; lift: number }[], step: number): THREE.BufferGeometry {
  const P: number[] = [], S: number[] = [], H: number[] = [], I: number[] = [];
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
