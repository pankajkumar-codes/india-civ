// Bridges, natural-wonder markers, and prototypes for the many small map objects (infrastructure, resources,
// military, parks, peaks, passes, historic sites). Metres; north = -z; y = 0 at pad top.
import * as THREE from "three";
import { MB, rng } from "./mb";
import { C, pad, water, tree, cypress, chhatri, shikhara, pidha, vimana, minaret } from "./models";

const PI = Math.PI;
type Col = THREE.ColorRepresentation;

// HOWRAH BRIDGE, Kolkata (1943): steel balanced-cantilever truss over the Hooghly (runs west-east), towers 82 m
export function howrahBridge(b: MB) {
  const L = 330, half = L / 2, T = 82, S = "#8b969c", S2 = "#6f7a80";
  pad(b, L + 80, 140, "#8d8a78");
  water(b, 200, 150, 0, 0, 0.3, "#6d8a7c"); // the Hooghly flows north-south
  b.box(L + 80, 1.2, 14, 0, 7, 0, "#707070"); // deck
  for (const sx of [-1, 1]) { b.box(40, 8, 20, sx * (half + 20), 0, 0, "#8e8778"); b.box(16, 10, 20, sx * 70, 0, 0, "#8e8778"); }
  const chord = (x: number) => { const ax = Math.abs(x); return ax < 70 ? T - (T - 30) * Math.pow(Math.min(1, (70 - ax) / 70), 0.8) * 0.0 + 0 : T - ((ax - 70) / (half - 70)) * (T - 16); };
  for (const sz of [-1, 1]) {
    const z = sz * 7.5;
    const xs: number[] = []; for (let x = -half; x <= half + 0.1; x += 16.5) xs.push(x);
    for (let k = 0; k < xs.length - 1; k++) {
      const x1 = xs[k], x2 = xs[k + 1];
      const top1 = Math.abs(x1) < 70 ? 30 + (Math.abs(x1) / 70) * (T - 30) : chord(x1), top2 = Math.abs(x2) < 70 ? 30 + (Math.abs(x2) / 70) * (T - 30) : chord(x2);
      b.beam(x1, 8, z, x2, 8, z, 1.4, S2, "metal");
      b.beam(x1, top1, z, x2, top2, z, 1.6, S, "metal");
      b.beam(x1, 8, z, x1, top1, z, 1.0, S, "metal");
      b.beam(x1, 8, z, x2, top2, z, 0.8, S, "metal");
      b.beam(x1, top1, z, x2, 8, z, 0.8, S, "metal");
    }
    for (const sx of [-1, 1]) { b.box(4, T + 2, 4, sx * 70, 0, z, S, "metal"); }
  }
  for (const sx of [-1, 1]) for (let y = 20; y < T; y += 16) b.beam(sx * 70, y, -7.5, sx * 70, y, 7.5, 1.2, S, "metal");
  for (let x = -half; x <= half; x += 33) b.beam(x, 40, -7.5, x, 40, 7.5, 0.8, S2, "metal");
}
// BANDRA-WORLI SEA LINK, Mumbai (2009): cable-stayed, inverted-Y concrete pylons (128 m), fan cables; runs NNE over the sea
export function seaLink(b: MB) {
  const L = 460;
  b.push(0, 0, 0, 0.25);
  water(b, 120, L + 40, 0, 0, 0.1, "#2f7898");
  b.box(22, 1.6, L, 0, 18, 0, "#c9c4ba");
  for (let z = -L / 2 + 20; z < L / 2; z += 40) b.box(6, 18, 6, 0, -1, z, "#a8a39a");
  for (const pz of [-70, 70]) {
    const H = 128;
    b.beam(-10, 0, pz, -1.2, H * 0.62, pz, 4, "#d6d1c6"); b.beam(10, 0, pz, 1.2, H * 0.62, pz, 4, "#d6d1c6");
    b.box(3.2, H * 0.38, 4, 0, H * 0.62, pz, "#d6d1c6");
    for (let k = 1; k <= 10; k++) for (const s of [-1, 1]) { b.beam(0, H * 0.7 + k * 3, pz, -9.5, 19.6, pz + s * k * 9, 0.35, "#e8e4dc", "metal"); b.beam(0, H * 0.7 + k * 3, pz, 9.5, 19.6, pz + s * k * 9, 0.35, "#e8e4dc", "metal"); }
  }
  for (let z = -L / 2; z < L / 2; z += 12) for (const sx of [-1, 1]) b.sphere(0.6, sx * 10.5, 21.5, z, "#ffe0a0", 4, "lamp");
  b.pop();
}

// ---- natural wonder markers ----
export function waterfall(b: MB, o: { h?: number; rail?: boolean } = {}) {
  const h = o.h ?? 120;
  pad(b, 160, 140, "#5f7a3c");
  b.box(150, h, 60, 0, 0, -45, "#5b5245");
  b.box(150, 6, 62, 0, h, -45, "#3f7a34");
  water(b, 70, 40, 0, 25, 0.5, "#4a9ab4");
  for (let k = 0; k < 5; k++) b.box(5 + (k % 2) * 3, h - 4, 3, -18 + k * 9, 2, -14 + (k % 2), "#eef6f8");
  for (let k = 0; k < 10; k++) b.ico(5 + (k % 3) * 2, -24 + k * 5.5, 4, -6 + (k % 2) * 4, "#f4f8fa", 1, 0.6, 1);
  water(b, 60, 50, 0, -55, h + 6.3, "#4a9ab4");
  const R = rng(5); for (let k = 0; k < 24; k++) tree(b, (R() - 0.5) * 150, -40 + (R() - 0.5) * 50, 7 + R() * 5, k % 2 ? C.tree : "#2f6a2c", h + 6);
  if (o.rail) { b.box(150, 3, 6, 0, h * 0.55, -12, "#8a5a40"); for (let k = -3; k <= 3; k++) b.box(3, h * 0.55, 3, k * 20, 0, -12, "#8a7a6a"); }
}
export function snowPeak(b: MB, h = 240) {
  pad(b, 200, 200, "#8a8070");
  b.cone(90, h, 0, 0, 0, "#8a7e70", 7);
  b.cone(55, h * 0.48, 0, h * 0.52, 0, C.snow, 7);
  b.cone(45, h * 0.6, 50, 0, 30, "#7e7466", 6); b.cone(26, h * 0.27, 50, h * 0.33, 30, C.snow, 6);
  b.cyl(0.8, 0.8, 40, 0, h - 2, 0, "#5a4a3a", 5); b.box(0.4, 10, 18, 0, h + 26, 9, "#e8742a");
}
export function lakeMarker(b: MB, o: { houseboats?: boolean; phumdi?: boolean; col?: Col } = {}) {
  pad(b, 220, 180, "#7a8a5a");
  b.cyl(95, 100, 0.6, 0, 0, 0, o.col ?? "#3f8fb0", 18, "water");
  const R = rng(9);
  if (o.houseboats) for (let k = 0; k < 7; k++) { const x = -60 + k * 18, z = 55 - (k % 2) * 8; b.box(16, 4, 5, x, 0.6, z, "#8a5a32"); b.box(14, 3, 4.4, x, 4.6, z, "#c9a070"); b.box(15, 0.8, 5.2, x, 7.6, z, "#6a3e22"); }
  for (let k = 0; k < 6; k++) { const a = R() * PI * 2, d = R() * 60; b.box(7, 1, 2, Math.cos(a) * d, 0.6, Math.sin(a) * d, "#6a3e22", undefined, a); }
  if (o.phumdi) for (let k = 0; k < 12; k++) { const a = R() * PI * 2, d = 20 + R() * 60; b.torus(6 + R() * 6, 2, Math.cos(a) * d, 0.8, Math.sin(a) * d, "#7a9a3a", 10); }
  for (let k = 0; k < 18; k++) { const a = (k / 18) * PI * 2; tree(b, Math.cos(a) * 104, Math.sin(a) * 88, 8, k % 3 ? C.tree : "#5f8a3a"); }
}
export function forestMarker(b: MB, o: { mangrove?: boolean; dense?: number; tower?: boolean; flowers?: boolean; wet?: boolean } = {}) {
  pad(b, 220, 200, o.mangrove ? "#5c6e4a" : "#5f7a3c");
  if (o.wet || o.mangrove) for (let k = 0; k < 4; k++) water(b, 200, 10, 0, -70 + k * 45, 0.4, "#4f8a8a");
  const R = rng(13), n = o.dense ?? 70;
  const cols = o.mangrove ? ["#3c6e55", "#2f5e48", "#47785a"] : ["#2f6a2c", "#3f7a34", "#4b8a3a", "#26592a"];
  for (let k = 0; k < n; k++) { const x = (R() - 0.5) * 200, z = (R() - 0.5) * 180; tree(b, x, z, 6 + R() * 6, cols[k % cols.length], 0.3); }
  if (o.flowers) for (let k = 0; k < 160; k++) b.ico(1.8, (R() - 0.5) * 190, 1.2, (R() - 0.5) * 170, ["#e85a9a", "#f2c230", "#9a5ae0", "#f4f0f0", "#e84a3a"][k % 5]);
  if (o.tower) { b.box(6, 22, 6, 30, 0, 30, "#7a5a3a"); b.box(10, 1, 10, 30, 22, 30, "#6a4a2a"); b.cone(8, 5, 30, 23, 30, "#8a6a40", 4); }
}
export function saltFlat(b: MB) {
  pad(b, 240, 220, "#e8e4da");
  const R = rng(17);
  for (let k = 0; k < 40; k++) { const x = (R() - 0.5) * 220, z = (R() - 0.5) * 200; b.cyl(12, 12, 0.3, x, 0, z, k % 2 ? "#f6f4ee" : "#ece8de", 6); }
  for (let k = 0; k < 10; k++) b.cone(4, 6, 60 + (k % 5) * 9, 0, 60 + Math.floor(k / 5) * 9, "#f8f4ea", 6);
}
export function rootBridge(b: MB) {
  pad(b, 160, 140, "#4f6a34");
  water(b, 20, 140, 0, 0, 0.4, "#4f8a8a");
  for (const sx of [-1, 1]) { b.cyl(4, 5.5, 28, sx * 26, 0, 0, "#5a4430", 8); b.ico(22, sx * 26, 40, 0, "#2f6a2c", 1, 0.8, 1); }
  for (let k = 0; k < 10; k++) { const t0 = k / 10, t1 = (k + 1) / 10; const x0 = -22 + 44 * t0, x1 = -22 + 44 * t1; b.beam(x0, 8 - Math.sin(t0 * PI) * 4, 0, x1, 8 - Math.sin(t1 * PI) * 4, 0, 3, "#6a5038"); }
  const R = rng(21); for (let k = 0; k < 30; k++) tree(b, (R() - 0.5) * 150, (R() - 0.5) * 130, 6 + R() * 5, "#2f6a2c");
}

// ---------------------------------------------------------------------------------------------------------
// OBJECT PROTOTYPES (rendered at the small-object scale; +z faces water/sea where relevant)
export function pPort(b: MB) {
  b.box(220, 3, 70, 0, -1, -10, "#9a968c"); // quay apron
  water(b, 260, 80, 0, 64, 0.1, "#2f7898");
  b.box(220, 2, 3, 0, 0, 25, "#6f6c66");
  const CC = ["#c9452f", "#2f6fb0", "#e0a020", "#3a8a4a", "#8a8a8a", "#e8e4dc", "#7a3a8a"];
  const R = rng(31);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) { const h = 1 + Math.floor(R() * 3); for (let s = 0; s < h; s++) b.box(18, 2.5, 5.5, -85 + k * 21, 2 + s * 2.5, -32 + r * 7, CC[Math.floor(R() * CC.length)]); }
  for (let k = 0; k < 4; k++) { // ship-to-shore gantry cranes on the water edge
    const x = -75 + k * 50, col = k % 2 ? "#c9452f" : "#2f6fb0";
    for (const sx of [-1, 1]) { b.box(2, 34, 2, x + sx * 7, 2, 14, col); b.box(2, 34, 2, x + sx * 7, 2, 26, col); }
    b.box(18, 3, 70, x, 34, 34, col); b.box(6, 5, 8, x, 30, 24, "#e8e4dc");
  }
  b.box(120, 9, 22, -40, 0.1, 60, "#30353a"); b.box(118, 4, 21, -40, 9, 60, "#a83a2a"); b.box(16, 12, 18, -92, 13, 60, "#e8e4dc"); // berthed container ship
  for (let k = 0; k < 4; k++) b.box(17, 3, 18, -60 + k * 18, 13, 60, CC[k]);
}
export function pAirport(b: MB) {
  b.box(330, 0.3, 120, 0, 0, 0, "#9aa078");
  b.box(300, 0.5, 14, 0, 0.1, -25, "#3c3e40");
  for (let x = -135; x < 140; x += 18) b.box(9, 0.6, 1, x, 0.1, -25, "#f0f0f0");
  b.box(300, 0.5, 6, 0, 0.1, 0, "#5a5c5e");
  b.box(150, 0.5, 40, 20, 0.1, 30, "#7a7c7e");
  b.box(110, 9, 18, 20, 0, 55, "#cfd6dc"); b.box(112, 1.2, 20, 20, 9, 55, "#7a8a96");
  b.box(110, 6, 0.4, 20, 2, 45.8, "#3c5a72");
  b.cyl(2, 2.6, 26, -60, 0, 50, "#d8d8d8", 8); b.cyl(4.5, 3.5, 5, -60, 26, 50, "#3c5a72", 8);
  for (let k = 0; k < 4; k++) { const x = -20 + k * 26; b.box(3, 3, 26, x, 0.6, 30, "#f4f4f4"); b.box(26, 1, 5, x, 2.5, 30, "#f4f4f4"); b.box(9, 1, 2.5, x, 3, 41, "#f4f4f4"); b.box(1, 5, 3, x, 3, 42, "#2f6fb0"); }
}
function coolingTower(b: MB, x: number, z: number, h: number, steam: boolean) {
  const r = h * 0.38;
  b.lathe([[r, 0], [r * 0.86, h * 0.3], [r * 0.7, h * 0.6], [r * 0.6, h * 0.82], [r * 0.62, h * 0.93], [r * 0.66, h]], x, 0, z, "#d4d1c9", 20);
  b.cyl(r * 0.6, r * 0.6, 1, x, h - 6, z, "#6a6a66", 16); // dark interior
  if (steam) { b.sphere(r * 0.55, x, h + r * 0.35, z, "#f6f8fa", 10, undefined, 0.6); b.sphere(r * 0.42, x + r * 0.35, h + r * 0.75, z - r * 0.1, "#f6f8fa", 10, undefined, 0.6); }
}
function chimney(b: MB, x: number, z: number, h: number) {
  b.cyl(3.2, 5.5, h, x, 0, z, "#d8d4cc", 10);
  for (const f of [0.82, 0.92]) b.cyl(3.6, 3.6, h * 0.05, x, h * f, z, "#c9452f", 10);
}
export function pCoal(b: MB) {
  b.box(330, 0.3, 230, 0, 0, 0, "#8f8a78");
  for (let k = 0; k < 4; k++) coolingTower(b, -110 + k * 52, -60, 150, k % 2 === 0);
  chimney(b, 40, 10, 275); chimney(b, 70, 10, 275);
  b.box(110, 60, 40, 0, 0, 40, "#9aa4ac"); b.box(60, 80, 26, -70, 0, 40, "#b4b8b4"); b.box(30, 40, 20, 80, 0, 60, "#8a949c");
  for (let k = 0; k < 4; k++) b.cone(26, 14, -110 + k * 34, 0, 95, "#2a2826", 7); // coal yard
  b.box(160, 3, 6, 40, 30, 80, "#6a6a6a");
}
export function pNuclear(b: MB) {
  b.box(300, 0.3, 200, 0, 0, 0, "#8f8f7a");
  for (const x of [-40, 30]) { b.cyl(24, 24, 40, x, 0, 0, "#e8e6e0", 20); b.dome(24, x, 40, 0, "#f2f0ea", 20); b.box(40, 30, 30, x, 0, 34, "#b8bcc0"); }
  coolingTower(b, 110, -40, 140, true);
  b.box(60, 20, 40, -110, 0, 30, "#a8acb0"); b.cyl(3, 4, 100, -110, 0, -30, "#d8d4cc", 8);
  water(b, 300, 40, 0, 90, 0.2, "#2f7898");
}
export function pHydro(b: MB) { // wall along x; reservoir on -z (upstream), river channel downstream +z
  water(b, 280, 140, 0, -80, 6, "#3e7fa0");
  b.box(260, 0.3, 120, 0, 0, 60, "#7a8a5a");
  water(b, 40, 120, 0, 60, 0.4, "#4f8ea8");
  b.box(240, 70, 18, 0, 0, -6, "#c4c0b6"); b.box(250, 4, 12, 0, 70, -8, "#a8a49a");
  for (let k = -2; k <= 2; k++) b.box(12, 58, 4, k * 22, 6, 5, "#e8f2f4");
  b.box(70, 18, 30, 60, 0, 30, "#a8a49a"); for (let k = 0; k < 4; k++) b.box(8, 3, 32, 36 + k * 16, 18, 30, "#7a5a40");
  for (let k = 0; k < 4; k++) b.box(3, 30, 3, 110 + k * 8, 0, -30, "#8a8a8a");
}
export function pSolar(b: MB) {
  b.box(340, 0.3, 340, 0, 0, 0, "#c9b48a");
  for (let r = 0; r < 26; r++) for (let c = 0; c < 2; c++) {
    const g = new THREE.BoxGeometry(150, 0.8, 7); g.rotateX(-0.45); g.translate(-78 + c * 156, 3, -156 + r * 12.5); b.add(g, "#1f3a6a");
  }
  for (let k = 0; k < 4; k++) b.box(8, 4, 6, -150 + k * 100, 0, 165, "#e8e4dc");
}
export function pWindBase(b: MB) { // towers + nacelles; rotors are instanced separately
  b.box(320, 0.3, 320, 0, 0, 0, "#a49a70");
  for (const [x, z] of WIND_POS) { b.cyl(1.8, 3, 100, x, 0, z, "#f4f4f2", 10); b.box(5, 4, 12, x, 100, z + 1, "#ecece8"); }
}
export const WIND_POS: [number, number][] = [[-120, -110], [0, -130], [120, -100], [-130, 10], [-10, 0], [110, 20], [-110, 120], [10, 130], [125, 125]];
export function rotorGeometry(): THREE.BufferGeometry { // metres, hub at origin, spinning about z
  const b = new MB();
  b.sphere(2.4, 0, 0, 0, "#f4f4f2", 8);
  for (let k = 0; k < 3; k++) { b.push(0, 0, 0); b.m.multiply(new THREE.Matrix4().makeRotationZ((k * 2 * PI) / 3)); const g = new THREE.BoxGeometry(2.6, 46, 0.7); g.translate(0, 24, 0); b.add(g, "#f6f6f4"); b.pop(); }
  return b.build().stone!;
}
export function pRefinery(b: MB) {
  b.box(320, 0.3, 240, 0, 0, 0, "#8f8a7a");
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { b.cyl(14, 14, 18, -120 + k * 36, 0, -80 + r * 34, "#eceae4", 16); b.cyl(14.3, 14.3, 1, -120 + k * 36, 18, -80 + r * 34, "#c4c0b8", 16); }
  for (let k = 0; k < 5; k++) b.cyl(3 + (k % 2), 3.5 + (k % 2), 60 + k * 8, 40 + k * 16, 0, -40, "#b8bcc0", 8);
  b.box(100, 14, 40, 70, 0, 30, "#8a929a");
  for (let y = 6; y < 30; y += 8) b.box(140, 1.6, 1.6, 40, y, 0, "#c9a040");
  b.cyl(1.8, 2.4, 110, 130, 0, 90, "#c9452f", 8); b.cone(4, 12, 130, 110, 90, "#ffa030", 6, "lamp"); b.ico(3, 130, 124, 90, "#ffd060", 1, 1.5, 1, "lamp");
}
export function pSpaceport(b: MB) {
  b.box(320, 0.3, 260, 0, 0, 0, "#c9b48a");
  water(b, 200, 280, 200, 0, 0.1, "#2f7898");
  b.box(30, 3, 30, 40, 0, -40, "#a8a49a");
  b.box(14, 76, 14, 26, 3, -40, "#c9452f"); for (let y = 10; y < 76; y += 10) b.box(16, 1.2, 16, 26, y, -40, "#d86a3a");
  b.cyl(2.8, 2.8, 44, 40, 3, -40, "#fbfbfb", 14); b.cone(2.8, 8, 40, 47, -40, "#fbfbfb", 14); b.cyl(2.9, 2.9, 3, 40, 30, -40, "#e07a2a", 14);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * PI * 2; b.cyl(1.2, 1.2, 14, 40 + Math.cos(a) * 4, 3, -40 + Math.sin(a) * 4, "#f4f4f4", 8); b.cone(1.2, 3, 40 + Math.cos(a) * 4, 17, -40 + Math.sin(a) * 4, "#f4f4f4", 8); }

  b.box(30, 3, 30, 40, 0, 50, "#a8a49a"); b.box(16, 60, 16, 26, 3, 50, "#c9452f"); for (let y = 10; y < 60; y += 10) b.box(18, 1.2, 18, 26, y, 50, "#d86a3a"); b.cyl(2.4, 2.4, 36, 42, 3, 50, "#fbfbfb", 12); b.cone(2.4, 6, 42, 39, 50, "#fbfbfb", 12); for (const sz of [-1, 1]) b.cyl(1.1, 1.1, 14, 42, 3, 50 + sz * 3.5, "#f4f4f4", 8);
  b.box(40, 80, 40, -60, 0, 0, "#eceae4"); b.box(10, 70, 0.4, -60, 0, 20.2, "#c9452f");
  b.box(60, 14, 40, -60, 0, 80, "#d8d4cc");
}
export function pCampus(b: MB, brick = true) {
  b.box(200, 0.3, 160, 0, 0, 0, "#7a9a4a");
  const B = brick ? "#a85a3c" : "#e8e2d4", B2 = brick ? "#c8a888" : "#c4bca8";
  b.box(70, 16, 18, 0, 0, -40, B); b.box(16, 26, 18, 0, 0, -40, B); b.box(72, 1, 20, 0, 16, -40, B2);
  for (const sx of [-1, 1]) { b.box(18, 12, 60, sx * 60, 0, 10, B); b.box(40, 10, 16, sx * 30, 0, 60, B2); }
  b.box(60, 0.4, 50, 0, 0, 10, "#8aac54");
  const R = rng(41); for (let k = 0; k < 20; k++) tree(b, (R() - 0.5) * 190, (R() - 0.5) * 150, 5 + R() * 3);
}
export function pMilitary(b: MB, kind: "base" | "air" | "naval") {
  b.box(180, 0.3, 140, 0, 0, 0, "#8a8a6a");
  for (let k = 0; k < 4; k++) b.box(30, 7, 14, -60 + k * 38, 0, -30, "#c9bfa4");
  b.box(40, 0.4, 30, 0, 0, 20, "#b9ae94");
  b.cyl(0.6, 0.7, 26, 0, 0, 20, "#d8d8d8", 6);
  b.box(0.3, 4, 3.6, 0, 22, 22, "#f08a24"); b.box(0.3, 4, 3.6, 0, 18, 22, "#f6f4ee"); b.box(0.3, 4, 3.6, 0, 14, 22, "#2f8a3a");
  if (kind === "air") { b.box(170, 0.5, 12, 0, 0.1, 55, "#4a4c4e"); for (let k = 0; k < 3; k++) { const g = new THREE.CylinderGeometry(9, 9, 22, 10, 1, false, 0, PI); g.rotateZ(PI / 2); g.rotateY(PI / 2); g.translate(50 + k * 22, 0, 25); b.add(g, "#9aa0a4"); } }
  if (kind === "naval") { water(b, 200, 50, 0, 70, 0.1, "#2f7898"); b.box(90, 6, 12, 0, 0, 60, "#7a8288"); b.box(26, 10, 8, -6, 6, 60, "#8a9298"); b.box(180, 2, 6, 0, 0, 44, "#9a968c"); }
}
export function pTea(b: MB) { // contour-terraced tea garden on a rounded hill, shade trees, factory
  const R = rng(51);
  b.box(240, 0.3, 240, 0, 0, 0, "#6a8a3a");
  for (let k = 0; k < 8; k++) {
    const r = 110 - k * 13, y = k * 7;
    b.cyl(r, r + 2, 7, 0, y, 0, "#5a4a32", 18); // riser (earth)
    b.cyl(r - 1, r - 1, 1.2, 0, y + 6.4, 0, k % 2 ? "#4f9a34" : "#5fae3e", 18); // clipped tea bushes
    for (let t = 0; t < 14; t++) { const a = (t / 14) * Math.PI * 2 + k; b.sphere(3.4, Math.cos(a) * (r - 4), y + 7.4, Math.sin(a) * (r - 4), "#3f8a2c", 6, undefined, 0.6); }
  }
  for (let k = 0; k < 9; k++) { const a = R() * Math.PI * 2, d = 20 + R() * 80, k2 = Math.floor((110 - d) / 13); tree(b, Math.cos(a) * d, Math.sin(a) * d, 9, "#2f6a2c", Math.max(0, k2) * 7 + 7); }
  b.box(24, 10, 14, 120, 0, 90, "#e8e2d4"); b.box(26, 2, 16, 120, 10, 90, "#c9452f"); b.cyl(1.5, 2, 20, 132, 0, 98, "#8a6a50", 6);
}
export function pPlantation(b: MB, kind: "coffee" | "spice" | "rubber" | "orchard" | "apple" | "mango" | "silk") {
  b.box(200, 0.3, 200, 0, 0, 0, kind === "apple" ? "#7a8a4a" : "#5a6a34");
  const R = rng(kind.length * 7);
  for (let r = -4; r <= 4; r++) for (let c = -4; c <= 4; c++) {
    const x = c * 21 + (R() - 0.5) * 4, z = r * 21 + (R() - 0.5) * 4;
    if (kind === "rubber") { b.cyl(0.8, 1, 9, x, 0, z, "#8a7a68", 5); b.ico(7, x, 14, z, "#2f6a2c", 1, 0.9, 1); }
    else if (kind === "silk") { b.ico(4, x, 3, z, "#5f9a3c", 1, 0.7, 1); }
    else if (kind === "coffee" || kind === "spice") { b.ico(4.2, x, 3.2, z, kind === "spice" ? "#3a7a3a" : "#2c5e2a", 1, 0.8, 1); if ((r + c) % 3 === 0) tree(b, x + 10, z + 10, 11, "#3f7a34"); }
    else { b.cyl(0.8, 1, 4, x, 0, z, "#6a5038", 5); b.ico(6.5, x, 8, z, kind === "mango" ? "#2f6a2c" : "#4f8a3a", 1, 0.85, 1); if (kind === "apple") for (let k = 0; k < 4; k++) b.sphere(1.3, x + (k - 1.5) * 3, 9 + (k % 2) * 3, z + 5, "#c8302a", 5); }
  }
  if (kind === "silk") { b.box(26, 8, 12, 80, 0, 80, "#d8cdb5"); b.box(28, 1, 14, 80, 8, 80, "#8a5a3a"); }
}
export function pField(b: MB, cols: Col[], tall = 0, wet = false, dots?: Col) {
  const R = rng(cols.length * 13 + tall);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const x = -78 + c * 52, z = -78 + r * 52, col = cols[(r * 3 + c) % cols.length];
    if (wet) water(b, 50, 50, x, z, 0.2, "#5a9aa0");
    b.box(48, 0.6 + tall, 48, x, wet ? 0.2 : 0, z, col);
    if (dots) for (let k = 0; k < 12; k++) b.box(2, 1, 2, x + (R() - 0.5) * 44, 0.6 + tall, z + (R() - 0.5) * 44, dots);
  }
  b.box(6, 5, 6, 90, 0, 90, "#c9a878"); b.cone(5.5, 3, 90, 5, 90, "#8a5a3a", 4);
}
export function pPit(b: MB, rim: Col, steps: Col[], ore?: Col) { // open-pit terraces descending inward (built up as a ring)
  b.lathe([[120, 0], [108, 26], [100, 28]], 0, 0, 0, rim, 18);
  for (let k = 0; k < 5; k++) { const r = 100 - k * 17, y = 28 - (k + 1) * 5.4; b.cyl(r, r, 0.6, 0, y, 0, steps[k % steps.length], 18); b.cyl(r, r - 3, 5.4, 0, y, 0, steps[(k + 1) % steps.length], 18, undefined, true); }
  water(b, 26, 26, 0, 0, 2.4, "#4f7a6a");
  for (let k = 0; k < 3; k++) { b.box(8, 5, 12, -60 + k * 22, 28 - k * 5.4 - 1, 50 - k * 12, "#e0b020"); }
  if (ore) for (let k = 0; k < 3; k++) b.cone(14, 12, 130 + k * 5, 0, -60 + k * 30, ore, 7);
}
export function pOil(b: MB, offshore: boolean, gas = false) {
  if (offshore) {
    water(b, 220, 220, 0, 0, 0.1, "#2f7898");
    for (const [x, z] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) b.cyl(2, 2.4, 30, x, -4, z, "#e0a020", 8);
    b.box(40, 6, 40, 0, 26, 0, "#9aa0a4"); b.box(34, 8, 20, -2, 32, -6, "#e8e4dc"); b.box(8, 34, 8, 10, 32, 8, "#c9452f");
    b.cyl(8, 8, 1, -12, 32, 12, "#e0b020", 10); b.beam(14, 30, -14, 40, 55, -30, 1.5, "#8a8a8a"); b.ico(4, 41, 58, -31, "#ffa030", 1, 1.4, 1, "lamp");
    return;
  }
  b.box(200, 0.3, 200, 0, 0, 0, "#b9a984");
  for (const [x, z] of [[-50, -40], [40, -50], [-30, 40], [50, 30]]) { // nodding-donkey pump jacks
    b.box(12, 2, 6, x, 0, z, "#5a5a5a"); b.box(2, 12, 2, x, 2, z - 2, "#5a5a5a"); b.box(2, 12, 2, x, 2, z + 2, "#5a5a5a");
    b.beam(x - 12, 15, z, x + 10, 12, z, 2.2, "#3a6ab0"); b.box(3, 8, 5, x - 13, 8, z, "#3a6ab0"); b.box(5, 6, 6, x + 4, 2, z, "#c9452f");
  }
  if (gas) { b.cyl(1.2, 1.6, 50, 0, 0, 0, "#c9452f", 6); b.ico(3, 0, 54, 0, "#ffa030", 1, 1.6, 1, "lamp"); }
  for (let k = 0; k < 3; k++) b.cyl(9, 9, 10, 70, 0, -70 + k * 22, "#eceae4", 12);
}
export function pSalt(b: MB) {
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) b.box(36, 0.5, 36, -80 + c * 40, 0, -80 + r * 40, (r + c) % 3 ? "#f4f2ec" : "#d8e4e8");
  for (let k = 0; k < 5; k++) b.cone(7, 7, -80 + k * 40, 0.5, 105, "#fbfaf6", 8);
}
export function pBoats(b: MB) {
  water(b, 200, 200, 0, 0, 0.1, "#2f7898");
  const R = rng(61);
  for (let k = 0; k < 7; k++) { const x = (R() - 0.5) * 160, z = (R() - 0.5) * 160, a = R() * PI; b.push(x, 0, z, a); b.box(5, 2.4, 16, 0, 0, 0, k % 2 ? "#2f6fb0" : "#c9452f"); b.box(4, 3, 4, 0, 2.4, -3, "#e8e4dc"); b.cyl(0.3, 0.3, 9, 0, 2.4, 2, "#6a5038", 5); b.pop(); }
}
export function pPark(b: MB, animal: "tiger" | "rhino" | "elephant" | "lion" | "deer" | "bird" | "none", wet = false) {
  const R = rng(71 + animal.length);
  if (wet) { water(b, 160, 90, 0, 10, 0.3, "#4f8aa0"); for (let k = 0; k < 10; k++) b.box(4, 3, 1.5, (R() - 0.5) * 140, 0.3, (R() - 0.5) * 70, "#7a9a3a"); }
  for (let k = 0; k < (wet ? 22 : 46); k++) { const a = R() * PI * 2, d = (wet ? 70 : 20) + R() * (wet ? 40 : 90); tree(b, Math.cos(a) * d, Math.sin(a) * d, 9 + R() * 7, ["#2f6a2c", "#3f7a34", "#26592a", "#4b8a3a"][k % 4]); }
  // animal at life size (the reserve itself is far larger than this clearing; true scale, no enlarged marker)
  const A: Record<string, Col> = { tiger: "#e07a28", rhino: "#7f7f7a", elephant: "#8a8a86", lion: "#c99a5a", deer: "#a8784a", bird: "#f4f0ec" };
  if (animal === "none") return;
  const col = A[animal];
  b.push(0, 0, 0, 0.6, (animal === "bird" ? 1.6 : 1) / 15);
  if (animal === "bird") { b.cyl(0.6, 0.6, 14, 0, 0, 0, "#e86a8a", 5); b.ico(6, 0, 18, 0, col, 1.4, 0.8, 0.8); b.beam(4, 19, 0, 9, 28, 0, 1.6, col); b.sphere(2.2, 9, 29, 0, col, 6); b.cone(0.8, 4, 11, 27, 0, "#e8a020", 4); }
  else {
    const L = animal === "elephant" ? 26 : animal === "rhino" ? 24 : 22, H = animal === "elephant" ? 18 : animal === "rhino" ? 11 : 10, leg = animal === "elephant" ? 12 : animal === "deer" ? 12 : 8;
    b.box(L, H, H * 0.75, 0, leg, 0, col);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(H * 0.25, leg, H * 0.25, sx * L * 0.38, 0, sz * H * 0.26, col);
    b.box(H * 0.7, H * 0.7, H * 0.6, L * 0.55, leg + H * 0.45, 0, col);
    if (animal === "tiger") for (let k = -3; k <= 3; k++) b.box(1.2, H + 0.2, H * 0.76, k * 3, leg - 0.1, 0, "#2a2018");
    if (animal === "tiger" || animal === "lion") b.beam(-L / 2, leg + H * 0.8, 0, -L / 2 - 10, leg + 2, 0, 1.4, col);
    if (animal === "lion") b.ico(H * 0.6, L * 0.5, leg + H * 0.55, 0, "#8a5a2a");
    if (animal === "elephant") { b.beam(L * 0.75, leg + H * 0.5, 0, L * 0.8, 2, 0, 2.6, col); for (const sz of [-1, 1]) b.box(1, H * 0.7, H * 0.5, L * 0.48, leg + H * 0.3, sz * H * 0.4, col); }
    if (animal === "rhino") b.cone(1.6, 5, L * 0.85, leg + H * 0.3, 0, "#d8d0c0", 5);
    if (animal === "deer") for (const sz of [-1, 1]) b.beam(L * 0.55, leg + H, sz * 1.5, L * 0.5, leg + H + 9, sz * 5, 0.8, "#6a5038");
  }
  b.pop();
}
export function pPeak(b: MB) {
  b.cone(60, 110, 0, 0, 0, "#8a7e70", 6); b.cone(36, 52, 0, 58, 0, C.snow, 6);
  b.cyl(0.8, 0.8, 34, 0, 106, 0, "#5a4a3a", 5); b.box(0.4, 8, 14, 0, 130, 7, "#e8742a");
}
export function pPass(b: MB) {
  b.lathe([[90, 0], [70, 30], [30, 55], [0, 60]], 0, 0, 0, "#8a8070", 7);
  const pts: [number, number, number][] = [];
  for (let k = 0; k <= 8; k++) { const t = k / 8, y = 2 + t * 56, r = 82 * (1 - t * 0.95); pts.push([(k % 2 ? 1 : -1) * r * 0.55, y, r * 0.6 - 10]); }
  for (let k = 0; k < pts.length - 1; k++) b.beam(...pts[k], ...pts[k + 1], 4, "#4a4a4a");
  const F = ["#2f6fb0", "#f4f4f4", "#c9452f", "#3a8a4a", "#e0b020"];
  for (let k = 0; k < 10; k++) b.box(3, 2.4, 0.3, -14 + k * 3, 62, 0, F[k % 5]);
  b.cyl(0.6, 0.6, 16, -16, 58, 0, "#6a5038", 5); b.cyl(0.6, 0.6, 16, 16, 58, 0, "#6a5038", 5);
}
/** historic site markers by kind */
export function pHistoric(b: MB, kind: string) {
  b.box(140, 0.3, 120, 0, 0, 0, "#a89a78");
  const R = rng(kind.length * 31);
  switch (kind) {
    case "indus": for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { b.box(20, 3 + R() * 3, 2, -50 + c * 24, 0, -40 + r * 24, C.brick); b.box(2, 3 + R() * 2, 20, -60 + c * 24, 0, -40 + r * 24, C.brick); } water(b, 30, 20, 40, 40, 0.5); break;
    case "buddhist": b.cyl(26, 27, 4, 0, 0, 0, "#c8b393", 18); b.dome(24, 0, 4, 0, "#d4c2a2", 18, undefined, 0.7); b.box(4, 3, 4, 0, 20.5, 0, "#b9a386"); b.cyl(3, 3, 0.4, 0, 24, 0, "#b9a386", 8); break;
    case "cave": b.box(120, 40, 40, 0, 0, -30, "#6f6355"); for (let k = -2; k <= 2; k++) b.arch(10, 14, k * 22, 0, -9.9, 0, "#2c2620", true); break;
    case "temple": shikhara(b, 0, 3, 0, 10, 34, "#c9a878", "#b08e64"); b.box(30, 3, 26, 5, 0, 0, "#b08e64"); pidha(b, 18, 3, 0, 14, 12, "#c9a878", 3); break;
    case "fort": for (let k = 0; k < 6; k++) { const a = (k / 6) * PI * 2; b.cyl(7, 8, 18, Math.cos(a) * 45, 0, Math.sin(a) * 40, "#a88a68", 8); } b.box(90, 13, 4, 0, 0, -38, "#a88a68"); b.box(90, 13, 4, 0, 0, 38, "#a88a68"); b.box(4, 13, 70, -45, 0, 0, "#a88a68"); b.box(4, 13, 70, 45, 0, 0, "#a88a68"); b.box(30, 16, 20, 0, 0, 0, "#c9a878"); break;
    case "capital": b.box(60, 14, 30, 0, 0, 0, "#c4a47c"); arcade(b, 7, 56, 0.5, 10, 15.05); b.dome(9, 0, 14, 0, "#d8c8a8", 12); for (const sx of [-1, 1]) chhatri(b, sx * 26, 14, 0, 3.4, "#c4a47c", "#d8c8a8"); break;
    case "battle": b.box(16, 4, 16, 0, 0, 0, C.granite); b.cyl(2.5, 4, 40, 0, 4, 0, "#d8d0c0", 4); b.cone(2.6, 5, 0, 44, 0, "#d8d0c0", 4); break;
    case "port": water(b, 140, 60, 0, 40, 0.1); b.box(16, 3, 60, 0, 0, 30, "#8a6a4a"); b.box(30, 10, 20, -40, 0, -20, "#c9b08a"); b.box(18, 5, 6, 30, 0.1, 40, "#6a4a2a"); b.cyl(0.6, 0.6, 18, 30, 5, 40, "#6a5038", 5); break;
    case "colonial": b.box(50, 16, 26, 0, 0, 0, "#e8dcc4"); b.box(14, 32, 14, -18, 0, 0, "#e8dcc4"); b.cone(9, 14, -18, 32, 0, "#8a8e8a", 4); arcade(b, 5, 30, 1, 9, 13.05, "#6a5a4a", true, 8); break;
    case "freedom": b.box(24, 3, 24, 0, 0, 0, C.granite); b.cyl(3, 3.6, 34, 0, 3, 0, "#e8e4dc", 8); b.box(0.3, 5, 8, 0, 31, 4, "#f08a24"); break;
    default: b.cyl(10, 12, 6, 0, 0, 0, "#a89878", 8);
  }
}
function arcade(b: MB, n: number, len: number, y: number, h: number, z: number, col: Col = "#5f5145", round = false, x0 = 0) {
  const w = len / n; for (let k = 0; k < n; k++) b.arch(w * 0.7, h, x0 - len / 2 + w * (k + 0.5), y, z, 0, col, round);
}
// small extra landmark-ish generics used by the wonder table
export function stepwell(b: MB) {
  pad(b, 140, 100, "#b9a98a");
  b.box(110, 6, 40, 0, 0, 0, "#a58a66");
  for (let k = 0; k < 6; k++) b.box(100 - k * 14, 1, 34 - k * 3, -k * 3, 6 - k * 0.0, 0, k % 2 ? "#c8ae86" : "#b69a72");
  for (let k = 0; k < 6; k++) for (const sz of [-1, 1]) b.box(2, 10, 2, -40 + k * 16, 6, sz * 14, "#c8ae86");
  water(b, 16, 16, 44, 0, 6.6, "#4f7a6a");
}
export function jantarMantar(b: MB) {
  pad(b, 110, 100, "#d8c8a8");
  const Y = "#e2c486";
  const s = new THREE.Shape(); s.moveTo(-25, 0); s.lineTo(25, 0); s.lineTo(25, 27); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 4, bevelEnabled: false }); g.rotateY(PI / 2); g.translate(-2, 0, 0); b.add(g, Y); // Samrat Yantra gnomon (north-south)
  for (const sx of [-1, 1]) { b.lathe([[0, 0], [14, 0], [18, 8], [18, 9]], sx * 24, 0, 0, Y, 16, undefined, sx > 0 ? -PI / 2 : PI / 2, PI); }
  b.cyl(9, 9, 3, 30, 0, 35, "#c9a46a", 16); b.cyl(9, 9, 3, -30, 0, 35, "#c9a46a", 16); b.box(16, 10, 16, 0, 0, -38, "#d8b57a");
}
export function tibetanMonastery(b: MB) {
  pad(b, 160, 130, "#7a8060");
  b.box(110, 22, 40, 0, 0, -20, "#f2eee4"); b.box(110.5, 5, 40.5, 0, 22, -20, "#7a2a22");
  b.box(40, 34, 30, 0, 0, -18, "#f2eee4"); b.box(40.5, 5, 30.5, 0, 34, -18, "#7a2a22"); b.prism([[-18, -32], [18, -32], [18, -4], [-18, -4]], 0.1, 39, C.gold, "metal"); pidha(b, 0, 39, -18, 26, 8, C.gold, 2);
  for (let k = 0; k < 6; k++) b.box(14, 10, 12, -60 + k * 24, 0, 30, "#ece6da");
  b.cyl(6, 7, 6, 50, 0, 50, "#f2eee4", 10); b.dome(6, 50, 6, 50, "#f2eee4", 10); b.cone(1.6, 8, 50, 12, 50, C.gold, 8, "metal");
}
export function church(b: MB) {
  pad(b, 150, 110, "#7a9a4a");
  b.push(-30, 0, 0); b.box(30, 18, 70, 0, 0, 0, "#9a5a3c"); b.box(36, 26, 6, 0, 0, 36, "#a8644a"); b.arch(8, 12, 0, 0, 39.05, 0, "#3a2a20"); b.prism([[-18, 36], [18, 36], [0, 36]], 0.1, 26, "#a8644a"); b.cone(8, 8, 0, 26, 36, "#a8644a", 4); b.pop();
  b.push(35, 0, 0); b.box(34, 20, 70, 0, 0, 0, "#f2eee6"); b.box(40, 28, 6, 0, 0, 36, "#f6f2ea"); b.box(10, 38, 10, 14, 0, 36, "#f6f2ea"); b.cone(6, 6, 14, 38, 36, "#f6f2ea", 4); b.arch(8, 12, 0, 0, 39.05, 0, "#4a3a2a"); b.pop();
}
export function capitolComplex(b: MB) {
  pad(b, 220, 160, "#b8b2a2");
  const Cc = "#a8a49a";
  b.box(60, 22, 50, -50, 0, 0, Cc); b.lathe([[14, 0], [10, 14], [10.5, 26], [12, 30]], -50, 22, 0, "#bab6aa", 14); b.cone(10, 12, -36, 22, -12, "#bab6aa", 4);
  b.box(160, 30, 14, 20, 0, -55, Cc);
  b.box(50, 20, 30, 60, 0, 30, Cc); b.box(60, 3, 40, 60, 20, 30, "#9a968c");
  water(b, 40, 20, -50, 45, 0.5);
  b.cyl(0.8, 1, 16, 10, 0, 50, "#9a968c", 6); b.box(10, 9, 1.4, 10, 16, 50, "#c8c4ba");
}
export function moidams(b: MB) {
  pad(b, 160, 140, "#6a8a3a");
  const R = rng(81);
  for (let k = 0; k < 9; k++) { const x = (R() - 0.5) * 130, z = (R() - 0.5) * 110, r = 10 + R() * 9; b.dome(r, x, 0, z, "#5f8a34", 12, undefined, 0.55); b.box(4, 3, 4, x, r * 0.55, z, "#c8b393"); }
}
export function ruinsBrick(b: MB) {
  pad(b, 160, 140, "#a8986e");
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const x = -54 + c * 36, z = -40 + r * 40; b.box(30, 6, 30, x, 0, z, C.brick); b.box(22, 0.5, 22, x, 6, z, "#b8885a"); for (let k = 0; k < 4; k++) b.box(5, 3, 5, x - 9 + (k % 2) * 18, 6, z - 9 + (k >> 1) * 18, "#8a4a30"); }
  b.cyl(14, 18, 18, 60, 0, 50, C.brick, 10);
}
export function gommateshwara(b: MB) {
  pad(b, 160, 140, "#8f8573");
  b.lathe([[80, 0], [60, 40], [34, 70], [26, 72]], 0, 0, 0, "#9a8f7c", 10);
  for (let k = 0; k < 4; k++) { b.push(0, 72, 0, (k * PI) / 2); b.box(50, 6, 3, 0, 0, 24, "#d8d0c0"); b.pop(); }
  const G = "#b8b0a0";
  b.box(6, 2, 4, 0, 72, 0, G);
  for (const sx of [-1, 1]) b.cyl(1.1, 1.3, 8, sx * 1.5, 72, 0, G, 8);
  b.cyl(2.8, 2.2, 6, 0, 80, 0, G, 8); for (const sx of [-1, 1]) b.cyl(0.8, 0.8, 8, sx * 3.3, 79, 0, G, 6);
  b.sphere(1.6, 0, 87.6, 0, G, 8, undefined, 1.2);
}
export function vaishnoDevi(b: MB) {
  pad(b, 180, 160, "#7a7466");
  b.cone(90, 90, 0, 0, 0, "#857a6a", 7); b.cone(40, 30, 0, 60, 0, "#a8a094", 7);
  b.box(30, 14, 18, 0, 88, 0, "#f2eee4"); b.cone(7, 14, 0, 102, 0, "#f2eee4", 8); b.box(0.3, 4, 7, 0, 118, 3.5, "#d8302a"); b.cyl(0.3, 0.3, 8, 0, 112, 0, "#888", 4);
}
export { chhatri, cypress, tree, minaret, vimana };
