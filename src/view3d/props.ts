// Ground overlays at TRUE scale: city urban areas (from population), real rivers / rail / highways draped on the DEM
// with real widths (and a minimum on-screen width when far), state + international borders and every admin district
// border. Buildings and trees near the camera: detail.ts; landmarks: landmarks.ts; map objects: objects.ts.
import * as THREE from "three";
import type { City } from "../core/types";
import { railnet, roadnet, routes } from "../core/data";
import rivers3d from "../../data/rivers3d.json";
import { COLS, ROWS, R, neighbor, inGrid, cellX, cellY, rivers, borders, districtIdx, stateIdx, CORNER } from "../core/world";
import { projectLonLat } from "../core/geo";
import { cellIndexAt } from "./terrain";
import { patch, type SharedUniforms } from "./shaders";

// ---------------------------------------------------------------------------------------------------------
export interface CityFoot {
  city: City; x: number; z: number; i: number;
  /** mean urban radius (km) from population / density; the outline wobbles around it (rAt) */
  r0: number;
  /** street-grid orientation (rad), deterministic seed, regional palette, height factor, CBD tower propensity 0..1 */
  rot: number; seed: number; pal: string[]; hk: number; cbd: number;
}
/** a polyline obstacle (river / rail / road) that buildings keep clear of: segment + half width (km) */
export interface Seg { ax: number; az: number; bx: number; bz: number; hw: number }
/** a landmark footprint (world AABB) that rivers must not run through; bank = the model carries a riverfront edge */
export interface Pad { x0: number; x1: number; z0: number; z1: number; bank?: boolean }

/** which route types 3D draws: the 2D Layers panel's Railways, Highways and main roads, Expressways (#72) */
export interface TransportOn { rail: boolean; roads: boolean; expressway: boolean }
export const ALL_TRANSPORT: TransportOn = { rail: true, roads: true, expressway: true };

export interface Props {
  group: THREE.Group; cities: THREE.Group;
  borders: THREE.Group; adminBorders: THREE.Mesh; rivers: THREE.Object3D; transport: THREE.Group; cityGlow: THREE.Mesh;
  cityPts: { city: City; x: number; z: number; i: number; top: number }[];
  feet: CityFoot[]; segs: Seg[];
  /** show the route types that are on; a type is built the first time it is turned on (roads only once roadnet has
   *  arrived: call again after loadRoads()) */
  setTransport(on: TransportOn): void;
}

// regional building character: palette + height factor (by city name, else by state)
const STONE = ["#efe4d0", "#e2d3b8", "#d4c3a6", "#c6ced4", "#dcd6cc", "#bfc9cf", "#e9d9bf", "#f2ece2", "#d8cbb5"];
const REGION: Record<string, { pal?: string[]; hk?: number }> = {
  jaipur: { pal: ["#e0957a", "#d98468", "#e8a68c", "#cf7a60", "#efb59a"], hk: 0.7 },
  jodhpur: { pal: ["#7aa6d8", "#8fb6e0", "#6b98cc", "#a8c6e8", "#e8dcc4"], hk: 0.7 },
  udaipur: { pal: ["#f2eee6", "#ebe4d6", "#f6f2ea", "#e2d8c4"], hk: 0.7 },
  varanasi: { pal: ["#e0b070", "#d89a5a", "#ecc890", "#c98a4a", "#f0dcb0"], hk: 0.8 },
  "new-delhi": { pal: ["#e8dcc8", "#d8c4a4", "#c9a888", "#e6d6bc", "#b88a6a"], hk: 0.8 },
  delhi: { pal: ["#e8dcc8", "#d8c4a4", "#c9a888", "#e6d6bc", "#b88a6a"], hk: 0.8 },
  mumbai: { pal: ["#cfd8de", "#bfcad2", "#e8e6e0", "#a8b8c4", "#dcdcd8", "#9fb2c0"], hk: 1.3 },
  kolkata: { pal: ["#e2c9a8", "#d8b894", "#c9a888", "#e8d8bc", "#b9a080"], hk: 0.9 },
  jaisalmer: { pal: ["#d9b26a", "#e0bd78", "#cfa65c"], hk: 0.6 },
};
const STATE_PAL: Record<string, string[]> = {
  RJ: ["#e6c9a0", "#dcb88a", "#e8d2b0", "#d4ae80", "#efdcc0"],
  KL: ["#f2efe8", "#e8e2d6", "#d9e2e0", "#f0e4d0", "#c9d4cf"],
  GA: ["#f2e8d8", "#e8d0b0", "#f0f0ea", "#d8b890"],
};
const hashS = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** urban radius of a city at angle a (km): a smooth irregular outline around r0 */
export function rAt(f: CityFoot, a: number): number {
  const s = f.seed;
  return f.r0 * (1 + 0.2 * Math.sin(3 * a + (s % 7)) + 0.11 * Math.sin(5 * a + (s % 11)) + 0.07 * Math.sin(7 * a + (s % 13)));
}
/** urban area (km²) from population: denser for bigger cities (≈10k/km² small towns .. ≈25k/km² megacities) */
export function urbanArea(pop: number): number {
  const t = THREE.MathUtils.clamp((Math.log10(Math.max(pop, 1e4)) - 5) / 2.3, 0, 1);
  return pop / (10000 + 15000 * t);
}

export function buildProps(U: SharedUniforms, cities: City[], pads: Pad[], opts: { mobile?: boolean; transport?: TransportOn } = {}): Props {
  const group = new THREE.Group();
  // ---- city urban footprints (true size from population)
  const cityPts: Props["cityPts"] = [], feet: CityFoot[] = [];
  for (const city of cities) {
    const [x, z] = projectLonLat(city.lon, city.lat);
    const i = cellIndexAt(x, z); if (i < 0) continue;
    const pop = Math.max(city.population || 0, 20000);
    const r0 = Math.sqrt(urbanArea(pop) / Math.PI);
    const seed = hashS(city.id);
    const reg = REGION[city.id] ?? REGION[city.name.toLowerCase()] ?? {};
    const pal = reg.pal ?? STATE_PAL[city.state] ?? STONE;
    const cbd = city.tier === 1 ? 1 : city.tier === 2 ? 0.45 : city.tier === 3 ? 0.12 : 0;
    feet.push({ city, x, z, i, r0, rot: ((seed % 1000) / 1000) * (Math.PI / 2), seed, pal, hk: reg.hk ?? 1, cbd });
    cityPts.push({ city, x, z, i, top: 0.03 });
  }

  // ---- urban area: a subtle draped tint (what a city looks like from far away), and a night glow
  const cityGroup = new THREE.Group(); cityGroup.name = "cities";
  const NR = 6, NA = 40;
  const tintGeo = (alpha: (u: number) => number) => {
    const P: number[] = [], C: number[] = [], I: number[] = [];
    for (const f of feet) {
      const base = P.length / 3;
      P.push(f.x, 0, f.z); C.push(1, 1, 1, alpha(0));
      for (let k = 1; k <= NR; k++) for (let a = 0; a < NA; a++) {
        const ang = (a / NA) * Math.PI * 2, rr = rAt(f, ang) * (k / NR) * 1.12;
        P.push(f.x + Math.cos(ang) * rr, 0, f.z + Math.sin(ang) * rr); C.push(1, 1, 1, alpha(k / NR));
      }
      for (let a = 0; a < NA; a++) I.push(base, base + 1 + ((a + 1) % NA), base + 1 + a);
      for (let k = 1; k < NR; k++) for (let a = 0; a < NA; a++) {
        const p0 = base + 1 + (k - 1) * NA + a, p1 = base + 1 + (k - 1) * NA + ((a + 1) % NA), q0 = p0 + NA, q1 = p1 + NA;
        I.push(p0, p1, q0, p1, q1, q0);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(C, 4));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(P.length).map((_, j) => (j % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute("aH", new THREE.Float32BufferAttribute(new Float32Array(P.length / 3), 1));
    g.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1));
    return g;
  };
  const tintMat = patch(new THREE.MeshBasicMaterial({ color: "#aaa398", vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), U, { key: "utint", drape: true });
  const tint = new THREE.Mesh(tintGeo((u) => 0.62 * (1 - THREE.MathUtils.smoothstep(u, 0.62, 1))), tintMat);
  tint.frustumCulled = false; tint.renderOrder = 1; tint.name = "urbanTint"; cityGroup.add(tint);
  const glowMat = patch(new THREE.MeshBasicMaterial({ color: "#ffb15a", vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), U, { key: "uglow", drape: true });
  const cityGlow = new THREE.Mesh(tintGeo((u) => 0.3 * Math.pow(1 - u, 1.6)), glowMat);
  cityGlow.frustumCulled = false; cityGlow.renderOrder = 3; cityGroup.add(cityGlow);
  group.add(cityGroup);

  const segs: Seg[] = [];
  const toSegs = (lines: { pts: [number, number][]; hw: number }[], pad = 0) => {
    for (const l of lines) for (let k = 0; k < l.pts.length - 1; k++) segs.push({ ax: l.pts[k][0], az: l.pts[k][1], bx: l.pts[k + 1][0], bz: l.pts[k + 1][1], hw: l.hw + pad });
  };

  // ---- rivers: real courses, real widths (major ≈ 700 m, medium 400 m, minor 250 m) and ≥ ~2 px wide from afar
  const norm = (n: string) => n.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
  const ALIAS: Record<string, string> = { ganga: "ganges", kaveri: "cauvery", mahanadi: "mahananadi", teesta: "tista" };
  const real = (rivers3d as { lines: { n: string; w: number; p: number[] }[] }).lines;
  const realNames = new Set(real.map((l) => norm(l.n)).filter(Boolean));
  let riverLines: Line[] = real.map((l) => {
    const pts: [number, number][] = []; for (let i = 0; i < l.p.length; i += 2) pts.push(projectLonLat(l.p[i], l.p[i + 1]) as [number, number]);
    return { pts, hw: ([0.7, 0.4, 0.25][l.w] ?? 0.25) / 2, minPx: [1.6, 1.25, 1.0][l.w] ?? 1 };
  });
  // smaller rivers Natural Earth lacks (Gomti, Sabarmati, Kosi...) keep the map's traced course
  for (const rv of rivers) { const k = norm(rv.name ?? ""); if (k && !realNames.has(ALIAS[k] ?? k) && rv.size <= 2) riverLines.push({ pts: rv.points, hw: ([0, 0.12, 0.18, 0.25][rv.size] ?? 0.12) / 2, minPx: 0.8 }); }
  // landmark footprints: a river never runs through a monument; a model built with its own riverfront (bank) gets the
  // river along that edge (Natural Earth 1:10m courses are ~1 km off in places)
  riverLines = warpRivers(riverLines, pads);
  toSegs(riverLines, 0.03);
  // (drawn in the transparent pass after the urban tint, so the tint never washes over the water)
  const rMat = patch(new THREE.MeshLambertMaterial({ color: "#3d8fc6", emissive: new THREE.Color("#0b2c48"), transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), U, { key: "river", side: true, drape: true });
  const riverMesh = new THREE.Mesh(ribbons(riverLines, 0.75), rMat); riverMesh.frustumCulled = false; riverMesh.receiveShadow = true; riverMesh.renderOrder = 2;
  group.add(riverMesh);

  // ---- transport: the real rail network (data/railnet.json), highways (data/roadnet.json) and expressways, draped on
  // the terrain at real widths. The minimum on-screen width (minPx = half width in px) keeps them readable from a
  // region-wide view, like the 2D Rail and Roads layers; close up they shrink to their true width.
  // Each route type is built only when its 2D layer is on (#72): the highways alone are ~85k points of ribbons, and
  // building them for a layer the viewer turned off made opening 3D slower for nothing.
  const transport = new THREE.Group(); transport.name = "transport";
  // lift = extra polygon offset for a ribbon drawn over another one at the same place (expressway core over its casing)
  const flatMat = (color: string, key: string, lift = 0) => patch(new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, polygonOffset: true, polygonOffsetFactor: -3 - lift, polygonOffsetUnits: -3 - lift }), U, { key, side: true, drape: true });
  const ribbonMesh = (lines: Line[], step: number, mat: THREE.Material, order: number, name: string): THREE.Mesh[] => {
    if (!lines.length) return [];
    const m = new THREE.Mesh(ribbons(lines, step), mat); m.frustumCulled = false; m.renderOrder = order; m.name = name; transport.add(m); return [m];
  };
  const buildRoads = () => {
    // National Highways (c 0) everywhere; State Highways (c 1) on desktop only (≈ 52k more points); district roads stay 2D-only
    const q = roadnet.q || 1000, maxC = opts.mobile ? 0 : 1;
    const roadLines: Line[][] = [[], []];
    for (const l of roadnet.lines) {
      if (l.c > maxC) continue;
      const pts: [number, number][] = [];
      let x = l.p[0], y = l.p[1];
      for (let i = 0; i < l.p.length; i += 2) { if (i) { x += l.p[i]; y += l.p[i + 1]; } pts.push(projectLonLat(x / q, y / q) as [number, number]); }
      if (pts.length > 1) roadLines[l.c].push({ pts, hw: l.c ? 0.0065 : 0.01, minPx: l.c ? 0.45 : 0.9 });
    }
    for (const rl of roadLines) toSegs(rl, 0.006);
    return [...ribbonMesh(roadLines[1], 2, flatMat("#a8864f", "road-sh"), 3, "stateHighways"), ...ribbonMesh(roadLines[0], 2, flatMat("#a8452a", "road-nh"), 3, "nationalHighways")];
  };
  const buildRail = () => {
    const railLines: Line[] = railnet.lines.map((l) => {
      const pts: [number, number][] = []; for (let i = 0; i < l.p.length; i += 2) pts.push(projectLonLat(l.p[i], l.p[i + 1]) as [number, number]);
      // Dedicated Freight Corridors (f) are drawn as wide as the busiest trunk lines
      return { pts, hw: l.f || l.t >= 60 ? 0.012 : l.t >= 6 ? 0.008 : 0.006, minPx: l.f || l.t >= 60 ? 1.2 : l.t >= 20 ? 0.95 : l.t >= 6 ? 0.75 : 0.55 };
    });
    toSegs(railLines, 0.008);
    return ribbonMesh(railLines, 1.5, flatMat("#2e221a", "rail"), 4, "rail");
  };
  const buildExpressways = () => {
    // the 2D map's look (orange core on a dark casing; paler while under construction), always on top
    const xr = routes.filter((r) => r.kind === "expressway" && r.path && r.path.length > 1);
    const xLine = (r: (typeof xr)[number], hw: number, minPx: number): Line => ({ pts: r.path!.map(([lo, la]) => projectLonLat(lo, la) as [number, number]), hw, minPx });
    const building = (r: (typeof xr)[number]) => /construction/.test(r.status ?? "");
    const xCase = xr.map((r) => xLine(r, 0.025, building(r) ? 1.4 : 1.8));
    toSegs(xCase, 0.005);
    return [
      ...ribbonMesh(xCase, 1.0, flatMat("#63351a", "xway-case"), 5, "expressways"),
      ...ribbonMesh(xr.filter((r) => !building(r)).map((r) => xLine(r, 0.017, 1.0)), 1.0, flatMat("#f08a24", "xway", 2), 6, "expresswaysOpen"),
      ...ribbonMesh(xr.filter(building).map((r) => xLine(r, 0.012, 0.75)), 1.0, flatMat("#e8b880", "xway-build", 2), 6, "expresswaysBuilding"),
    ];
  };
  const builders: Record<keyof TransportOn, () => THREE.Mesh[]> = { rail: buildRail, roads: buildRoads, expressway: buildExpressways };
  const built: Partial<Record<keyof TransportOn, THREE.Mesh[]>> = {};
  const setTransport = (on: TransportOn) => {
    for (const k of Object.keys(builders) as (keyof TransportOn)[]) {
      if (on[k] && !built[k] && (k !== "roads" || roadnet.lines.length)) built[k] = builders[k]();
      for (const m of built[k] ?? []) m.visible = on[k];
    }
  };
  setTransport(opts.transport ?? ALL_TRANSPORT);
  group.add(transport);

  // ---- borders: state (pale) + international (gold, with halo) - not physical, so a constant on-screen width
  const bordersGroup = new THREE.Group();
  const st = borders.filter((b) => b.kind === "state"), intl = borders.filter((b) => b.kind === "international");
  const lineMat = (color: string, opacity: number, key: string, add = false) => patch(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), U, { key, side: true, drape: true });
  const mkLine = (list: typeof borders, px: number, mat: THREE.Material, order: number, step = 2) => {
    const m = new THREE.Mesh(ribbons(list.map((b) => ({ pts: b.points, hw: 0.001, minPx: px })), step), mat); m.frustumCulled = false; m.renderOrder = order; return m;
  };
  bordersGroup.add(mkLine(st, 1.1, lineMat("#fff4cf", 0.75, "bstate"), 4));
  bordersGroup.add(mkLine(intl, 3.2, lineMat("#f2b53a", 0.28, "bintl-halo", true), 5));
  bordersGroup.add(mkLine(intl, 1.3, lineMat("#ffd166", 0.95, "bintl"), 6));
  group.add(bordersGroup);

  // ---- admin district borders (every district): the same hex edges the 2D map draws, faint
  const adminBorders = new THREE.Mesh(ribbons(districtEdges().map((pts) => ({ pts, hw: 0.0008, minPx: 0.6 })), 4), lineMat("#fff8e6", 0.42, "bdist"));
  adminBorders.frustumCulled = false; adminBorders.renderOrder = 4; adminBorders.name = "districtBorders";
  bordersGroup.add(adminBorders);

  return { group, cities: cityGroup, borders: bordersGroup, adminBorders, rivers: riverMesh, transport, cityGlow, cityPts, feet, segs, setTransport };
}

/** hex edges between two districts of the same state (state borders are drawn separately), chained into polylines */
function districtEdges(): [number, number][][] {
  const key = (x: number, z: number) => Math.round(x * 100) + "," + Math.round(z * 100);
  const adj = new Map<string, { p: [number, number]; n: string[] }>();
  const add = (a: [number, number], b: [number, number]) => {
    const ka = key(a[0], a[1]), kb = key(b[0], b[1]);
    let A = adj.get(ka); if (!A) adj.set(ka, (A = { p: a, n: [] }));
    let B = adj.get(kb); if (!B) adj.set(kb, (B = { p: b, n: [] }));
    A.n.push(kb); B.n.push(ka);
  };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c, k = districtIdx[i], s = stateIdx[i]; if (!k || !s) continue;
    for (let e = 0; e < 3; e++) { // E, SE, SW: each shared edge once
      const [nc, nr] = neighbor(c, r, e); if (!inGrid(nc, nr)) continue;
      const j = nr * COLS + nc; if (stateIdx[j] !== s || !districtIdx[j] || districtIdx[j] === k) continue;
      const cx = cellX(c, r), cz = cellY(r);
      add([cx + CORNER[e][0] * R, cz + CORNER[e][1] * R], [cx + CORNER[(e + 1) % 6][0] * R, cz + CORNER[(e + 1) % 6][1] * R]);
    }
  }
  const used = new Set<string>(), out: [number, number][][] = [];
  const ek = (a: string, b: string) => (a < b ? a + "|" + b : b + "|" + a);
  for (const [k0, v0] of adj) for (const n0 of v0.n) {
    if (used.has(ek(k0, n0))) continue;
    const line: [number, number][] = [v0.p]; let prev = k0, cur = n0;
    used.add(ek(prev, cur));
    for (;;) {
      const C = adj.get(cur)!; line.push(C.p);
      if (C.n.length !== 2) break;
      const nx = C.n[0] === prev ? C.n[1] : C.n[0];
      if (used.has(ek(cur, nx))) break;
      used.add(ek(cur, nx)); prev = cur; cur = nx;
    }
    out.push(line);
  }
  return out;
}

interface Line { pts: [number, number][]; hw: number; minPx: number }

/** keep river ribbons out of landmark footprints; pull a river onto a model's riverfront edge (bank) when it is close */
function warpRivers(lines: Line[], pads: Pad[]): Line[] {
  const distRect = (p: Pad, x: number, z: number) => {
    const dx = Math.max(p.x0 - x, 0, x - p.x1), dz = Math.max(p.z0 - z, 0, z - p.z1);
    if (dx === 0 && dz === 0) return -Math.min(x - p.x0, p.x1 - x, z - p.z0, p.z1 - z); // inside: negative depth
    return Math.hypot(dx, dz);
  };
  // pushes first (two passes), riverfronts last so no later push undoes them
  const nb = pads.filter((p) => !p.bank), bk = pads.filter((p) => p.bank);
  for (const p of [...nb, ...nb, ...bk]) {
    const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
    const reach = p.bank ? 2.5 : 0.8;
    // nearest line
    let bl = -1, bd = 1e9;
    lines.forEach((l, li) => { for (let k = 0; k < l.pts.length - 1; k++) { const d = segPt(l.pts[k], l.pts[k + 1], cx, cz); if (d < bd) { bd = d; bl = li; } } });
    if (bl < 0 || bd > reach + Math.max(p.x1 - p.x0, p.z1 - p.z0)) continue;
    const L = lines[bl];
    // densify near the pad so the local bend is smooth
    const pts: [number, number][] = [];
    for (let k = 0; k < L.pts.length - 1; k++) {
      const a = L.pts[k], b = L.pts[k + 1]; pts.push(a);
      if (Math.min(Math.hypot(a[0] - cx, a[1] - cz), Math.hypot(b[0] - cx, b[1] - cz)) < 8) {
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1);
        for (let s = 1; s < n; s++) pts.push([a[0] + ((b[0] - a[0]) * s) / n, a[1] + ((b[1] - a[1]) * s) / n]);
      }
    }
    pts.push(L.pts[L.pts.length - 1]);
    for (let it = 0; it < 4; it++) {
      let kk = 0, dm = 1e9;
      pts.forEach(([x, z], k) => { const d = distRect(p, x, z); if (d < dm) { dm = d; kk = k; } });
      const want = L.hw + (p.bank ? 0.004 : 0.02);
      const delta = want - dm; // > 0: push out, < 0: pull in (bank only)
      if (Math.abs(delta) < 0.005 || (delta < 0 && !p.bank)) break;
      // direction: away from the footprint at the closest point
      const [qx, qz] = pts[kk]; let ux = qx - THREE.MathUtils.clamp(qx, p.x0, p.x1), uz = qz - THREE.MathUtils.clamp(qz, p.z0, p.z1);
      if (Math.hypot(ux, uz) < 1e-6) { ux = qx - cx; uz = qz - cz; }
      const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
      // smooth, distance-weighted bend of the course around the closest point
      const span = Math.max(1.5, Math.abs(delta) * 3 + Math.max(p.x1 - p.x0, p.z1 - p.z0));
      for (let k = 0; k < pts.length; k++) {
        const r = Math.hypot(pts[k][0] - qx, pts[k][1] - qz); if (r > span) continue;
        const w = 1 - THREE.MathUtils.smoothstep(r, span * 0.15, span);
        pts[k] = [pts[k][0] + ux * delta * w, pts[k][1] + uz * delta * w];
      }
    }
    if (p.bank) {
      // lay the course along the model's north riverfront edge, blending back to the mapped course beyond it
      const zt = p.z0 - L.hw - 0.004, m = 0.7;
      for (let k = 0; k < pts.length; k++) {
        const [x, z] = pts[k]; if (Math.abs(z - zt) > 1.5) continue;
        const ox = Math.max(p.x0 - x, 0, x - p.x1), w = 1 - THREE.MathUtils.smoothstep(ox, 0, m);
        if (w > 0) pts[k] = [x, z + (zt - z) * w];
      }
    }
    lines[bl] = { ...L, pts };
  }
  return lines;
}
function segPt(a: [number, number], b: [number, number], x: number, z: number) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
  const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
  return Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z);
}

/** polylines -> ribbon geometry: centreline positions (y = 0, draped in the shader), aSide = perpendicular * true half
 * width, aMinPx = minimum half width in screen pixels */
export function ribbons(lines: Line[], step: number): THREE.BufferGeometry {
  const P: number[] = [], S: number[] = [], M: number[] = [], I: number[] = [];
  for (const ln of lines) {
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
      const nx = -tz * ln.hw, nz = tx * ln.hw;
      P.push(d[k][0], 0, d[k][1], d[k][0], 0, d[k][1]);
      S.push(nx, nz, -nx, -nz); M.push(ln.minPx, ln.minPx);
      if (k > 0) { const q = base + (k - 1) * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  const nrm = new Float32Array(P.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  g.setAttribute("aSide", new THREE.Float32BufferAttribute(S, 2));
  g.setAttribute("aMinPx", new THREE.Float32BufferAttribute(M, 1));
  g.setAttribute("aH", new THREE.BufferAttribute(new Float32Array(P.length / 3), 1));
  g.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return g;
}

