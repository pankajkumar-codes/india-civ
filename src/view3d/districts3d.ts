// City "districts" (IIT Patna, Bihar Secretariat, Takht Sri Patna Sahib, Nhava Sheva Docks...) as TRUE-SIZE 3D models,
// one per district of every city (561), placed inside the city's real urban footprint. We have no exact coordinates
// for these, so they are placed deterministically by role (government / finance / holy near the centre, campuses in
// the middle ring, industry / ports / airports at the edge; ports and harbours on the water) - except where the real
// thing is already on the map at its true position (a wonder of the same name, an airport / port / mine / power plant /
// base of the matching kind inside the city): then the district is that model and no duplicate is drawn.
import * as THREE from "three";
import type { City } from "../core/types";
import { MB } from "./mb";
import * as M from "./models";
import * as P from "./models2";
import { DEFS } from "./objdefs";
import { meshesFrom, type LmMats, type LmSite } from "./landmarks";
import { surfaceH, LAND_BASE } from "./terrain";
import { sampleLake } from "./relief";
import { rAt, type CityFoot, type Seg } from "./props";
import type { ObjPoint } from "./objects";
import { rng } from "./mb";

type Col = THREE.ColorRepresentation;
type Fix = readonly [number, number, number];
interface Model { build: (b: MB) => void; r: number; fix?: Fix; water?: boolean }

export interface DSite {
  city: City; name: string; type: string; x: number; z: number; r: number; rot: number;
  /** anchored to an existing model (wonder or map object) at its true position: nothing extra is built */
  anchor: string | null;
  model: Model | null; group: THREE.Group | null; h: number; lod: number; built: boolean; top: number;
}
export interface Districts3D { group: THREE.Group; sites: DSite[]; update(cam: THREE.Camera, enabled: boolean, ex: number, lodK?: number): void; buildAll(): void }

// ---------------------------------------------------------------------------------------------------------
// small helpers (metres; north = -z)
function ground(b: MB, w: number, d: number, col: Col) { b.box(w, 12, d, 0, -12, 0, col); }
/** triangular-prism gable roof, ridge along x, eaves at y */
function gable(b: MB, w: number, d: number, h: number, x: number, y: number, z: number, col: Col) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
  g.translate(0, 0.5, 0); g.scale(w, h / 1.5, d / 2 / 0.866); g.translate(x, y, z); b.add(g, col);
}
/** sawtooth factory roof over a w x d hall at height y */
function sawtooth(b: MB, w: number, d: number, x: number, y: number, z: number, col: Col, n = 6) {
  for (let k = 0; k < n; k++) gable(b, w, d / n, 4, x, y, z - d / 2 + (k + 0.5) * (d / n), col);
}
function chimney(b: MB, x: number, z: number, h: number, r = 3, col: Col = "#b8b0a4") { b.cyl(r * 0.7, r, h, x, 0, z, col, 10); b.cyl(r * 0.75, r * 0.75, h * 0.06, x, h * 0.88, z, "#c9452f", 10); }
function tank(b: MB, x: number, z: number, r: number, h: number, col: Col = "#e8e6e0") { b.cyl(r, r, h, x, 0, z, col, 14); b.dome(r, x, h, z, col, 14, undefined, 0.25); }
function trees(b: MB, R: () => number, n: number, w: number, d: number, avoid = 0) {
  for (let k = 0; k < n; k++) { const x = (R() - 0.5) * w, z = (R() - 0.5) * d; if (Math.abs(x) < avoid && Math.abs(z) < avoid) continue; M.tree(b, x, z, 6 + R() * 5, ["#3f7a34", "#2f6a2c", "#4b8a3a"][k % 3]); }
}
function parking(b: MB, R: () => number, w: number, d: number, x: number, z: number) {
  b.box(w, 0.3, d, x, 0, z, "#6a6c6e");
  const CC = ["#e8e6e0", "#c9452f", "#2f4f7a", "#3a3a3a", "#b8bcc0", "#d8b040"];
  for (let i = -w / 2 + 4; i < w / 2 - 2; i += 3) for (let j = -d / 2 + 4; j < d / 2 - 2; j += 7) if (R() < 0.7) b.box(1.8, 1.5, 4.4, x + i, 0.3, z + j, CC[Math.floor(R() * CC.length)]);
}
function windowsBand(b: MB, w: number, h: number, d: number, x: number, z: number, body: Col, glass: Col, floors: number) {
  b.box(w, h, d, x, 0, z, body);
  for (let f = 0; f < floors; f++) b.box(w + 0.3, 1.3, d + 0.3, x, 1.2 + f * (h / floors), z, glass, "metal");
}

// ---------------------------------------------------------------------------------------------------------
// district models (true size, metres)
const university = (seed: number): Model => ({ r: 340, build: (b) => {
  const R = rng(seed);
  ground(b, 620, 480, "#7f9a52");
  b.box(110, 20, 26, 0, 0, -120, "#a85a3c"); b.box(18, 42, 18, 0, 0, -120, "#a85a3c"); b.box(20, 1.5, 20, 0, 42, -120, "#c8a888"); // main building + clock tower
  b.box(112, 1.2, 28, 0, 20, -120, "#c8a888");
  for (let k = 0; k < 10; k++) { const sx = k % 2 ? 1 : -1, row = Math.floor(k / 2); b.box(70, 12 + (k % 3) * 3, 18, sx * 140, 0, -150 + row * 60, k % 3 ? "#b06a48" : "#d8cbb5"); }
  b.box(120, 0.5, 80, 0, 0, -40, "#8fb05a"); // quad lawn
  // playing field with a running track
  b.box(190, 0.4, 120, 30, 0, 140, "#b5563a"); b.box(170, 0.6, 100, 30, 0, 140, "#6fa548"); b.box(1, 0.7, 100, 30, 0, 140, "#f0f0f0");
  b.box(60, 14, 40, -200, 0, 150, "#d8cbb5"); gable(b, 60, 40, 8, -200, 14, 150, "#7a8a96"); // sports hall
  trees(b, R, 70, 600, 460, 60);
} });
const techPark = (seed: number): Model => ({ r: 260, build: (b) => {
  const R = rng(seed);
  ground(b, 480, 380, "#8a9a7a");
  const G = ["#7fa6c2", "#5f8aa8", "#9fbccc", "#6d98b0"];
  for (let k = 0; k < 7; k++) { const h = 30 + R() * 70, x = -170 + (k % 4) * 110, z = -90 + Math.floor(k / 4) * 150; b.box(40, h, 32, x, 0, z, G[k % 4], "metal"); b.box(42, 2, 34, x, h, z, "#d8dcdf"); }
  b.box(120, 0.4, 70, 0, 0, 30, "#8fb05a"); water(b, 50, 24, 0, 30);
  parking(b, R, 160, 60, 120, 150); trees(b, R, 40, 470, 370, 0);
} });
const finance = (seed: number): Model => ({ r: 220, build: (b) => {
  const R = rng(seed);
  ground(b, 420, 380, "#9a968e");
  for (let k = 0; k < 9; k++) {
    const h = 60 + R() * 130, x = -150 + (k % 3) * 150, z = -140 + Math.floor(k / 3) * 140, w = 30 + R() * 16;
    if (k % 2) b.box(w, h, w, x, 0, z, "#8fb0c4", "metal"); else windowsBand(b, w, h, w, x, z, "#d8d2c6", "#5f7f96", Math.floor(h / 4));
    b.box(w * 0.5, 6, w * 0.5, x, h, z, "#b8bcc0");
  }
  b.box(80, 0.5, 60, 0, 0, 0, "#c9c2b4"); trees(b, R, 18, 400, 360, 60);
} });
const government = (seed: number): Model => ({ r: 230, build: (b) => {
  const R = rng(seed);
  ground(b, 440, 360, "#87a05a");
  const S = "#d9bf91", S2 = "#c8a978";
  b.box(220, 24, 34, 0, 0, -40, S); b.box(222, 2, 36, 0, 24, -40, S2);
  for (const sx of [-1, 1]) b.box(34, 22, 90, sx * 110, 0, 0, S);
  for (let k = 0; k < 18; k++) b.cyl(1.2, 1.4, 18, -85 + k * 10, 2, -22.5, "#efe4cf", 8); // colonnade
  b.cyl(18, 18, 14, 0, 26, -40, S); b.dome(18, 0, 40, -40, "#efe4cf", 20); M.finial(b, 0, 58, -40, 4);
  b.box(140, 0.5, 120, 0, 0, 90, "#8fb05a"); water(b, 18, 90, 0, 90);
  b.cyl(0.3, 0.4, 30, 0, 0, 150, "#d8d8d8", 6); b.box(0.2, 4, 6, 0, 26, 153, "#f2a33a");
  trees(b, R, 30, 430, 350, 130);
} });
const gurdwara = (seed: number): Model => ({ r: 120, build: (b) => {
  const R = rng(seed);
  ground(b, 230, 230, "#efece4");
  water(b, 90, 90, 0, 40); b.box(96, 1, 96, 0, -0.5, 40, "#f4f0e7");
  b.box(36, 18, 36, 0, 0, -60, "#f6f4ee"); b.onion(9, 14, 0, 18, -60, "#e8b93a", 16, "metal");
  for (const [x, z] of [[-16, -76], [16, -76], [-16, -44], [16, -44]]) M.chhatri(b, x, 18, z, 2.4, "#f6f4ee", "#e8b93a", 6, "metal");
  b.box(150, 12, 14, 0, 0, -100, "#f2efe8"); b.cyl(0.4, 0.4, 32, 40, 0, -40, "#d8d8d8", 6); b.box(0.2, 4, 6, 40, 28, -37, "#f2a33a");
  trees(b, R, 8, 220, 220, 80);
} });
const mosque = (_s: number): Model => ({ r: 110, build: (b) => { ground(b, 200, 200, "#d8cbb5"); M.mosque(b, { body: "#efe9dc", dome: "#f6f2ea" }); } });
const church = (_s: number): Model => ({ r: 90, build: (b) => { ground(b, 160, 160, "#8fb05a"); P.church(b); } });
const monastery = (_s: number): Model => ({ r: 110, build: (b) => { ground(b, 200, 180, "#b8a888"); P.tibetanMonastery(b); } });
const stupa = (_s: number): Model => ({ r: 90, build: (b) => { ground(b, 160, 160, "#c9b48a"); M.sanchi(b); } });
const hinduTemple = (seed: number, south: boolean, jain = false): Model => ({ r: 120, build: (b) => {
  ground(b, 220, 220, "#d8cbb5");
  if (south) M.dravidaTemple(b, { h: 34 }); else M.nagaraTemple(b, jain ? { col: "#f4f0e7", band: "#e6dfd2", h: 32 } : { col: "#e6cfa6", band: "#c9a878", h: 36 });
  const R = rng(seed); trees(b, R, 8, 210, 210, 70);
} });
const ghats = (seed: number): Model => ({ r: 160, water: true, build: (b) => {
  const R = rng(seed);
  ground(b, 300, 140, "#d8c09a");
  for (let k = 0; k < 6; k++) b.box(300, 1.2, 12, 0, -k * 1.2, 40 + k * 10, k % 2 ? "#cdb48a" : "#d8c09a"); // steps down to the water
  water(b, 300, 60, 0, 120, -6);
  for (let k = 0; k < 7; k++) { const x = -130 + k * 43; b.box(26, 10 + R() * 14, 18, x, 0, -30, ["#e0b070", "#d89a5a", "#ecc890", "#efe4cf"][k % 4]); if (k % 3 === 0) M.shikhara(b, x, 14, -30, 5, 14, "#e0b070", "#c98a4a"); }
  for (let k = 0; k < 8; k++) M.chhatri(b, -120 + k * 34, 0, 20, 2, "#e8d8bc", "#e8d8bc", 4);
} });
const fortRuins = (_s: number): Model => ({ r: 260, fix: [1.6, 1, 1.6], build: (b) => { M.hillFort(b, { wall: "#a89070", palace: "#c0a880", hill: 6 }); } });
const palace = (_s: number): Model => ({ r: 150, build: (b) => { ground(b, 260, 220, "#87a05a"); M.smallPalace(b, { body: "#e6cfa6", dome: "#efe4cf" }); } });
const ruins = (_s: number): Model => ({ r: 120, build: (b) => { ground(b, 200, 180, "#b8a07a"); P.ruinsBrick(b); } });
const oldQuarter = (seed: number): Model => ({ r: 170, build: (b) => {
  const R = rng(seed);
  ground(b, 340, 300, "#c8b89c");
  const C = ["#e0b070", "#d8a070", "#ecc890", "#efe4cf", "#d89a7a", "#c9a888"];
  for (let i = -150; i < 150; i += 16) for (let j = -130; j < 130; j += 15) {
    if (Math.abs(i) < 10 || Math.abs(j - 8) < 8 || R() < 0.12) continue; // bazaar lanes
    const h = 6 + Math.floor(R() * 4) * 3.2; b.box(12 + R() * 3, h, 11 + R() * 3, i, 0, j, C[Math.floor(R() * C.length)]);
    if (R() < 0.15) M.chhatri(b, i, h, j, 2, "#e8d8bc", "#e8d8bc", 4);
  }
  b.box(30, 22, 12, 0, 0, -146, "#c99a6a"); b.arch(10, 14, 0, 0, -139.9, 0, "#5a4030"); // city gate
  b.dome(9, 60, 18, 40, "#efe9dc", 14);
} });
const factory = (seed: number, o: { sheds?: number; chimneys?: number; tanks?: number; col?: Col; roof?: Col; w?: number } = {}): Model => ({ r: (o.w ?? 420) * 0.6, build: (b) => {
  const R = rng(seed), W = o.w ?? 420;
  ground(b, W, W * 0.75, "#8f8a7a");
  const n = o.sheds ?? 5;
  for (let k = 0; k < n; k++) { const x = -W / 2 + 60 + (k % 3) * (W - 120) / 2, z = -W * 0.25 + Math.floor(k / 3) * W * 0.3, w = 80 + R() * 40, d = 50 + R() * 20; b.box(w, 12 + R() * 6, d, x, 0, z, o.col ?? "#c9c4b8"); sawtooth(b, w, d, x, 14, z, o.roof ?? "#8a9aa6", 5); }
  for (let k = 0; k < (o.chimneys ?? 2); k++) chimney(b, W * 0.3 + k * 18, -W * 0.3, 60 + R() * 30);
  for (let k = 0; k < (o.tanks ?? 2); k++) tank(b, -W * 0.35 + k * 30, W * 0.28, 11, 14);
  parking(b, R, 90, 40, W * 0.25, W * 0.3); b.box(W * 0.9, 1.2, 0.5, 0, 0, W * 0.37, "#9a968c");
} });
const steelPlant = (seed: number): Model => ({ r: 520, build: (b) => {
  const R = rng(seed);
  ground(b, 900, 700, "#7a746a");
  for (let k = 0; k < 3; k++) { const x = -250 + k * 90; b.cyl(9, 12, 70, x, 0, -150, "#6a5a4a", 12); b.cyl(4, 4, 30, x, 70, -150, "#8a7a6a", 8); b.box(30, 40, 30, x + 25, 0, -150, "#8a8478"); }
  for (let k = 0; k < 4; k++) tank(b, -60 + k * 40, -170, 12, 40, "#9a9a92");
  for (let k = 0; k < 4; k++) { const z = -40 + k * 80; b.box(260, 28, 50, 120, 0, z, "#a8a49a"); gable(b, 260, 50, 8, 120, 28, z, "#5a6a76"); }
  for (let k = 0; k < 4; k++) chimney(b, -330 + k * 25, 60, 110 + R() * 30, 5);
  for (let k = 0; k < 5; k++) b.cone(40, 22, -280 + k * 70, 0, 230, k % 2 ? "#8a3e28" : "#2a2826", 8); // ore + coal heaps
} });
const autoPlant = (seed: number): Model => ({ r: 380, build: (b) => {
  const R = rng(seed);
  ground(b, 680, 520, "#8f8a7a");
  for (let k = 0; k < 3; k++) { const z = -170 + k * 85; b.box(380, 16, 60, -60, 0, z, "#e6e4de"); b.box(382, 1, 62, -60, 16, z, "#9aa4ac"); }
  b.box(110, 22, 70, 230, 0, -150, "#d8dcdf"); // paint shop / offices
  parking(b, R, 300, 110, -60, 150); // finished cars
  b.torus(80, 4, 210, 0.2, 150, "#4a4c4e", 28); b.box(70, 0.4, 70, 210, 0, 150, "#7f9a52"); // test track
} });
const pharma = (seed: number): Model => ({ r: 230, build: (b) => {
  const R = rng(seed);
  ground(b, 420, 320, "#8fa06a");
  for (let k = 0; k < 6; k++) windowsBand(b, 70, 14 + (k % 2) * 6, 40, -140 + (k % 3) * 140, -70 + Math.floor(k / 3) * 120, "#f4f4f2", "#7fa6c2", 3);
  for (let k = 0; k < 4; k++) tank(b, 160 + (k % 2) * 26, 100 + Math.floor(k / 2) * 26, 9, 16);
  parking(b, R, 100, 40, 0, 140); trees(b, R, 24, 410, 310, 140);
} });
const filmCity = (seed: number): Model => ({ r: 330, build: (b) => {
  const R = rng(seed);
  ground(b, 600, 460, "#8f9a6a");
  for (let k = 0; k < 6; k++) { const x = -220 + (k % 3) * 120, z = -150 + Math.floor(k / 3) * 100; b.box(70, 22, 46, x, 0, z, "#e8e6e0"); gable(b, 70, 46, 6, x, 22, z, "#8a949c"); }
  // backlot street of facades, a lake set and a water tower
  const C = ["#e0b070", "#c9452f", "#efe4cf", "#7aa6d8", "#d89a7a"];
  for (let k = 0; k < 12; k++) b.box(12, 8 + R() * 8, 3, 80 + (k % 6) * 16, 0, 60 + Math.floor(k / 6) * 30, C[k % C.length]);
  water(b, 110, 60, -150, 130); tank(b, 230, -160, 8, 26, "#c9c4b8");
  trees(b, R, 50, 590, 450, 0);
} });
const plaza = (seed: number, lodge: boolean): Model => ({ r: 160, build: (b) => {
  const R = rng(seed);
  ground(b, 300, 240, lodge ? "#5f7a3c" : "#c9bfa8");
  if (lodge) { for (let k = 0; k < 10; k++) { const x = -110 + (k % 5) * 50, z = -50 + Math.floor(k / 5) * 70; b.box(14, 4, 10, x, 0, z, "#b88a5a"); gable(b, 16, 12, 4, x, 4, z, "#6a4a2e"); } b.box(1.5, 18, 1.5, 120, 0, -90, "#6a4a2e"); b.box(8, 4, 8, 120, 18, -90, "#8a6a4a"); trees(b, R, 90, 290, 230, 0); }
  else {
    for (let k = 0; k < 5; k++) b.box(30, 12 + R() * 10, 20, -120 + k * 60, 0, -80, ["#efe4cf", "#e0b070", "#d8cbb5", "#cfd8de"][k % 4]); // hotels
    for (let k = 0; k < 16; k++) { const x = -105 + (k % 8) * 30, z = 10 + Math.floor(k / 8) * 26; b.box(6, 3, 5, x, 0, z, "#c9452f"); gable(b, 7, 6, 1.5, x, 3, z, ["#e8a020", "#2f6fb0", "#e8e4dc"][k % 3]); } // bazaar stalls
    b.box(5, 22, 5, 0, 0, 80, "#c99a6a"); b.cone(4, 5, 0, 22, 80, "#8a5a3a", 4); // clock tower
    trees(b, R, 24, 290, 230, 30);
  }
} });
const research = (seed: number): Model => ({ r: 300, build: (b) => {
  const R = rng(seed);
  ground(b, 560, 440, "#8a9a6a");
  for (let k = 0; k < 6; k++) windowsBand(b, 60, 14, 30, -180 + (k % 3) * 130, -120 + Math.floor(k / 3) * 90, "#ece8e0", "#6d98b0", 3);
  for (let k = 0; k < 3; k++) { const x = 60 + k * 70, z = 120; b.cyl(1.2, 2, 10, x, 0, z, "#d8d8d8", 8); b.push(x, 14, z); b.dome(14, 0, -4, 0, "#f2f2f0", 16, undefined, 0.35); b.pop(); }
  b.cyl(1, 1.6, 45, -200, 0, 140, "#e8e8e8", 6); trees(b, R, 40, 550, 430, 0);
} });
const aeroWorks = (seed: number): Model => ({ r: 800, build: (b) => {
  const R = rng(seed);
  ground(b, 1600, 420, "#9aa078");
  b.box(1500, 0.5, 40, 0, 0.1, -120, "#3c3e40"); for (let x = -720; x < 740; x += 30) b.box(14, 0.6, 1, x, 0.1, -120, "#f0f0f0");
  b.box(400, 0.5, 120, 0, 0.1, 10, "#7a7c7e");
  for (let k = 0; k < 4; k++) { const x = -150 + k * 100; b.box(80, 20, 60, x, 0, 110, "#d8dcdf"); b.cyl(30, 30, 80, x, 0, 110, "#c4ccd2", 16, undefined, true); }
  for (let k = 0; k < 3; k++) { const x = -40 + k * 50; b.box(3, 3, 22, x, 0.6, 10, "#f4f4f4"); b.box(24, 1, 5, x, 2.5, 10, "#f4f4f4"); }
  parking(b, R, 120, 40, 300, 140);
} });
const marketYard = (seed: number, dairy = false): Model => ({ r: 220, build: (b) => {
  const R = rng(seed);
  ground(b, 400, 300, "#b8a888");
  for (let k = 0; k < 4; k++) { const z = -90 + k * 55; for (let c = -3; c <= 3; c++) b.cyl(0.4, 0.4, 7, c * 40, 0, z, "#8a8a8a", 5); b.box(260, 0.6, 30, 0, 7, z, dairy ? "#e8e6e0" : "#8a9aa6"); }
  for (let k = 0; k < 6; k++) tank(b, 150 + (k % 2) * 16, -100 + Math.floor(k / 2) * 18, 7, 18, "#c4ccd2"); // silos
  for (let k = 0; k < 10; k++) { const x = -150 + R() * 280, z = 120 + R() * 20; b.box(2.4, 3, 7, x, 0, z, ["#e8a020", "#2f6fb0", "#c9452f"][k % 3]); }
} });
const harbour = (_s: number): Model => ({ r: 200, water: true, build: (b) => {
  ground(b, 300, 140, "#a8a294");
  b.box(260, 3, 30, 0, -1, 70, "#9a968c"); water(b, 300, 120, 0, 140);
  for (let k = 0; k < 4; k++) { b.box(40, 8, 20, -110 + k * 70, 0, 0, "#d8d2c6"); gable(b, 40, 20, 4, -110 + k * 70, 8, 0, "#c9452f"); }
  b.push(0, 0, 150, 0, 0.8); P.pBoats(b); b.pop();
} });
const diamond = (seed: number): Model => ({ r: 160, build: (b) => {
  const R = rng(seed);
  ground(b, 300, 240, "#a8a49a");
  for (let k = 0; k < 8; k++) { const h = 15 + Math.floor(R() * 4) * 6, x = -110 + (k % 4) * 70, z = -60 + Math.floor(k / 4) * 110; windowsBand(b, 40, h, 26, x, z, ["#e8e2d4", "#cfd8de", "#d8cbb5"][k % 3], "#5f7f96", Math.floor(h / 3.5)); }
  parking(b, R, 120, 30, 0, 10);
} });

/** water / river test for placement */
const wet = (x: number, z: number) => surfaceH(x, z) < 0 || sampleLake(x, z) > 0.5;
const water = M.water;

function modelFor(type: string, name: string, seed: number, lat: number): Model | null {
  const n = name.toLowerCase();
  switch (type) {
    case "university": return university(seed);
    case "tech": return techPark(seed);
    case "finance": return finance(seed);
    case "government": return government(seed);
    case "holy":
      if (/sahib|gurdwara|gurudwara|takht/.test(n)) return gurdwara(seed);
      if (/dargah|masjid|mosque|sharif|jama/.test(n)) return mosque(seed);
      if (/church|cathedral|basilica/.test(n)) return church(seed);
      if (/monastery|tsuglag|gompa/.test(n)) return monastery(seed);
      if (/stupa|parinirvana|mahabodhi|bodh/.test(n)) return stupa(seed);
      if (/ghat|sangam|kund|pauri|sarovar/.test(n)) return ghats(seed);
      if (/ashram|rock/.test(n)) return plaza(seed, false);
      return hinduTemple(seed, lat < 16, /jain|dilwara|girnar/.test(n));
    case "heritage":
      if (/fort|qila|garh|kangla/.test(n)) return fortRuins(seed);
      if (/palace|mahal|vilas|imambara|maqbara/.test(n)) return palace(seed);
      if (/ruins|stupa|pataliputra|vikramashila/.test(n)) return ruins(seed);
      if (/church/.test(n)) return church(seed);
      if (/temple/.test(n)) return hinduTemple(seed, lat < 16);
      return oldQuarter(seed);
    case "tourism":
      if (/tiger|lion|safari|reserve|park|hills|valley/.test(n)) return plaza(seed, true);
      if (/fort|palace/.test(n)) return palace(seed);
      return plaza(seed, false);
    case "port": return { r: 240, water: true, build: P.pPort, fix: [1.2, 1, 1.2] };
    case "fishing": return harbour(seed);
    case "industry": return factory(seed);
    case "construction": return factory(seed, { sheds: 2, chimneys: 0, tanks: 2, col: "#d8c8a8", roof: "#b07a2a", w: 300 });
    case "transport": return factory(seed, { sheds: 5, chimneys: 0, tanks: 0, col: "#c8ccd4", roof: "#4f5f8a", w: 460 });
    case "trade": return oldQuarter(seed);
    case "services": return plaza(seed, false);
    case "textile": return factory(seed, { sheds: 6, chimneys: 1, col: "#e2d8c4", roof: "#a8b0b4", w: 380 });
    case "steel": return steelPlant(seed);
    case "petro": return { r: 190 * 2, build: P.pRefinery, fix: [2, 1, 2] };
    case "auto": return autoPlant(seed);
    case "pharma": return pharma(seed);
    case "film": return filmCity(seed);
    case "diamond": return diamond(seed);
    case "space": return /launch|range/.test(n) ? { r: 300, build: P.pSpaceport, fix: [1.3, 1, 1.3] } : research(seed);
    case "aviation": return /air hub/.test(n) ? { r: 165 * 7, build: P.pAirport, fix: [7, 1, 7] } : aeroWorks(seed);
    case "military": return /naval|ins |navy/.test(n + " ") ? { r: 200, water: true, build: (b) => P.pMilitary(b, "naval"), fix: [2, 1, 2] } : /air/.test(n) ? { r: 300, build: (b) => P.pMilitary(b, "air"), fix: [3, 1, 3] } : { r: 230, build: (b) => P.pMilitary(b, "base"), fix: [2.5, 1, 2.5] };
    case "mining": return { r: 540, build: DEFS[/coal|secl|singareni|gevra/.test(n) ? "coal_mine" : /iron|ore|bailadila|sandur/.test(n) ? "iron" : /bauxite/.test(n) ? "bauxite" : /granite/.test(n) ? "marble" : "metal_mine"].build, fix: [4, 1, 4] };
    case "energy":
      if (/solar/.test(n)) return { r: 680, build: P.pSolar, fix: [4, 1, 4] };
      if (/wind/.test(n)) return { r: 480, build: P.pWindBase, fix: [3, 1, 3] };
      if (/dam/.test(n)) return { r: 200, build: P.pHydro, fix: [1.5, 1, 1.5] };
      if (/oil|cavern/.test(n)) return { r: 160, build: (b) => { ground(b, 280, 220, "#8f8a7a"); for (let k = 0; k < 8; k++) tank(b, -100 + (k % 4) * 66, -50 + Math.floor(k / 4) * 100, 22, 18); } };
      return { r: 210, build: P.pCoal, fix: [1.3, 1, 1.3] };
    case "agri":
      if (/dairy/.test(n)) return marketYard(seed, true);
      if (/orchard|mango|apple|litchi|grove|plantation|coffee|cardamom|rubber|areca|banana|coconut|cashew|vineyard|grape|pepper|estate|bamboo/.test(n))
        return { r: 300, build: (b) => P.pPlantation(b, /apple/.test(n) ? "apple" : /coffee|cardamom|estate/.test(n) ? "coffee" : /rubber/.test(n) ? "rubber" : /pepper|cardamom|ginger/.test(n) ? "spice" : "mango"), fix: [2.5, 1, 2.5] };
      if (/paddy|rice|makhana/.test(n)) return { r: 300, build: (b) => P.pField(b, ["#6abf4a", "#5aae3e", "#7acc58"], 0, true), fix: [2.5, 1, 2.5] };
      if (/sugar|cane/.test(n)) return { r: 300, build: (b) => P.pField(b, ["#4f9a34", "#5aa83c"], 3), fix: [2.5, 1, 2.5] };
      if (/wheat|canal|farm/.test(n)) return { r: 300, build: (b) => P.pField(b, ["#d8b850", "#c9a640", "#e2c464"]), fix: [2.5, 1, 2.5] };
      return marketYard(seed);
    case "tea": return { r: 330, build: P.pTea, fix: [2, 1, 2] };
  }
  return factory(seed);
}

// ---------------------------------------------------------------------------------------------------------
const CENTRAL = new Set(["finance", "government", "holy", "heritage", "tourism", "diamond", "trade", "services"]);
const EDGE = new Set(["industry", "steel", "petro", "auto", "port", "aviation", "space", "military", "mining", "energy", "agri", "tea", "fishing", "textile", "construction", "transport"]);
/** map-object kinds that ARE a district of this type when one lies in / by the city (the true-position model wins);
 * NAMED kinds need the names to agree as well (an IIM is not "Indian Institute of Science") */
const ANCHOR: Record<string, string[]> = {
  aviation: ["airport"], port: ["port"], space: ["spaceport"], energy: ["coal", "nuclear", "hydro", "solar", "wind"],
  mining: ["coal_mine", "iron", "bauxite", "metal_mine", "marble", "diamonds"], petro: ["refinery", "oil", "gas"], tea: ["tea"],
};
const NAMED: Record<string, string[]> = {
  aviation: ["milAir"], port: ["milNaval"], military: ["mil", "milAir", "milNaval"], university: ["iit", "iim"], space: ["spaceport"],
};
const LOOSE = new Set(["the", "of", "and", "quarter", "precinct", "bazaar", "complex", "hub", "market", "markets", "gateway", "area", "zone"]);
const GENERIC = new Set(["temple", "temples", "fort", "palace", "ruins", "old", "city", "sri", "shri", "mandir", "lake", "gardens", "garden", "house", "home", "memorial", "hills", "falls", "national", "park", "air", "base", "port", "station", "international", "airport", "hq", "centre", "center", "institute", "indian", "india", "new"]);
const toks = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z ]/g, " ").split(/\s+/).filter((t) => t.length > 1 && !LOOSE.has(t));
/** names agree: a shared distinctive word (not generic, not the city's own name), or one name contained in the other */
function sameThing(a: string, b: string, city: string): boolean {
  const A = toks(a), B = toks(b), C = new Set(toks(city));
  if (A.some((t) => B.includes(t) && !GENERIC.has(t) && !C.has(t))) return true;
  return B.length > 0 && B.every((t) => A.includes(t));
}

export function buildDistricts(feet: CityFoot[], lm: LmSite[], objs: ObjPoint[], segs: Seg[], mats: LmMats, shadows: boolean): Districts3D {
  const group = new THREE.Group(); group.name = "districts";
  const sites: DSite[] = [];
  const taken: { x: number; z: number; r: number }[] = [];
  const riverSegs = segs.filter((s) => s.hw >= 0.05); // rivers only (rail / roads can pass campuses)
  const lmHit = (x: number, z: number, r: number) => lm.some((s) => x + r > s.x0 - 0.03 && x - r < s.x1 + 0.03 && z + r > s.z0 - 0.03 && z - r < s.z1 + 0.03);
  for (const f of feet) {
    const c = f.city; if (!c.districts?.length) continue;
    const R0 = f.r0 * 1.5 + 2;
    const near = riverSegs.filter((s) => Math.abs(s.ax - f.x) < R0 + 3 && Math.abs(s.az - f.z) < R0 + 3);
    const lms = lm.filter((s) => Math.hypot(s.cx - f.x, s.cz - f.z) < Math.max(R0, 20));
    const ob = objs.filter((o) => Math.hypot(o.x - f.x, o.z - f.z) < R0 + 60);
    c.districts.forEach((d, k) => {
      const seed = f.seed * 31 + k * 977;
      // 1) the real thing already on the map? (wonder of the same name nearby, or a matching object in / by the city)
      const w = lms.find((q) => sameThing(d.name, q.w.name, c.name));
      if (w) { sites.push({ city: c, name: d.name, type: d.type, x: w.cx, z: w.cz, r: w.r, rot: 0, anchor: "lm:" + w.w.id, model: null, group: null, h: 0, lod: 0, built: true, top: w.top }); return; }
      const free = (q: ObjPoint) => !sites.some((s) => s.anchor === "obj:" + q.name);
      const kinds = ANCHOR[d.type], named = NAMED[d.type];
      const reach = d.type === "port" || d.type === "space" || d.type === "mining" || d.type === "energy" || d.type === "aviation" ? f.r0 * 1.3 + 12 : f.r0 * 1.15;
      const byDist = (a: ObjPoint, b: ObjPoint) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z);
      const o = ob.filter((q) => free(q) && Math.hypot(q.x - f.x, q.z - f.z) < 60 && ([...(kinds ?? []), ...(named ?? [])].includes(q.kind)) && sameThing(d.name, q.name, c.name)).sort(byDist)[0]
        ?? (kinds ? ob.filter((q) => kinds.includes(q.kind) && Math.hypot(q.x - f.x, q.z - f.z) < reach && free(q)).sort(byDist)[0] : undefined);
      if (o) { sites.push({ city: c, name: d.name, type: d.type, x: o.x, z: o.z, r: o.r, rot: 0, anchor: "obj:" + o.name, model: null, group: null, h: 0, lod: 0, built: true, top: 0.04 }); return; }
      // 2) a procedural true-size model, placed by role inside the urban footprint
      const model = modelFor(d.type, d.name, seed, c.lat);
      if (!model) return;
      const r = (model.r * 1.05) / 1000;
      const [u0, u1] = CENTRAL.has(d.type) ? [0.06, 0.4] : EDGE.has(d.type) ? [0.6, 1.0] : [0.3, 0.75];
      let best: { x: number; z: number; rot: number; score: number } | null = null;
      const base = ((f.seed % 360) * Math.PI) / 180 + k * 2.39996;
      for (let t = 0; t < 72; t++) {
        const a = base + t * 2.39996, frac = ((t * 0.618034 + (seed % 97) / 97) % 1);
        const rr = rAt(f, a) * (u0 + (u1 - u0) * frac) + (EDGE.has(d.type) ? r * 0.5 : 0);
        const x = f.x + Math.cos(a) * rr, z = f.z + Math.sin(a) * rr;
        let score = 0;
        if (wet(x, z)) continue;
        // footprint ring on land (or, for harbours and ports, touching water on one side)
        let wetN = 0, wa = 0, wx = 0, wz = 0;
        for (let q = 0; q < 12; q++) { const aa = (q / 12) * Math.PI * 2, px = x + Math.cos(aa) * r, pz = z + Math.sin(aa) * r; if (wet(px, pz)) { wetN++; wx += Math.cos(aa); wz += Math.sin(aa); } }
        if (model.water) {
          if (!wetN) { for (let q = 0; q < 12; q++) { const aa = (q / 12) * Math.PI * 2; if (wet(x + Math.cos(aa) * (r + 0.6), z + Math.sin(aa) * (r + 0.6))) { wetN++; wx += Math.cos(aa); wz += Math.sin(aa); } } score -= 2; }
          if (!wetN) score -= 20; else if (wetN > 6) score -= 10;
          wa = Math.atan2(wx, wz); // local +z (water side of the model) toward the water
        } else if (wetN) score -= 6 * wetN;
        if (lmHit(x, z, r)) score -= 40;
        for (const q of taken) if (Math.hypot(q.x - x, q.z - z) < q.r + r + 0.05) score -= 30;
        for (const q of ob) if (Math.hypot(q.x - x, q.z - z) < q.r + r) score -= 15;
        for (const s of near) { const dd = segDist(s, x, z); if (dd < s.hw + r) score -= model.water ? 0 : 12; }
        if (!best || score > best.score) best = { x, z, rot: model.water ? wa : f.rot, score };
        if (score >= 0) break;
      }
      if (!best) best = { x: f.x + f.r0 * 0.5, z: f.z, rot: f.rot, score: -99 };
      taken.push({ x: best.x, z: best.z, r });
      // ground: highest land under the footprint (models carry 12-24 m pad skirts)
      let h = 0; for (let q = 0; q < 9; q++) { const aa = (q / 8) * Math.PI * 2, rr = q === 8 ? 0 : r * 0.8; h = Math.max(h, surfaceH(best.x + Math.cos(aa) * rr, best.z + Math.sin(aa) * rr)); }
      const g = new THREE.Group(); g.name = "district-" + d.name; g.position.set(best.x, LAND_BASE, best.z); g.rotation.y = best.rot; g.visible = false; group.add(g);
      sites.push({ city: c, name: d.name, type: d.type, x: best.x, z: best.z, r, rot: best.rot, anchor: null, model, group: g, h, lod: THREE.MathUtils.clamp(3 + r * 35, 4, 16), built: false, top: 0.06 });
    });
  }
  const queue: DSite[] = [];
  const build = (s: DSite) => {
    const b = new MB(); s.model!.build(b);
    meshesFrom(b.build(0.001, s.model!.fix), mats, 0, shadows).forEach((m) => s.group!.add(m));
    s.built = true;
  };
  const cp = new THREE.Vector3();
  const own = sites.filter((s) => s.group);
  return {
    group, sites,
    update(cam, enabled, ex, lodK = 1) {
      cam.getWorldPosition(cp);
      for (const s of own) {
        const y = LAND_BASE + s.h * ex + 0.0003;
        const want = enabled && Math.hypot(cp.x - s.x, cp.y - y, cp.z - s.z) < s.lod * lodK;
        if (want && !s.built && !queue.includes(s)) queue.push(s);
        s.group!.visible = want && s.built; if (s.group!.visible) s.group!.position.y = y;
      }
      if (queue.length) {
        queue.sort((p, q) => Math.hypot(cp.x - p.x, cp.z - p.z) - Math.hypot(cp.x - q.x, cp.z - q.z));
        const t0 = performance.now();
        while (queue.length && performance.now() - t0 < 6) build(queue.shift()!);
      }
    },
    buildAll: () => { for (const s of own) if (!s.built) build(s); queue.length = 0; },
  };
}
function segDist(s: Seg, x: number, z: number) {
  const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz || 1;
  const u = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / L2));
  return Math.hypot(s.ax + dx * u - x, s.az + dz * u - z);
}
