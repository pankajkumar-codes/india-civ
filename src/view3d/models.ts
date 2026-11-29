// Architecturally-informed low-poly landmark models (metres; north = -z; y = 0 at pad top).
// Heights follow the real monuments; large complexes (gardens, fort walls, pools) are compressed horizontally
// so they fit the diorama, but each building keeps its real proportions.
import * as THREE from "three";
import { MB, rng, radialMod, squarish } from "./mb";

const PI = Math.PI;
// ---- palette (real-world materials) ----
export const C = {
  marble: "#f4f0e7", marble2: "#e6dfd2", recess: "#c3baab", recess2: "#8f8678", inlay: "#a59a86",
  redSand: "#a9472f", redSand2: "#bd5c3e", redDark: "#7f3624", buff: "#d9bf91", buff2: "#c8a978",
  gold: "#e8b93a", brass: "#c9a043", bronze: "#7d6243", granite: "#a39684", granite2: "#8a7f70",
  basaltY: "#d6b57a", lawn: "#6f9a46", lawn2: "#5f8a3c", cypress: "#2c5a2a", tree: "#3f7a34", water: "#2f86b0",
  path: "#cfb495", earth: "#a38b68", sand: "#d8c49a", rock: "#857664", snow: "#f4f6f8", steel: "#8e9aa2", concrete: "#b8b2a6",
  pink: "#d9785c", pink2: "#e8a08a", lime: "#f3eadb", khond: "#6c5d4e", brick: "#9a5a3c",
};
type Col = THREE.ColorRepresentation;

// ---------------------------------------------------------------------------------------------------------
// shared parts
export function pad(b: MB, w: number, d: number, col: Col, x = 0, z = 0, y = 0) { if (b.compact) return; b.box(w, 24, d, x, y - 24, z, col); }
export function finial(b: MB, x: number, y: number, z: number, s: number, col: Col = C.brass) {
  b.sphere(0.32 * s, x, y + 0.3 * s, z, col, 8, "metal");
  b.sphere(0.24 * s, x, y + 0.85 * s, z, col, 8, "metal");
  b.cone(0.09 * s, 1.1 * s, x, y + 1.05 * s, z, col, 6, "metal");
}
export function chhatri(b: MB, x: number, y: number, z: number, r: number, pillar: Col, domeCol: Col, n = 8, domeK: "stone" | "metal" = "stone") {
  b.cyl(r * 1.1, r * 1.15, r * 0.18, x, y, z, pillar, 8);
  const ph = r * 1.15;
  for (let k = 0; k < n; k++) { const a = (k / n) * PI * 2 + PI / n; b.cyl(r * 0.09, r * 0.09, ph, x + Math.cos(a) * r * 0.86, y + r * 0.18, z + Math.sin(a) * r * 0.86, pillar, 5); }
  b.cyl(r * 1.08, r * 1.3, r * 0.16, x, y + r * 0.18 + ph, z, pillar, 8);
  b.onion(r * 0.98, r * 1.3, x, y + r * 0.34 + ph, z, domeCol, 12, domeK);
  finial(b, x, y + r * 1.62 + ph, z, r * 0.55);
}
export function minaret(b: MB, x: number, y: number, z: number, r: number, h: number, col: Col, capCol: Col, balcs = [0.33, 0.62, 0.88], band: Col = col) {
  b.cyl(r * 1.25, r * 1.3, h * 0.03, x, y, z, col, 10);
  b.cyl(r * 0.8, r, h, x, y, z, col, 10);
  for (const f of balcs) {
    const rr = r * (1 - 0.2 * f);
    b.cyl(rr * 1.45, rr * 1.0, h * 0.025, x, y + h * f - h * 0.025, z, band, 10);
    b.cyl(rr * 1.45, rr * 1.45, h * 0.025, x, y + h * f, z, band, 10);
  }
  chhatri(b, x, y + h, z, r * 1.05, col, capCol, 8);
}
/** row of blind arches along +z face of a wall: n arches, centred, width w each */
export function arcade(b: MB, n: number, len: number, y: number, h: number, z: number, col: Col, round = false, x0 = 0) {
  const w = len / n;
  for (let k = 0; k < n; k++) b.arch(w * 0.72, h, x0 - len / 2 + w * (k + 0.5), y, z, 0, col, round);
}
export function cypress(b: MB, x: number, z: number, h: number, y = 0) {
  b.cyl(0.25, 0.3, h * 0.15, x, y, z, "#5a4430", 5);
  b.lathe([[0, 0], [h * 0.13, h * 0.12], [h * 0.12, h * 0.45], [h * 0.06, h * 0.75], [0, h * 0.85]], x, y + h * 0.12, z, C.cypress, 7);
}
export function tree(b: MB, x: number, z: number, s: number, col: Col = C.tree, y = 0) {
  b.cyl(s * 0.1, s * 0.13, s * 0.8, x, y, z, "#5a4430", 5);
  b.ico(s * 0.7, x, y + s * 1.3, z, col, 1, 0.85, 1);
}
export function water(b: MB, w: number, d: number, x: number, z: number, y = 0.15, col: Col = C.water) { b.box(w, 0.25, d, x, y - 0.25 + 0.02, z, col, "water"); }

// ---------------------------------------------------------------------------------------------------------
// TAJ MAHAL, Agra (1632-53). Mausoleum at origin; Yamuna to the north, charbagh to the south.
export function tajMahal(b: MB) {
  // ground pad (riverbank + garden) and the Yamuna
  pad(b, 230, 360, C.earth, 0, 75);
  if (!b.compact) {
    water(b, 300, 50, 0, -82, 0.25, "#4a8aa6");
    b.box(300, 0.6, 10, 0, -0.4, -54, C.sand);
  }
  // red sandstone riverfront terrace (mosque - mausoleum - jawab); trimmed to the plinth when compact
  const TW = b.compact ? 104 : 206;
  b.box(TW, 4, 106, 0, 0, 0, C.redSand); b.box(TW, 20, 106, 0, -20, 0, C.redDark);
  arcade(b, b.compact ? 9 : 18, TW - 6, 0.3, 3.2, 53.05, C.redDark);
  // white marble plinth, 95 m square, 7 m high, with blind arcade
  b.box(95, 7, 95, 0, 4, 0, C.marble);
  b.faces4(() => arcade(b, 13, 90, 4.6, 5.4, 47.55, C.recess));
  b.box(18, 7.2, 8, 0, 3.8, 50, C.marble2); // stair approach (south)
  const Y = 11;
  // mausoleum: 57 m square, chamfered corners, 27 m to the parapet
  const w = 57, c = 12, hw = w / 2, H = 27;
  b.prism([[-hw + c, -hw], [hw - c, -hw], [hw, -hw + c], [hw, hw - c], [hw - c, hw], [-hw + c, hw], [-hw, hw - c], [-hw, -hw + c]], H, Y, C.marble);
  b.prism([[-hw + c, -hw], [hw - c, -hw], [hw, -hw + c], [hw, hw - c], [hw - c, hw], [-hw + c, hw], [-hw, hw - c], [-hw, -hw + c]].map(([a, d]) => [a * 1.012, d * 1.012] as [number, number]), 1.4, Y + H - 1.4, C.marble2);
  // four great iwans (pishtaq frames rising above the parapet) + two-storey side arches
  b.faces4(() => {
    b.box(23, H + 6, 1.2, 0, Y, hw + 0.6, C.marble);
    b.box(23.4, 0.9, 1.6, 0, Y + H + 5.2, hw + 0.7, C.marble2);
    b.arch(18, H - 1, 0, Y, hw + 1.25, 0, C.inlay);
    b.arch(16, H - 3, 0, Y, hw + 1.3, 0, C.recess);
    b.arch(11, H - 9, 0, Y, hw + 1.35, 0, C.recess2);
    for (const sx of [-1, 1]) {
      for (const yy of [1.2, 14.2]) b.arch(4.4, 11.5, sx * 14, Y + yy, hw + 0.05, 0, C.recess);
      b.cyl(0.7, 0.8, H + 11, sx * 11.7, Y, hw + 1.2, C.marble, 8); // guldasta pinnacles
      b.cone(0.9, 3, sx * 11.7, Y + H + 11, hw + 1.2, C.marble2, 8);
    }
  });
  // chamfered faces: two stacked arches each
  for (let k = 0; k < 4; k++) {
    b.push(0, 0, 0, PI / 4 + (k * PI) / 2);
    const dc = Math.SQRT2 * (hw - c / 2);
    for (const yy of [1.2, 14.2]) { b.arch(9.5, 11.5, 0, Y + yy, dc + 0.06, 0, C.recess); b.arch(6, 8, 0, Y + yy + 0.5, dc + 0.1, 0, C.recess2); }
    b.cyl(0.8, 0.9, H + 4, -c * 0.7, Y, dc - 0.2, C.marble, 8); b.cyl(0.8, 0.9, H + 4, c * 0.7, Y, dc - 0.2, C.marble, 8);
    b.pop();
  }
  // four chhatris around the drum
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) chhatri(b, sx * 17.5, Y + H, sz * 17.5, 4.6, C.marble, C.marble, 8);
  // tall drum + great onion dome (max radius 17.6 m, larger than the drum) + brass finial: top at ~73 m
  b.cyl(14, 14.3, 8, 0, Y + H, 0, C.marble, 24);
  b.cyl(14.6, 14.6, 1, 0, Y + H + 7.6, 0, C.marble2, 24);
  b.onion(17.6, 22.5, 0, Y + H + 8.4, 0, C.marble, 28);
  b.lathe([[3.4, 0], [2.4, 0.9], [1.2, 1.5], [0, 1.7]], 0, Y + H + 29.6, 0, C.marble2, 12); // lotus crown
  finial(b, 0, Y + H + 30.6, 0, 6.2);
  b.torus(0.9, 0.18, 0, Y + H + 38, 0, C.brass, 10, "metal");
  // four minarets at the plinth corners (40 m), standing slightly apart from the tomb
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) minaret(b, sx * 43.5, Y, sz * 43.5, 2.9, 40, C.marble, C.marble, [0.3, 0.6, 0.88], C.marble2);

  if (!b.compact) {
  // red sandstone mosque (west) and jawab / guest house (east), each with three white domes, facing the tomb
  for (const sx of [-1, 1]) {
    const x = sx * 80;
    b.push(x, 4, 0, sx < 0 ? PI / 2 : -PI / 2); // +z faces the tomb
    b.box(58, 15, 22, 0, 0, 0, C.redSand);
    b.box(58.6, 1.2, 22.6, 0, 15, 0, C.redSand2);
    b.box(22, 20, 2, 0, 0, 11.6, C.redSand);
    b.arch(15, 17, 0, 0, 12.65, 0, C.marble);
    b.arch(12.6, 15.2, 0, 0, 12.7, 0, C.redDark);
    for (const sxx of [-1, 1]) for (const k of [0, 1]) { b.arch(7, 10.5, sxx * (16 + k * 9.5), 0.5, 11.05, 0, C.marble); b.arch(5.6, 9.2, sxx * (16 + k * 9.5), 0.5, 11.1, 0, C.redDark); }
    b.cyl(6.4, 6.6, 3.5, 0, 16, -1, C.marble, 16); b.onion(8.2, 10.5, 0, 19.5, -1, C.marble, 16); finial(b, 0, 30, -1, 2.6);
    for (const sxx of [-1, 1]) { b.cyl(4.6, 4.8, 2.6, sxx * 17, 16, -1, C.marble, 14); b.onion(5.8, 7.6, sxx * 17, 18.6, -1, C.marble, 14); finial(b, sxx * 17, 26.2, -1, 1.8); }
    for (const sxx of [-1, 1]) for (const szz of [-1, 1]) { b.cyl(2.1, 2.3, 19, sxx * 29, 0, szz * 11, C.redSand, 8); chhatri(b, sxx * 29, 19, szz * 11, 2.3, C.redSand2, C.marble, 8); }
    b.pop();
  }

  }
  if (!b.compact) {
  // charbagh: four quarters, sixteen beds, raised central tank, long reflecting pool lined with cypress
  const g0 = 53, gL = 168, gW = 170, gz = g0 + gL / 2;
  b.box(gW, 0.4, gL, 0, 0, gz, C.path);
  for (const qx of [-1, 1]) for (const qz of [-1, 1]) for (const bx of [-1, 1]) for (const bz of [-1, 1]) {
    const cx = qx * (gW / 4 + 1.5) + bx * (gW / 8 - 0.5), cz = gz + qz * (gL / 4 + 1.5) + bz * (gL / 8 - 0.5);
    b.box(gW / 4 - 6, 0.6, gL / 4 - 6, cx, 0, cz, (bx + bz + qx) % 2 ? C.lawn : C.lawn2);
  }
  water(b, 6, gL - 6, 0, gz, 0.55, "#3c94bf");
  water(b, gW - 8, 4, 0, gz, 0.55, "#3c94bf");
  b.box(18, 1.4, 18, 0, 0, gz, C.marble); water(b, 14, 14, 0, gz, 1.5, "#3c94bf");
  for (let z = g0 + 6; z < g0 + gL - 6; z += 8.5) { if (Math.abs(z - gz) < 12) continue; for (const sx of [-1, 1]) cypress(b, sx * 6.2, z, 9, 0.4); }
  const R = rng(7);
  for (let k = 0; k < 26; k++) { const x = (R() - 0.5) * (gW - 30), z = g0 + 10 + R() * (gL - 20); if (Math.abs(x) < 14 || Math.abs(z - gz) < 10) continue; tree(b, x, z, 4 + R() * 2.5, R() < 0.5 ? C.tree : "#4b8a3a", 0.4); }
  // garden walls + corner pavilions
  for (const sx of [-1, 1]) { b.box(2.2, 6, gL, sx * (gW / 2 + 1.1), 0, gz, C.redSand); b.cyl(4, 4.2, 9, sx * (gW / 2 + 1), 0, g0 + gL, C.redSand, 8); chhatri(b, sx * (gW / 2 + 1), 9, g0 + gL, 3.4, C.redSand2, C.marble); }
  b.box(gW + 4, 6, 2.2, 0, 0, g0 + gL + 1.1, C.redSand);
  // the great gate (Darwaza-i-Rauza): red sandstone, white-marble framed iwan, 11 small chhatris, octagonal corner towers
  b.push(0, 0, g0 + gL + 12);
  b.box(46, 24, 22, 0, 0, 0, C.redSand);
  b.box(47, 1.2, 23, 0, 24, 0, C.redSand2);
  for (const s of [-1, 1]) { b.push(0, 0, 0, s < 0 ? PI : 0); b.box(22, 26, 1.2, 0, 0, 11.4, C.redSand2); b.arch(16, 22, 0, 0, 12.05, 0, C.marble); b.arch(13.6, 19.6, 0, 0, 12.1, 0, C.redDark); b.pop(); }
  for (let k = 0; k < 11; k++) chhatri(b, -17 + k * 3.4, 25.2, 9.5, 1.3, C.marble, C.marble, 6);
  for (let k = 0; k < 11; k++) chhatri(b, -17 + k * 3.4, 25.2, -9.5, 1.3, C.marble, C.marble, 6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.cyl(2.8, 3, 28, sx * 23, 0, sz * 11, C.redSand, 8); chhatri(b, sx * 23, 28, sz * 11, 3, C.redSand2, C.marble); }
  b.pop();
  }
}

// ---------------------------------------------------------------------------------------------------------
// QUTUB MINAR, Delhi (1199-1220): 72.5 m, five fluted storeys, balconies; with Alai Darwaza, Quwwat screen, iron pillar, Alai Minar stump
function fluted(rb: number, rt: number, h: number, n: number, depth: number, mode: "round" | "angular" | "mixed") {
  const g = new THREE.CylinderGeometry(rt, rb, h, n * 4, 1);
  return radialMod(g, (th) => {
    const u = ((th / (2 * PI)) * n % 1 + 1) % 1;
    const round = 1 - depth * (1 - Math.sin(u * PI));
    const ang = 1 - depth * Math.abs(u - 0.5) * 2;
    if (mode === "round") return round;
    if (mode === "angular") return ang;
    return Math.floor((th / (2 * PI)) * n + 100) % 2 ? round : ang;
  });
}
export function qutubMinar(b: MB) {
  pad(b, 150, 130, C.lawn);
  b.box(150, 0.3, 130, 0, 0, 0, C.lawn2);
  b.box(80, 0.5, 90, -5, 0, -5, "#bfae8e");
  if (!b.compact) for (const [x, z] of [[-55, 45], [50, 50], [55, -45], [-60, -50], [0, 58], [-30, 55]]) tree(b, x, z, 5.5);
  b.box(18, 1.2, 18, 0, 0, 0, C.redSand2);
  const st: [number, number, number, "round" | "angular" | "mixed", string][] = [
    [7.15, 24.5, 5.95, "mixed", C.redSand], [5.7, 13, 4.95, "round", "#ad5235"], [4.75, 10, 4.15, "angular", "#a54b31"],
    [3.95, 7.5, 3.55, "round", "#e6ddcd"], [3.4, 6.5, 3.0, "round", "#c46b4a"],
  ];
  let y = 1.2;
  st.forEach(([rb, h, rt, mode, col], k) => {
    const g = fluted(rb, rt, h, k === 3 ? 20 : 12, k === 3 ? 0.02 : 0.11, mode); g.translate(0, y + h / 2, 0); b.add(g, col);
    // inscription bands
    for (let f = 0.28; f < 0.95; f += k === 0 ? 0.24 : 0.45) { const rr = rb + (rt - rb) * f; b.cyl(rr * 1.02, rr * 1.03, h * 0.035, 0, y + h * f, 0, k === 3 ? "#cfc2ad" : "#c9805c", 20); }
    y += h;
    // corbelled balcony
    b.cyl(rt * 1.32, rt * 0.98, 1.6, 0, y, 0, k === 3 ? "#d8cdb8" : C.redDark, 20);
    b.cyl(rt * 1.34, rt * 1.34, 0.4, 0, y + 1.6, 0, k === 3 ? "#e8e0d2" : C.redSand2, 20);
    b.cyl(rt * 1.32, rt * 1.32, 0.9, 0, y + 2.0, 0, k === 3 ? "#e8e0d2" : C.redSand2, 20, undefined, true);
    y += 2.2;
  });
  b.cyl(1.6, 2.2, 2.2, 0, y, 0, "#c46b4a", 10); b.dome(1.6, 0, y + 2.2, 0, "#c46b4a", 10);
  // Quwwat-ul-Islam arch screen (north-west), weathered
  b.push(-22, 0, -24);
  b.box(44, 14, 3, 0, 0, 0, "#a77a5f"); b.box(14, 20, 3, 0, 0, 0, "#a77a5f");
  b.arch(10, 16.5, 0, 0, 1.55, 0, "#5a4636"); for (const sx of [-1, 1]) for (const k of [0, 1]) b.arch(5.5, 9.5, sx * (11 + k * 8.5), 0, 1.55, 0, "#5a4636");
  b.box(30, 0.8, 30, 0, 0, 16, "#a58f72");
  for (let k = 0; k < 10; k++) b.box(0.8, 5.5, 0.8, -12 + (k % 5) * 6, 0.8, 8 + Math.floor(k / 5) * 14, "#9a8f80"); // colonnade stubs
  b.cyl(0.24, 0.26, 7.2, 0, 0.8, 16, "#3f3a35", 8, "metal"); // iron pillar
  b.pop();
  // Alai Darwaza (south-east): red sandstone cube, white marble bands, low white dome
  b.push(16, 0, 16);
  b.box(17, 13, 17, 0, 0, 0, C.redSand); b.box(17.4, 1, 17.4, 0, 9, 0, C.marble);
  b.faces4(() => { b.arch(7, 10, 0, 0, 8.55, 0, C.marble); b.arch(5.6, 8.6, 0, 0, 8.6, 0, C.redDark); });
  b.cyl(7, 7.4, 2, 0, 13, 0, C.redSand2, 14); b.dome(7.2, 0, 15, 0, C.marble, 14, undefined, 0.8);
  b.pop();
  // Alai Minar: unfinished rubble core (north)
  if (!b.compact) b.cyl(11.5, 12.5, 24, 6, 0, -52, "#9a8670", 9);
  if (!b.compact)
  for (let k = 0; k < 7; k++) b.ico(3 + (k % 3), 6 + Math.cos(k) * 8, 24, -52 + Math.sin(k) * 8, "#8a7864", 1, 0.6, 1);
}

// INDIA GATE, Delhi (1931): 42 m buff sandstone triumphal arch on a red base; canopy to the east; Kartavya Path & canals to the west
export function indiaGate(b: MB) {
  pad(b, 220, 120, C.lawn);
  if (!b.compact) b.box(220, 0.2, 120, 0, 0, 0, C.lawn);
  if (!b.compact) { b.box(150, 0.35, 12, -50, 0, 0, "#b98a6b"); for (const sz of [-1, 1]) { water(b, 120, 5, -62, sz * 14, 0.35); b.box(120, 0.3, 4, -62, 0, sz * 20, "#c9b79a"); } }
  b.cyl(30, 30, 0.4, 0, 0, 0, "#c9b79a", 6); // hexagon plaza
  b.box(34, 2.2, 15, 0, 0, 0, "#b06a4c");
  const Y = 2.2;
  for (const sz of [-1, 1]) b.box(12, 22, 10.5, 0, Y, sz * 10.75, C.buff);
  b.box(12, 9, 32, 0, Y + 22, 0, C.buff);
  b.box(13, 1.2, 33, 0, Y + 31, 0, C.buff2);
  for (const sx of [-1, 1]) { b.push(0, 0, 0, sx > 0 ? PI / 2 : -PI / 2); b.arch(11, 21, 0, Y, 6.03, 0, "#5f4b37", true); b.arch(4.2, 9, 10.8, Y + 2, 6.03, 0, "#6d5843", true); b.arch(4.2, 9, -10.8, Y + 2, 6.03, 0, "#6d5843", true); b.box(26, 1.6, 0.4, 0, Y + 25, 6.1, "#c4a676"); b.pop(); }
  b.box(10, 4, 26, 0, Y + 32.2, 0, C.buff);
  b.box(8, 2.6, 21, 0, Y + 36.2, 0, C.buff2);
  b.dome(4.5, 0, Y + 38.8, 0, C.buff, 14, undefined, 0.35);
  if (!b.compact) {
  // the canopy (chhatri), east
  b.push(52, 0, 0);
  b.box(12, 1.2, 12, 0, 0, 0, C.buff2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(1.2, 8, 1.2, sx * 4.2, 1.2, sz * 4.2, C.buff);
  b.box(10.5, 1.2, 10.5, 0, 9.2, 0, C.buff); b.dome(4.2, 0, 10.4, 0, C.buff, 10, undefined, 0.9); b.cone(0.5, 2.5, 0, 14, 0, C.buff2);
  b.pop();
  }
}

// RED FORT, Delhi (1639-48): red sandstone ramparts, round bastions, Lahori Gate on the west, white marble palaces along the river side
export function redFort(b: MB) {
  const W = 120, D = 190; // compressed (real ~550 x 900 m)
  pad(b, W + 40, D + 40, "#87905a");
  if (!b.compact) b.box(W, 0.3, D, 0, 0, 0, C.lawn);
  const pts: [number, number][] = [[-W / 2, -D / 2 + 20], [-W / 2 + 25, -D / 2], [W / 2, -D / 2 + 10], [W / 2, D / 2 - 10], [W / 2 - 25, D / 2], [-W / 2 + 15, D / 2], [-W / 2, D / 2 - 30]];
  for (let k = 0; k < pts.length; k++) {
    const [x1, z1] = pts[k], [x2, z2] = pts[(k + 1) % pts.length];
    const L = Math.hypot(x2 - x1, z2 - z1), a = Math.atan2(x2 - x1, z2 - z1);
    b.push((x1 + x2) / 2, 0, (z1 + z2) / 2, a);
    b.box(6, 18, L, 0, 0, 0, C.redSand); b.box(6.6, 1.4, L, 0, 18, 0, C.redSand2);
    for (let t = -L / 2 + 3; t < L / 2 - 2; t += 4) b.box(6.4, 1.6, 1.8, 0, 19.4, t, C.redSand2); // merlons
    b.pop();
    b.cyl(6.5, 7.5, 20, x1, 0, z1, C.redSand, 12); chhatri(b, x1, 20, z1, 3, C.redSand2, C.marble);
  }
  // Lahori Gate (west wall centre)
  b.push(-W / 2 - 4, 0, 0, -PI / 2);
  b.box(30, 26, 16, 0, 0, 0, C.redSand); b.box(31, 1.4, 17, 0, 26, 0, C.redSand2);
  b.arch(11, 18, 0, 0, 8.05, 0, C.marble); b.arch(9, 16, 0, 0, 8.1, 0, C.redDark);
  for (let k = 0; k < 7; k++) chhatri(b, -9 + k * 3, 27.4, 6, 1.2, C.marble, C.marble, 6);
  for (const sx of [-1, 1]) { b.cyl(4.2, 4.6, 32, sx * 15, 0, 6, C.redSand, 8); chhatri(b, sx * 15, 32, 6, 3.6, C.redSand2, C.marble); }
  b.pop();
  // Delhi Gate (south)
  b.push(0, 0, D / 2 + 2, 0); b.box(22, 20, 12, 0, 0, 0, C.redSand); b.arch(8, 14, 0, 0, 6.05, 0, C.redDark); for (const sx of [-1, 1]) { b.cyl(3.4, 3.8, 24, sx * 11, 0, 4, C.redSand, 8); chhatri(b, sx * 11, 24, 4, 3, C.redSand2, C.marble); } b.pop();
  // Diwan-i-Am (red pavilion), white palaces along the east, Moti Masjid
  b.box(46, 11, 20, -5, 0, -10, C.redSand2); arcade(b, 9, 44, 0, 8, 0.05, C.redDark, false, -5); b.box(47, 1, 21, -5, 11, -10, "#c97a5c");
  b.push(-5, 0, 0); b.pop();
  for (const [z, w, d] of [[-55, 30, 16], [-20, 26, 14], [20, 34, 18], [55, 24, 14]]) {
    b.box(d, 9, w, W / 2 - 14, 0, z, C.marble);
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) chhatri(b, W / 2 - 14 + sx * (d / 2 - 1.5), 9, z + sz * (w / 2 - 1.5), 1.6, C.marble, C.gold, 6, "metal");
  }
  b.box(18, 8, 14, 30, 0, -75, C.marble); for (const k of [-1, 0, 1]) b.onion(k ? 3 : 3.8, k ? 5 : 6, 30 + k * 6, 8, -75, C.marble, 12);
  // charbagh lawns
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(30, 0.5, 34, 18 + sx * 18, 0, 30 + sz * 20, C.lawn2);
}

// HUMAYUN'S TOMB and generic Mughal tombs (red sandstone with white marble trim, double dome on arcaded plinth)
export function mughalTomb(b: MB, o: { body?: Col; trim?: Col; dome?: Col; size?: number; minarets?: boolean; garden?: boolean } = {}) {
  if (b.compact) o = { ...o, garden: false };
  const s = o.size ?? 1, body = o.body ?? C.redSand, trim = o.trim ?? C.marble, domeC = o.dome ?? C.marble;
  if (o.garden !== false) {
    pad(b, 150 * s, 150 * s, C.path);
    for (const qx of [-1, 1]) for (const qz of [-1, 1]) b.box(62 * s, 0.6, 62 * s, qx * 37 * s, 0, qz * 37 * s, C.lawn);
    water(b, 3 * s, 148 * s, 0, 0, 0.55); water(b, 148 * s, 3 * s, 0, 0, 0.55);
    for (const qx of [-1, 1]) for (const qz of [-1, 1]) for (let k = 0; k < 3; k++) tree(b, qx * (20 + k * 18) * s, qz * (55 - k * 12) * s, 4 * s);
  }
  b.box(90 * s, 7 * s, 90 * s, 0, 0, 0, body);
  b.faces4(() => { arcade(b, 9, 86 * s, 0.4 * s, 6 * s, 45.05 * s, C.redDark); });
  const Y = 7 * s, w = 46 * s, c = 10 * s, hw = w / 2;
  b.prism([[-hw + c, -hw], [hw - c, -hw], [hw, -hw + c], [hw, hw - c], [hw - c, hw], [-hw + c, hw], [-hw, hw - c], [-hw, -hw + c]], 22 * s, Y, body);
  b.faces4(() => { b.box(20 * s, 26 * s, 1 * s, 0, Y, hw + 0.5 * s, body); b.arch(15 * s, 22 * s, 0, Y, hw + 1.05 * s, 0, trim); b.arch(12.5 * s, 19.5 * s, 0, Y, hw + 1.1 * s, 0, C.redDark); for (const sx of [-1, 1]) b.arch(5 * s, 9 * s, sx * 14 * s, Y + 1, hw + 0.05 * s, 0, trim); });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) chhatri(b, sx * 16 * s, Y + 22 * s, sz * 16 * s, 4 * s, body, trim);
  b.cyl(12 * s, 12.5 * s, 6 * s, 0, Y + 22 * s, 0, trim, 20);
  b.lathe([[13, 0], [14.2, 4], [14, 9], [12, 14], [8, 18.5], [4, 20.5], [1, 21.5], [0, 21.7]].map(([r, y]) => [r * s, y * s] as [number, number]), 0, Y + 28 * s, 0, domeC, 22);
  finial(b, 0, Y + 49.5 * s, 0, 4.5 * s);
  if (o.minarets) for (const sx of [-1, 1]) for (const sz of [-1, 1]) minaret(b, sx * 41 * s, Y, sz * 41 * s, 2.4 * s, 34 * s, trim, trim);
}

// GATEWAY OF INDIA, Mumbai (1924): 26 m yellow basalt arch, four corner turrets, facing the harbour (east)
export function gatewayOfIndia(b: MB) {
  b.push(-10, 0, 0); // origin = the arch itself
  pad(b, 160, 120, "#9c9a92", -20, 0);
  if (b.compact) b.box(42, 24, 110, -1, -24, 0, "#9c9a92"); // trimmed grounds: just the Apollo Bunder quay
  b.box(b.compact ? 40 : 110, 0.4, b.compact ? 40 : 110, b.compact ? 0 : -35, 0, 0, "#c6bfae"); // Apollo Bunder promenade
  water(b, b.compact ? 30 : 70, b.compact ? 50 : 150, b.compact ? 38 : 58, 0, 0.3, "#2f7898"); // harbour
  b.box(4, 2.2, 120, 20, -2, 0, "#8d877a"); // sea wall
  b.push(10, 0, 0, PI / 2); // facade (+z) faces east to the sea
  b.box(30, 1.5, 22, 0, 0, 0, "#c9b28a");
  b.box(26, 17, 17, 0, 1.5, 0, C.basaltY);
  for (const s of [-1, 1]) { b.push(0, 0, 0, s > 0 ? 0 : PI); b.arch(10, 15.5, 0, 1.5, 8.55, 0, "#5c4a33", true); b.arch(11.5, 16.5, 0, 1.5, 8.52, 0, "#e3c690", true); for (const sx of [-1, 1]) b.arch(3, 6.5, sx * 9, 2.5, 8.55, 0, "#6e5a40", true); b.pop(); }
  b.box(27, 1.2, 18, 0, 18.5, 0, "#e1c48e");
  b.box(14, 3.2, 17.4, 0, 19.7, 0, C.basaltY);
  b.dome(7.2, 0, 21, 0, "#d9bd86", 16, undefined, 0.55);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.cyl(2.2, 2.4, 9, sx * 11.2, 19.7, sz * 6.8, C.basaltY, 8);
    b.cyl(2.7, 2.7, 0.6, sx * 11.2, 28.7, sz * 6.8, "#e1c48e", 8);
    b.dome(2.2, sx * 11.2, 29.3, sz * 6.8, "#d9bd86", 10, undefined, 1.25);
    b.cone(0.3, 1.6, sx * 11.2, 32, sz * 6.8, "#c8a76f", 6);
  }
  b.pop();
  if (!b.compact) {
  // Taj Mahal Palace hotel behind the promenade: grey-cream stone, red domes
  b.push(-62, 0, 10);
  b.box(28, 30, 70, 0, 0, 0, "#cfc4b0"); b.box(28.5, 1, 70.5, 0, 30, 0, "#a99c88");
  for (let k = 0; k < 6; k++) b.box(0.4, 26, 66, 14.1, 2, 0, "#b8ab96");
  b.cyl(9, 9.5, 6, 0, 30, 0, "#cfc4b0", 12); b.onion(10, 14, 0, 36, 0, "#b5452b", 14);
  for (const sz of [-1, 1]) { b.cyl(4.5, 4.5, 10, 10, 30, sz * 32, "#cfc4b0", 8); b.onion(5, 7, 10, 40, sz * 32, "#b5452b", 10); }
  b.pop();
  }
  b.pop();
}

// CHHATRAPATI SHIVAJI MAHARAJ TERMINUS, Mumbai (1888): Victorian Gothic, ribbed central dome, turrets, gables
export function cstMumbai(b: MB) {
  pad(b, 150, 110, "#8f8b84");
  b.box(150, 0.3, 110, 0, 0, 0, "#a7a196");
  const stone = "#d8bf8f", band = "#a3553a", roof = "#6f7472";
  b.box(44, 24, 26, 0, 0, 0, stone); // central block (faces west / south: use +z)
  for (const y of [8, 16]) b.box(44.4, 0.8, 26.4, 0, y, 0, band);
  b.box(16, 34, 2, 0, 0, 13.6, stone); b.arch(7, 14, 0, 0, 14.65, 0, "#5a4d3e"); b.arch(6, 7, 0, 18, 14.65, 0, "#3e5566");
  for (const sx of [-1, 1]) { b.push(sx * 22, 0, 13, 0); b.cone(5, 9, 0, 24, 0, roof, 4); b.pop(); }
  b.cyl(8, 8.6, 12, 0, 24, 0, stone, 8); b.cyl(8.8, 8.8, 0.8, 0, 36, 0, band, 8);
  b.lathe([[8.2, 0], [8, 4], [6.8, 8], [4.2, 11.5], [1.6, 13.5], [0, 14]], 0, 36.8, 0, "#b9a27a", 8);
  b.cyl(0.8, 1, 4, 0, 50.8, 0, "#9b8a6e", 6); b.sphere(1.2, 0, 56, 0, "#8b7a5c", 8); // statue of Progress (abstract)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.cyl(2.4, 2.6, 30, sx * 21, 0, sz * 12, stone, 8); b.cone(2.8, 9, sx * 21, 30, sz * 12, roof, 8); }
  for (const sx of [-1, 1]) {
    b.box(18, 18, 50, sx * 31, 0, 25, stone);
    b.box(18.4, 0.8, 50.4, sx * 31, 9, 25, band);
    b.push(sx * 31, 18, 25); b.prism([[-9, -25], [9, -25], [9, 25], [-9, 25]].map(([a, d]) => [a, d] as [number, number]), 0.1, 0, roof); b.pop();
    b.box(14, 8, 48, sx * 31, 18, 25, roof);
    for (let k = 0; k < 4; k++) { b.cone(2.2, 8, sx * 31 + (k % 2 ? 6 : -6), 26, 8 + k * 12, roof, 4); }
    b.box(20, 22, 4, sx * 31, 0, 50, stone); b.cone(6, 10, sx * 31, 22, 50, roof, 4);
    arcade(b, 6, 46, 1, 6, 0.05, "#5a4d3e", false, 0);
  }
  b.push(0, 0, 0); for (let k = -2; k <= 2; k++) b.arch(4, 6, k * 8, 1, 13.05, 0, "#5a4d3e"); b.pop();
}

// CHARMINAR, Hyderabad (1591): 20 m square, four grand arches, 56 m corner minarets with double balconies
export function charminar(b: MB) {
  pad(b, 120, 120, "#7f7a72");
  if (!b.compact) b.box(120, 0.2, 120, 0, 0, 0, "#8a857c");
  b.cyl(22, 22, 0.35, 0, 0, 0, "#b0a898", 24);
  for (const a of [0, PI / 2]) b.box(14, 0.3, b.compact ? 50 : 120, 0, 0.1, 0, "#5f5c58", undefined, a);
  const R = rng(3), SH = ["#d9b99a", "#c9d0d6", "#e3d3a8", "#c79a8a", "#d8c6b4", "#a9b8a0"];
  if (!b.compact) for (let k = 0; k < 60; k++) { const a = R() * PI * 2, d = 32 + R() * 26; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.min(Math.abs(x), Math.abs(z)) < 9) continue; b.box(5 + R() * 5, 4 + R() * 7, 5 + R() * 5, x, 0, z, SH[k % SH.length], undefined, a); }
  const stone = "#ddd2bf", trim = "#c8bba4";
  b.box(22, 1, 22, 0, 0, 0, trim);
  b.box(20, 21, 20, 0, 1, 0, stone);
  b.faces4(() => {
    b.arch(11, 17.5, 0, 1, 10.03, 0, "#9a8b74"); b.arch(9.6, 16.4, 0, 1, 10.06, 0, "#4f4538");
    b.box(20.6, 0.6, 1.4, 0, 21.5, 10, trim);
    arcade(b, 7, 18, 22.5, 3.5, 10.55, "#7d705e");
    b.box(20.4, 0.6, 1.2, 0, 26.6, 10, trim);
    arcade(b, 12, 18, 27.2, 2.3, 10.4, "#8a7c68");
  });
  b.box(20.8, 9, 20.8, 0, 22, 0, stone);
  b.box(21.5, 1, 21.5, 0, 31, 0, trim);
  b.box(20, 1.3, 20, 0, 32, 0, stone);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 10.2, z = sz * 10.2;
    const g = fluted(2.7, 2.4, 33, 8, 0.08, "round"); g.translate(x, 1 + 16.5, z); b.add(g, stone);
    b.cyl(3.8, 2.4, 1.4, x, 33, z, trim, 12); b.cyl(3.8, 3.8, 0.9, x, 34.4, z, stone, 12);
    b.cyl(2.0, 2.2, 8.5, x, 35.3, z, stone, 10);
    b.cyl(3.2, 2.0, 1.2, x, 43.8, z, trim, 12); b.cyl(3.2, 3.2, 0.8, x, 45, z, stone, 12);
    b.cyl(1.7, 1.9, 4, x, 45.8, z, stone, 10);
    b.lathe([[1.6, 0], [2.6, 1.2], [2.8, 2.4], [2.2, 3.6], [1, 4.6], [0, 5]], x, 49.8, z, stone, 10);
    finial(b, x, 54.6, z, 1.6, "#b8ad98");
  }
}

// GOLDEN TEMPLE (Harmandir Sahib), Amritsar: gilded sanctum and lotus dome in the square Amrit Sarovar, causeway from the west gate
export function goldenTemple(b: MB) {
  pad(b, 170, 170, C.marble, 0, 0, -0.6);
  for (let k = 0; k < 4; k++) { b.push(0, 0, 0, (k * PI) / 2); b.box(170, 1, 25, 0, -0.6, 72.5, "#ece6da"); b.pop(); }
  water(b, 120, 120, 0, 0, -0.1, "#2f7f96");
  // surrounding white ranges with small gilt domes
  for (let k = 0; k < 4; k++) { b.push(0, 0, 0, (k * PI) / 2); b.box(170, 9, 9, 0, 0, 80.5, "#f1ece2"); arcade(b, 22, 166, 0.6, 5.8, 76.05, "#c9bfae"); for (let t = -75; t <= 75; t += 15) b.dome(1.4, t, 9, 80.5, C.gold, 8, "metal"); b.pop(); }
  // causeway (Guru's bridge) with gilt lamps
  b.box(62, 1.2, 6, -32, 0, 0, C.marble);
  for (let x = -60; x < -10; x += 6) for (const sz of [-1, 1]) { b.cyl(0.15, 0.15, 2.4, x, 1.2, sz * 2.6, C.gold, 5, "metal"); b.sphere(0.45, x, 3.8, sz * 2.6, "#ffe9a8", 6, "lamp"); }
  // Darshani Deori gateway
  b.push(-68, 0, 0); b.box(12, 12, 16, 0, 0, 0, "#f1ece2"); b.box(12.4, 4, 16.4, 0, 12, 0, C.gold, "metal"); b.dome(3.2, 0, 16, 0, C.gold, 10, "metal"); for (const sz of [-1, 1]) b.dome(1.6, 0, 16, sz * 6, C.gold, 8, "metal"); b.pop();
  // Akal Takht beyond the gate
  b.push(-80, 0, 30); b.box(14, 18, 18, 0, 0, 0, "#f1ece2"); b.box(14.4, 3, 18.4, 0, 18, 0, C.gold, "metal"); b.onion(4.5, 6.5, 0, 21, 0, C.gold, 12, "metal"); b.pop();
  // Harmandir Sahib: marble lower storey, gold upper storeys, fluted inverted-lotus dome, corner kiosks
  b.box(19, 1.4, 19, 0, 0, 0, C.marble);
  b.box(12.4, 3.2, 12.4, 0, 1.4, 0, C.marble);
  b.box(12.5, 4.2, 12.5, 0, 4.6, 0, C.gold, "metal");
  b.faces4(() => { for (const x of [-3.6, 0, 3.6]) b.arch(2.2, 3.2, x, 1.6, 6.22, 0, "#8a6a2e", false, "metal"); });
  b.box(13.2, 0.6, 13.2, 0, 8.8, 0, C.gold, "metal");
  b.box(9.6, 3.8, 9.6, 0, 9.4, 0, C.gold, "metal");
  b.faces4(() => { for (const x of [-2.4, 2.4]) b.arch(1.7, 2.6, x, 9.8, 4.82, 0, "#8a6a2e", false, "metal"); });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.cyl(0.9, 0.9, 1.8, sx * 5.6, 9.4, sz * 5.6, C.gold, 8, "metal"); b.onion(1.1, 1.8, sx * 5.6, 11.2, sz * 5.6, C.gold, 8, "metal"); }
  for (let k = 0; k < 4; k++) { b.push(0, 0, 0, (k * PI) / 2); for (const x of [-2.6, 0, 2.6]) b.dome(0.6, x, 13.2, 4.6, C.gold, 6, "metal"); b.pop(); }
  const lot = new THREE.LatheGeometry([[3.6, 0], [4.4, 0.8], [4.6, 2], [4.1, 3.6], [2.8, 4.8], [1.2, 5.6], [0.4, 6.2], [0, 6.4]].map(([r, y]) => new THREE.Vector2(r, y)), 32);
  radialMod(lot, (th) => 1 + 0.06 * Math.abs(Math.cos(8 * th))); lot.translate(0, 13.2, 0); b.add(lot, C.gold, "metal");
  b.cyl(0.3, 0.5, 1.2, 0, 19.6, 0, C.gold, 6, "metal"); b.cone(0.25, 2.2, 0, 20.8, 0, C.gold, 6, "metal");
  // clock tower (north) and two Nishan Sahib flagstaffs
  b.push(0, 0, -80); b.box(9, 22, 9, 0, 9, 0, "#f1ece2"); b.dome(3.6, 0, 31, 0, C.gold, 8, "metal"); b.pop();
  for (const sz of [-1, 1]) { b.cyl(0.25, 0.3, 30, -74, 0.4, 12 + sz * 2.5, "#c8c8c8", 6, "metal"); b.box(0.1, 3, 5, -74, 26, 14.6 + sz * 2.5, "#e8892a"); }
}

// HAWA MAHAL, Jaipur (1799): five-storey pink sandstone honeycomb screen; facade faces east (+x)
export function hawaMahal(b: MB) {
  pad(b, 80, 90, "#b9a58a");
  b.box(b.compact ? 12 : 26, 0.3, b.compact ? 56 : 90, b.compact ? 12 : 22, 0, 0, "#7c766f"); // Siredeori Bazar road
  const R = rng(11);
  if (!b.compact) for (let k = 0; k < 18; k++) { const z = -42 + k * 5; b.box(8, 6 + R() * 4, 4.6, 40, 0, z, k % 3 ? C.pink : "#c96b4f"); }
  b.push(0, 0, 0, PI / 2); // facade +z faces east
  const storeys: [number, number][] = [[50, 9], [48, 8], [42, 5], [30, 4], [17, 3.5]];
  let y = 0;
  storeys.forEach(([w, d], s) => {
    const h = s === 0 ? 4.2 : 3;
    b.box(w, h, d, 0, y, -d / 2 + 4, C.pink);
    b.box(w + 0.4, 0.35, d + 0.2, 0, y + h - 0.35, -d / 2 + 4, C.lime);
    // jharokha bays: projecting windows with curved roofs
    const n = Math.max(3, Math.round(w / 3.6)), step = w / n;
    for (let k = 0; k < n; k++) {
      const x = -w / 2 + step * (k + 0.5), big = k % 2 === 0;
      const bw = step * 0.86, bd = big ? 1.8 : 1.1;
      b.box(bw, h * 0.78, bd, x, y + 0.2, 4 + bd / 2, big ? C.pink2 : C.pink);
      b.arch(bw * 0.5, h * 0.5, x, y + 0.5, 4 + bd + 0.03, 0, "#5e3a2e");
      b.box(bw + 0.2, 0.18, bd + 0.2, x, y + h * 0.8, 4 + bd / 2, C.lime);
      if (big) { b.push(x, y + h * 0.95, 4 + bd / 2); b.lathe([[bw * 0.5, 0], [bw * 0.45, 0.35], [bw * 0.28, 0.65], [0.05, 0.85]], 0, 0, 0, C.pink2, 8); b.pop(); }
    }
    y += h;
  });
  // crowning arched pediments
  for (const [x, s] of [[-5, 0.8], [0, 1.2], [5, 0.8]] as [number, number][]) { b.arch(4.2 * s, 4 * s, x, y, 4.05, 0, C.pink, false); b.arch(4.2 * s, 4 * s, x, y, 3.95, PI, C.pink, false); }
  b.box(17, 0.4, 3.6, 0, y, 2.2, C.lime);
  b.pop();
  if (!b.compact) b.box(30, 7, 50, -25, 0, -10, "#d8b27a"); // City Palace compound behind (west)
}

// VICTORIA MEMORIAL, Kolkata (1921): white Makrana marble, central dome with bronze Angel of Victory, corner domes
export function victoriaMemorial(b: MB) {
  pad(b, 200, 190, C.lawn);
  if (!b.compact) {
    b.box(200, 0.3, 190, 0, 0, 0, C.lawn);
    water(b, 70, 26, 0, -70, 0.4); water(b, 26, 50, -75, 30, 0.4); water(b, 26, 50, 75, 30, 0.4);
    b.box(10, 0.5, 70, 0, 0, -55, C.path);
    for (let k = 0; k < 16; k++) { const a = (k / 16) * PI * 2; tree(b, Math.cos(a) * 88, Math.sin(a) * 82, 4.5); }
  }
  const M = C.marble;
  b.box(96, 2.5, 66, 0, 0, 0, C.marble2);
  b.box(90, 13, 60, 0, 2.5, 0, M);
  b.faces4((k) => { const half = k % 2 ? 45 : 30; arcade(b, 9, (k % 2 ? 56 : 86), 4, 8, half + 0.05, C.recess, true); });
  b.box(30, 18, 8, 0, 2.5, -33, M); b.arch(10, 13, 0, 2.5, -37.05, PI, C.recess, true); // north porch
  b.box(30, 16, 6, 0, 2.5, 32, M);
  b.box(91, 1, 61, 0, 15.5, 0, C.marble2);
  b.box(70, 6, 44, 0, 16.5, 0, M);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 38, z = sz * 23;
    b.box(14, 12, 14, x, 15.5, z, M); b.cyl(5.4, 5.6, 3, x, 27.5, z, M, 12); b.dome(5.4, x, 30.5, z, M, 14, undefined, 1.2);
    b.cyl(0.9, 1.1, 3.2, x, 36.5, z, M, 8); b.dome(1.1, x, 39.7, z, M, 8);
  }
  b.cyl(15.5, 16, 10, 0, 22.5, 0, M, 16);
  arcade(b, 1, 6, 24, 6, 16.05, C.recess, true);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * PI * 2; b.cyl(0.7, 0.7, 9, Math.cos(a) * 16.4, 22.5, Math.sin(a) * 16.4, C.marble2, 6); }
  b.cyl(17, 17, 1, 0, 32.5, 0, C.marble2, 20);
  b.lathe([[15.5, 0], [15.4, 3], [14, 7], [11, 10.5], [6.5, 13], [3, 14]], 0, 33.5, 0, M, 24);
  b.cyl(2.6, 3, 4, 0, 47.5, 0, M, 10); b.dome(2.7, 0, 51.5, 0, M, 10);
  // Angel of Victory (bronze, abstracted): sphere plinth, figure, spread wings, trumpet
  b.sphere(0.9, 0, 54.6, 0, "#4a3d2a", 8, "metal");
  b.cone(0.9, 3.2, 0, 55.2, 0, "#3e3428", 8, "metal");
  b.sphere(0.45, 0, 58.7, 0, "#3e3428", 8, "metal");
  for (const sx of [-1, 1]) b.beam(0, 57.6, 0, sx * 2.4, 59.4, -0.3, 0.35, "#3e3428", "metal");
  b.beam(0.3, 58, 0, 0.9, 59.6, 0.8, 0.18, "#3e3428", "metal");
  // Queen Victoria statue in front (north)
  if (!b.compact) b.box(4, 4, 4, 0, 0, -50, C.granite); b.cone(1.1, 4, 0, 4, -50, "#4a3d2a", 8, "metal");
}

// STATUE OF UNITY, Kevadia (2018): 182 m bronze-clad standing figure on a 58 m base, Narmada river island; faces the dam (east)
export function statueOfUnity(b: MB) {
  b.cyl(78, 80, 24, 0, -24.4, 0, "#3a7d8e", 28, "water"); // Narmada around Sadhu Bet
  b.cyl(52, 60, 4, 0, -3, 0, "#8d8473", 12); // rocky island
  b.box(70, 1.5, 9, -55, 0, 30, "#a8a093"); // approach bridge
  const base = "#c3baa9", base2 = "#a59d8f";
  b.box(80, 6, 70, 0, 0, 0, base2);
  b.box(64, 14, 56, 0, 6, 0, base);
  b.box(50, 18, 44, 0, 20, 0, base2);
  b.box(40, 20, 36, 0, 38, 0, base);
  b.box(42, 1.2, 38, 0, 57.8, 0, base2);
  const Y = 59, BZ = C.bronze, BZ2 = "#6b5338";
  b.push(0, Y, 0, PI / 2); // figure faces +z == east
  // feet (sandals) and dhoti legs, left foot slightly forward (walking stance)
  for (const [sx, fz] of [[-1, 4], [1, -2]] as [number, number][]) {
    b.box(9, 5, 20, sx * 9, 0, fz + 3, BZ2, "metal");
    b.lathe([[11, 0], [11.6, 18], [12, 45], [12.8, 72], [13.5, 88]], sx * 8.5, 4, fz * 0.6, BZ, 14, "metal");
  }
  b.push(0, 84, 0, 0, 1.35, 1, 0.82);
  b.lathe([[17, 0], [18, 10], [17.2, 22]], 0, 0, 0, BZ, 18, "metal"); // hips / waist
  b.lathe([[16.8, 0], [18.2, 14], [19.6, 30], [19, 40], [14, 47], [7, 50]], 0, 20, 0, BZ, 18, "metal"); // torso
  b.pop();
  // shawl draped over the shoulders (slightly darker), arms down at the sides
  b.push(0, 118, -1.5, 0, 1.42, 1, 0.9); b.lathe([[19.5, 0], [21.5, 14], [21, 26], [15, 33], [7, 36]], 0, 0, 0, BZ2, 18, "metal"); b.pop();
  for (const sx of [-1, 1]) { b.push(sx * 29, 0, 0); b.lathe([[5.5, 0], [6.5, 4], [7, 30], [8.2, 58], [9, 66], [5, 72]], 0, 82, 0, BZ2, 10, "metal"); b.sphere(5.2, 0, 80, 1.5, BZ, 8, "metal"); b.pop(); }
  b.cyl(6.4, 7.2, 10, 0, 151, 0, BZ, 12, "metal"); // neck
  b.sphere(11, 0, 170, 1, BZ, 16, "metal", 1.18); // head (no facial detail)
  b.pop();
}

// LOTUS TEMPLE, Delhi (1986): 27 free-standing marble petals in three rings of nine, nine pools
export function lotusTemple(b: MB) {
  pad(b, 170, 170, C.lawn);
  if (!b.compact) { b.box(170, 0.3, 170, 0, 0, 0, C.lawn); b.box(14, 0.5, 80, 0, 0, 50, C.path); }
  for (let k = 0; k < 9; k++) { const a = (k / 9) * PI * 2 + PI / 9; b.push(Math.sin(a) * 52, 0, Math.cos(a) * 52, a); b.box(16, 1, 22, 0, 0, 0, C.marble2); water(b, 13, 19, 0, 0, 1.1, "#3c94bf"); b.pop(); }
  b.cyl(40, 42, 2, 0, 0, 0, C.marble2, 18); b.cyl(36, 37, 3.4, 0, 0, 0, C.marble, 18);
  const Y = 3.4, step = (2 * PI) / 9, M = "#f6f4ef";
  const ogive = (rb: number, h: number): [number, number][] => [[rb, 0], [rb * 0.99, h * 0.18], [rb * 0.92, h * 0.4], [rb * 0.72, h * 0.64], [rb * 0.42, h * 0.85], [rb * 0.12, h * 0.97], [0, h]];
  const petal = (rb: number, h: number, wFrac: number, tilt: number, a0: number, push: number, y = Y) => {
    for (let k = 0; k < 9; k++) {
      const a = a0 + k * step;
      b.push(Math.sin(a) * push, y, Math.cos(a) * push, a);
      b.push(0, 0, rb, 0); b.m.multiply(new THREE.Matrix4().makeRotationX(tilt)); b.push(0, 0, -rb, 0);
      b.lathe(ogive(rb, h), 0, 0, 0, M, 10, undefined, -step * wFrac / 2, step * wFrac);
      b.pop(); b.pop(); b.pop();
    }
  };
  petal(12, 34, 1.15, 0, 0, 0); // inner ring: nine petals rising to the crown
  petal(13, 26, 0.95, 0.14, step / 2, 7); // middle ring: half-open
  petal(10, 15, 0.95, 0.75, 0, 21, Y); // outer ring: opening outward over the entrances
}

// ---------------------------------------------------------------------------------------------------------
// temple vocabulary
/** Nagara curvilinear shikhara (rekha deula): rounded-square plan, horizontal bhumi bands, amalaka + kalasha */
export function shikhara(b: MB, x: number, y: number, z: number, r: number, h: number, col: Col, band?: Col, kalash: Col = C.gold) {
  const g = new THREE.LatheGeometry([[r, 0], [r * 0.99, h * 0.25], [r * 0.9, h * 0.55], [r * 0.7, h * 0.8], [r * 0.5, h * 0.94], [r * 0.42, h]].map(([a, c]) => new THREE.Vector2(a, c)), 16);
  radialMod(g, (th) => squarish(0.8)(th) * (1 + 0.05 * Math.abs(Math.sin(th * 8)))); g.translate(x, y, z); b.add(g, col);
  if (band) for (let f = 0.2; f < 0.95; f += 0.18) { const rr = r * (1 - 0.6 * f * f) * 1.04; const bg = new THREE.CylinderGeometry(rr, rr, h * 0.02, 16); radialMod(bg, squarish(0.8)); bg.translate(x, y + h * f, z); b.add(bg, band); }
  b.lathe([[0, 0], [r * 0.5, 0.06 * h], [r * 0.56, 0.1 * h], [r * 0.5, 0.14 * h], [0, 0.16 * h]], x, y + h, z, col, 12); // amalaka
  b.cyl(r * 0.06, r * 0.12, h * 0.1, x, y + h * 1.16, z, kalash, 6, "metal"); b.sphere(r * 0.12, x, y + h * 1.28, z, kalash, 6, "metal");
}
/** stepped pyramidal pidha roof (mandapa / jagamohana) */
export function pidha(b: MB, x: number, y: number, z: number, w: number, h: number, col: Col, tiers = 5, ry = 0) {
  for (let k = 0; k < tiers; k++) { const f = 1 - k / tiers; b.box(w * (0.35 + 0.65 * f), (h / tiers) * 0.7, w * (0.35 + 0.65 * f), x, y + (k * h) / tiers, z, col, undefined, ry); }
  b.lathe([[0, 0], [w * 0.18, h * 0.05], [w * 0.2, h * 0.09], [0, h * 0.14]], x, y + h * 0.9, z, col, 10);
}
/** Dravida vimana: square storeys stepping in, octagonal/dome stupi, kalasha */
export function vimana(b: MB, x: number, y: number, z: number, w: number, h: number, col: Col, tiers = 6, dome: "octa" | "round" = "octa", kal: Col = C.gold) {
  const base = h * 0.3; b.box(w, base, w, x, y, z, col);
  const th = (h * 0.55) / tiers;
  for (let k = 0; k < tiers; k++) {
    const f = 1 - (k + 1) / (tiers + 1.6), ww = w * f, yy = y + base + k * th;
    b.box(ww, th * 0.72, ww, x, yy, z, col);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(ww * 0.14, th * 0.4, ww * 0.14, x + sx * ww * 0.42, yy + th * 0.72, z + sz * ww * 0.42, col);
  }
  const top = y + base + tiers * th, rr = w * 0.22;
  b.cyl(rr * 0.9, rr, th * 0.6, x, top, z, col, dome === "octa" ? 8 : 12);
  b.lathe([[rr * 1.1, 0], [rr * 1.15, h * 0.05], [rr * 0.85, h * 0.1], [rr * 0.3, h * 0.13], [0, h * 0.135]], x, top + th * 0.6, z, col, dome === "octa" ? 8 : 12);
  b.cyl(rr * 0.12, rr * 0.2, h * 0.04, x, top + th * 0.6 + h * 0.13, z, kal, 6, "metal");
}
/** South Indian gopuram: granite base, tapering painted storeys, barrel-vault crown with kalasas. Long axis along x. */
export function gopuram(b: MB, x: number, y: number, z: number, w: number, d: number, h: number, colors: Col[] | null, ry = 0, granite: Col = C.granite) {
  b.push(x, y, z, ry);
  const bh = h * 0.18; b.box(w, bh, d, 0, 0, 0, granite);
  b.arch(w * 0.18, bh * 0.85, 0, 0, d / 2 + 0.05, 0, "#4a4038"); b.arch(w * 0.18, bh * 0.85, 0, 0, -d / 2 - 0.05, PI, "#4a4038");
  const n = Math.max(5, Math.round(h / 6)), th = (h * 0.7) / n;
  for (let k = 0; k < n; k++) {
    const f = 1 - (k / n) * 0.62, fd = 1 - (k / n) * 0.45;
    const col = colors ? colors[k % colors.length] : "#e8e0cc";
    b.box(w * f, th * 0.82, d * fd, 0, bh + k * th, 0, col);
    b.box(w * f + 0.4, th * 0.18, d * fd + 0.4, 0, bh + k * th + th * 0.82, 0, colors ? colors[(k + 2) % colors.length] : "#d8cdb5");
    if (colors) for (let t = 0; t < 5; t++) b.box(w * f * 0.08, th * 0.55, 0.5, (t - 2) * w * f * 0.2, bh + k * th + 0.1, d * fd / 2 + 0.2, colors[(k + t + 1) % colors.length]);
  }
  const top = bh + n * th, tw = w * 0.38, td = d * 0.55 * 0.55;
  const v = new THREE.CylinderGeometry(td / 1.6, td / 1.6, tw, 10, 1, false, 0, PI); v.rotateZ(PI / 2); v.rotateX(-PI / 2); v.translate(0, top, 0); b.add(v, colors ? colors[1] : "#e8e0cc");
  for (let t = 0; t < 5; t++) { b.cyl(0.25, 0.5, h * 0.06, -tw / 2 + (t + 0.5) * (tw / 5), top + td / 1.6, 0, C.gold, 6, "metal"); }
  b.pop();
}

// MEENAKSHI AMMAN TEMPLE, Madurai: walled compound, four towering painted gopurams, golden vimanas, Golden Lotus tank
export function meenakshi(b: MB) {
  pad(b, 260, 230, "#b9ab90");
  b.box(240, 0.3, 210, 0, 0, 0, "#cdbf9f");
  const PAL = ["#d84a3a", "#2f7fc1", "#f2c230", "#3c9a4a", "#e07ab0", "#f08a30", "#7a4ab0", "#f5f0e0"];
  for (let k = 0; k < 4; k++) { b.push(0, 0, 0, (k * PI) / 2); const L = k % 2 ? 210 : 240, off = k % 2 ? 120 : 105; b.box(L, 7, 3, 0, 0, off, "#d8ccb0"); b.pop(); }
  gopuram(b, 0, 0, 105, 34, 22, 52, PAL, 0); // south (tallest, 52 m)
  gopuram(b, 0, 0, -105, 30, 20, 48, PAL, PI);
  gopuram(b, 120, 0, 10, 30, 20, 46, PAL, PI / 2);
  gopuram(b, -120, 0, -10, 30, 20, 46, PAL, -PI / 2);
  gopuram(b, 40, 0, 52, 18, 12, 30, PAL, 0); gopuram(b, -50, 0, -52, 18, 12, 30, PAL, PI);
  b.box(150, 6, 110, 0, 0, 0, "#d0c4a8");
  b.box(60, 0.8, 40, -45, 6, 25, "#c9bb98"); water(b, 40, 26, -45, 25, 6.9, "#3e8f9e"); b.box(6, 3, 6, -45, 6.5, 25, C.gold, "metal");
  vimana(b, 20, 6, -10, 16, 20, C.gold, 4, "round"); vimana(b, -12, 6, -22, 12, 15, C.gold, 3, "round");
}

// BRIHADEESWARAR, Thanjavur (1010): 66 m granite vimana with 13 tiers, octagonal capstone, mandapas, Nandi, gopurams
export function brihadeeswarar(b: MB) {
  pad(b, 240, 140, "#b9ae98");
  b.box(240, 0.3, 140, 0, 0, 0, "#c9bea8");
  for (let k = 0; k < 4; k++) { b.push(0, 0, 0, (k * PI) / 2); b.box(k % 2 ? 140 : 240, 5, 4, 0, 0, k % 2 ? 118 : 68, C.granite2); b.pop(); }
  const G = "#b29f84";
  b.push(-25, 0, 0);
  b.box(36, 2, 36, 0, 0, 0, G);
  b.box(30, 16, 30, 0, 2, 0, G);
  for (let k = 0; k < 13; k++) { const f = 1 - k / 15.5, w = 30 * f; b.box(w, 2.6, w, 0, 18 + k * 3.25, 0, k % 2 ? G : "#a99579"); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) b.box(w * 0.12, 1.2, w * 0.12, sx * w * 0.42, 18 + k * 3.25 + 2.6, sz * w * 0.42, G); }
  b.cyl(5.5, 6, 2.5, 0, 60.3, 0, G, 8);
  b.lathe([[7.6, 0], [7.8, 1.6], [6.4, 3.6], [3, 5.2], [0, 5.6]], 0, 62.8, 0, G, 8);
  b.cyl(0.4, 0.8, 2.6, 0, 68.4, 0, C.gold, 6, "metal");
  b.pop();
  b.box(46, 12, 22, 16, 0, 0, G); pidha(b, 16, 12, 0, 22, 6, G, 3);
  b.box(14, 9, 12, 52, 0, 0, G); b.box(16, 1.4, 14, 52, 9, 0, G); b.box(6, 3.5, 3.5, 52, 0.8, 0, "#6e665c"); // Nandi mandapa
  gopuram(b, 95, 0, 0, 22, 16, 30, null, -PI / 2, G); gopuram(b, 115, 0, 0, 26, 18, 36, null, -PI / 2, G);
}

// KONARK SUN TEMPLE (13th c.): chariot of Surya, 24 carved wheels, seven horses; jagamohana (pidha deul) of dark khondalite
function wheel(b: MB, x: number, y: number, z: number, r: number, ry: number) {
  b.push(x, y, z, ry);
  const t = new THREE.TorusGeometry(r, r * 0.12, 4, 16); b.add(t, "#4f4438");
  for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2; b.beam(0, 0, 0, Math.cos(a) * r, Math.sin(a) * r, 0, r * 0.1, "#5a4e40"); }
  b.cyl(r * 0.18, r * 0.18, r * 0.25, 0, 0, -r * 0.12, "#5a4e40", 8);
  b.pop();
}
export function konark(b: MB) {
  pad(b, 180, 130, "#b7a98a");
  b.box(180, 0.3, 130, 0, 0, 0, "#9fae6a");
  const K = C.khond, K2 = "#7a6a58";
  b.box(70, 4, 40, 0, 0, 0, K2);
  for (const sz of [-1, 1]) for (let k = 0; k < 12; k++) wheel(b, -30 + k * 5.4, 2.0, sz * 20.6, 1.9, 0);
  b.box(40, 16, 34, 8, 4, 0, K);
  b.faces4(() => { for (let k = -2; k <= 2; k++) b.box(3, 14, 0.6, k * 6, 4.5, 17.3, K2); }, 8, 0);
  pidha(b, 8, 20, 0, 36, 26, K, 6);
  for (const sz of [-1, 1]) b.box(30, 0.8, 0.5, 8, 22, sz * 17.4, "#8a7a64");
  b.box(26, 20, 28, -26, 4, 0, K2); b.ico(12, -26, 26, 0, K2, 1, 0.6, 1); // ruined main deul
  b.box(16, 12, 16, 50, 0, 0, K); pidha(b, 50, 12, 0, 16, 10, K, 4); // natya mandapa
  for (let k = 0; k < 7; k++) { const sz = (k - 3) * 4.6; b.box(6, 3.2, 2.2, 40, 4.5, sz, "#6a5c4c", undefined, 0); b.box(1.6, 3.2, 1.6, 43, 6.3, sz, "#6a5c4c"); for (const lx of [-2, 2]) b.box(0.8, 4.5, 0.8, 40 + lx, 0, sz, "#6a5c4c"); }
}

// SANCHI STUPA (3rd c. BCE): hemispherical anda, harmika, triple chhatra, vedika railing, four toranas
export function sanchi(b: MB) {
  pad(b, 110, 110, "#a99e7c");
  b.box(110, 0.3, 110, 0, 0, 0, "#9aa860");
  const S = "#c8b393";
  b.cyl(19.5, 19.8, 4.2, 0, 0, 0, "#b9a386", 28);
  b.cyl(19.6, 19.6, 1.2, 0, 4.2, 0, "#d2bfa0", 28, undefined, true);
  b.dome(18.3, 0, 4.2, 0, S, 28, undefined, 0.68);
  b.box(4.4, 2.2, 4.4, 0, 16.4, 0, "#b9a386"); b.box(4.8, 0.4, 4.8, 0, 18.6, 0, "#b9a386");
  b.cyl(0.25, 0.25, 4.4, 0, 16.4, 0, "#9e8a6e", 6);
  for (const [y, r] of [[19.6, 2.4], [20.6, 1.9], [21.5, 1.4]]) b.cyl(r, r, 0.3, 0, y, 0, "#b9a386", 10);
  for (let k = 0; k < 36; k++) { const a = (k / 36) * PI * 2; b.box(0.6, 3.2, 0.6, Math.cos(a) * 24, 0, Math.sin(a) * 24, "#d2bfa0"); }
  b.torus(24, 0.3, 0, 3.2, 0, "#d2bfa0", 36);
  b.torus(24, 0.25, 0, 1.6, 0, "#d2bfa0", 36);
  b.faces4(() => { b.box(0.8, 8.5, 0.8, -2.2, 0, 26, S); b.box(0.8, 8.5, 0.8, 2.2, 0, 26, S); for (const y of [6.2, 7.4, 8.5]) b.box(7.6, 0.6, 0.8, 0, y, 26, "#bba584"); });
}

// MYSORE PALACE (1912): Indo-Saracenic, grey granite, pink and gilded domes; outlined with ~100,000 bulbs at night
export function mysorePalace(b: MB) {
  pad(b, 200, 150, "#b6a98c");
  b.box(200, 0.3, 150, 0, 0, 0, "#b8ac90");
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(60, 0.5, 30, sx * 50, 0, 40 + sz * 0 + 10, C.lawn);
  const G = "#bdb5a7", P = "#d58a8a";
  b.box(100, 18, 30, 0, 0, 0, G);
  arcade(b, 13, 96, 1, 11, 15.05, "#6e665c");
  arcade(b, 15, 96, 12.5, 4.5, 15.05, "#7e766a");
  b.box(101, 1.2, 31, 0, 18, 0, "#d8d0c2");
  b.box(26, 30, 32, 0, 0, 1, G); b.arch(12, 16, 0, 0, 17.05, 0, "#6e665c");
  b.cyl(7, 7.5, 6, 0, 30, 0, G, 12); b.onion(9, 13, 0, 36, 0, C.gold, 14, "metal"); finial(b, 0, 49, 0, 3.2, C.gold);
  for (const sx of [-1, 1]) {
    b.cyl(4.5, 4.8, 28, sx * 16, 0, 14, G, 8); b.onion(5.4, 7.5, sx * 16, 28, 14, P, 12); finial(b, sx * 16, 35.5, 14, 1.8);
    b.cyl(5, 5.4, 24, sx * 50, 0, 14, G, 8); b.onion(6, 8, sx * 50, 24, 14, P, 12); finial(b, sx * 50, 32, 14, 1.8);
    for (const x of [30, 40]) chhatri(b, sx * x, 19.2, 10, 2.5, G, P, 6);
  }
  // bulb outlines (lamp material: faint by day, glowing at night)
  const L = "#ffd98a";
  for (let x = -49; x <= 49; x += 2.5) { b.sphere(0.85, x, 19.4, 15.6, L, 4, "lamp"); b.sphere(0.85, x, 12, 15.6, L, 4, "lamp"); }
  for (let y = 1; y < 30; y += 2.5) for (const sx of [-1, 1]) b.sphere(0.85, sx * 13, y, 17.4, L, 4, "lamp");
  for (let k = 0; k < 18; k++) { const a = (k / 18) * PI * 2; b.sphere(0.85, Math.cos(a) * 7.8, 36.2, Math.sin(a) * 7.8, L, 4, "lamp"); }
}

// GOL GUMBAZ, Vijayapura (1656): dark basalt cube, seven-storey octagonal corner towers, one of the largest domes (44 m)
export function golGumbaz(b: MB) {
  pad(b, 140, 140, "#a0957c");
  b.box(140, 0.3, 140, 0, 0, 0, C.lawn);
  b.box(10, 0.4, 70, 0, 0, 45, C.path);
  const D = "#8b8274", L = "#b9b2a5";
  b.box(48, 1.5, 48, 0, 0, 0, "#9d9585");
  b.box(47.5, 30, 47.5, 0, 1.5, 0, D);
  b.faces4(() => { b.arch(16, 22, 0, 2, 23.8, 0, "#5c554b"); b.arch(13, 19, 0, 2, 23.85, 0, "#3e3a34"); for (const sx of [-1, 1]) b.arch(5, 9, sx * 14, 4, 23.8, 0, "#5c554b"); arcade(b, 13, 40, 28.5, 2.4, 23.8, "#5c554b"); });
  b.box(49, 1.4, 49, 0, 31.5, 0, "#a69e8f");
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 24, z = sz * 24;
    b.cyl(3.8, 4.2, 34, x, 0, z, D, 8);
    for (let k = 1; k < 7; k++) { b.cyl(4.5, 4.5, 0.5, x, k * 4.8, z, "#a69e8f", 8); }
    b.cyl(4.2, 4.2, 0.8, x, 34, z, "#a69e8f", 8); b.dome(3.6, x, 34.8, z, L, 10, undefined, 1.2); b.cone(0.3, 2, x, 39, z, L, 6);
  }
  b.cyl(21, 21.5, 3.5, 0, 32.9, 0, "#9d9585", 24);
  b.lathe([[21, 0], [21.2, 4], [20, 9], [17, 14], [12, 17.4], [6, 19.2], [0, 19.6]], 0, 36.4, 0, L, 28);
  b.cyl(0.8, 1.2, 2, 0, 55.8, 0, L, 8);
}

// HAMPI (14-16th c.): granite boulder landscape on the Tungabhadra, Virupaksha gopuram, ruined pavilions, stone chariot
export function hampi(b: MB) {
  pad(b, 260, 220, "#a88f70");
  b.box(260, 0.3, 220, 0, 0, 0, "#9a9a62");
  water(b, 260, 26, 0, -90, 0.5, "#4f8ea0");
  const R = rng(19), BO = ["#b98e6c", "#a57d60", "#c6a07c", "#9a7458", "#b08a6a"];
  for (let k = 0; k < 90; k++) {
    const x = (R() - 0.5) * 250, z = (R() - 0.5) * 200; if (Math.abs(x) < 40 && Math.abs(z) < 40) continue; if (z < -70) continue;
    const s = 4 + R() * 9; b.ico(s, x, s * 0.5, z, BO[k % 5], 1 + R() * 0.4, 0.75 + R() * 0.3, 1 + R() * 0.4, undefined, R() * 6);
    if (R() < 0.35) b.ico(s * 0.6, x + s * 0.3, s * 1.3, z - s * 0.2, BO[(k + 2) % 5], 1, 0.8, 1, undefined, R() * 6);
  }
  gopuram(b, 0, 0, -20, 30, 20, 50, ["#efe7d6", "#e8dfcc", "#f4ede0"], 0, "#b9a98e");
  b.box(30, 6, 40, 0, 0, 10, "#b9a98e"); vimana(b, 0, 6, 15, 10, 14, "#ede4d0", 3);
  for (let k = 0; k < 18; k++) { const x = -60 + (k % 9) * 8, z = 40 + Math.floor(k / 9) * 10; b.box(1.1, 6, 1.1, x, 0, z, "#a9967c"); }
  b.box(72, 1, 14, -28, 6, 45, "#a9967c");
  b.push(55, 0, 40); b.box(6, 5, 8, 0, 0.6, 0, "#9d8c74"); pidha(b, 0, 5.6, 0, 5, 5, "#9d8c74", 3); for (const sz of [-1, 1]) for (const sx of [-1, 1]) wheel(b, sx * 2, 1.2, sz * 4.3, 1.2, 0); b.pop();
}

// KHAJURAHO (c. 1030): Kandariya Mahadeva - rising cluster of shikharas on a high platform, buff sandstone
export function khajuraho(b: MB) {
  pad(b, 160, 120, "#a99c78");
  b.box(160, 0.3, 120, 0, 0, 0, C.lawn);
  const S = "#d3a979", S2 = "#c49a6c";
  const temple = (x: number, z: number, s: number) => {
    b.box(50 * s, 4 * s, 22 * s, x, 0, z, S2);
    pidha(b, x + 18 * s, 4 * s, z, 9 * s, 9 * s, S, 4);
    pidha(b, x + 9 * s, 4 * s, z, 12 * s, 13 * s, S, 5);
    for (const [dx, dz, r, h] of [[-6, 0, 6.5, 26], [-12, 0, 8.5, 30], [-12, 6.5, 3.8, 16], [-12, -6.5, 3.8, 16], [-17, 0, 4.2, 18], [-8, 5.8, 3.4, 13], [-8, -5.8, 3.4, 13], [-16, 5, 3, 11], [-16, -5, 3, 11]] as [number, number, number, number][])
      shikhara(b, x + dx * s, 4 * s, z + dz * s, r * s, h * s, S, S2);
  };
  temple(-30, -20, 1.1); temple(35, 25, 0.8); temple(-30, 40, 0.65);
  for (let k = 0; k < 10; k++) tree(b, -70 + k * 15, -55, 4.5);
}

/** generic north-Indian temple (Somnath, Kedarnath, Jagannath, Mahabodhi variants) */
export function nagaraTemple(b: MB, o: { col: Col; band?: Col; h: number; base?: Col; flag?: boolean; ground?: Col; sea?: boolean; mahabodhi?: boolean }) {
  const h = o.h, s = h / 50;
  pad(b, 110 * s + 40, 90 * s + 40, o.ground ?? "#b6aa8e");
  if (o.sea) water(b, 80, 140 * s + 40, 70 * s + 40, 0, -0.2);
  b.box(60 * s, 3 * s, 30 * s, 0, 0, 0, o.base ?? o.col);
  if (o.mahabodhi) {
    b.box(15 * s, 8 * s, 15 * s, -10 * s, 3 * s, 0, o.col);
    const g = new THREE.CylinderGeometry(2.5 * s, 7 * s, 42 * s, 4, 1); g.rotateY(PI / 4); g.translate(-10 * s, 11 * s + 21 * s, 0); b.add(g, o.col);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const gg = new THREE.CylinderGeometry(0.8 * s, 2.4 * s, 14 * s, 4, 1); gg.rotateY(PI / 4); gg.translate(-10 * s + sx * 6 * s, 11 * s + 7 * s, sz * 6 * s); b.add(gg, o.col); }
    b.cyl(2 * s, 2.5 * s, 2 * s, -10 * s, 53 * s, 0, C.gold, 8, "metal");
  } else {
    shikhara(b, -10 * s, 3 * s, 0, 11 * s, 44 * s, o.col, o.band);
    for (const sz of [-1, 1]) shikhara(b, -10 * s, 3 * s, sz * 10 * s, 4 * s, 18 * s, o.col, o.band);
  }
  b.box(18 * s, 10 * s, 18 * s, 10 * s, 3 * s, 0, o.col); pidha(b, 10 * s, 13 * s, 0, 18 * s, 14 * s, o.col, 5);
  b.box(10 * s, 6 * s, 12 * s, 24 * s, 3 * s, 0, o.col); pidha(b, 24 * s, 9 * s, 0, 10 * s, 8 * s, o.col, 3);
  if (o.flag !== false) { b.cyl(0.15 * s + 0.1, 0.15 * s + 0.1, 12 * s, -10 * s, 3 * s + 51 * s, 0, "#8a7a60", 5); b.box(0.15, 3 * s, 6 * s, -10 * s, 3 * s + 59 * s, 3 * s, "#e8742a"); }
}
/** generic Dravida temple: compound wall, gopurams, granite vimana */
export function dravidaTemple(b: MB, o: { painted?: boolean; h?: number; sea?: boolean; col?: Col }) {
  const h = o.h ?? 40, s = h / 40;
  pad(b, 160 * s, 130 * s, "#b9ae98");
  if (o.sea) water(b, 80, 160 * s, 110 * s, 0, -0.2);
  const G = o.col ?? C.granite;
  for (let k = 0; k < 4; k++) { b.push(0, 0, 0, (k * PI) / 2); b.box(k % 2 ? 110 * s : 140 * s, 4 * s, 2.5 * s, 0, 0, k % 2 ? 70 * s : 55 * s, C.granite2); b.pop(); }
  const PAL = o.painted ? ["#d84a3a", "#2f7fc1", "#f2c230", "#3c9a4a", "#e07ab0", "#f5f0e0"] : null;
  gopuram(b, 0, 0, 55 * s, 26 * s, 16 * s, h, PAL, 0, G);
  gopuram(b, 70 * s, 0, 0, 20 * s, 13 * s, h * 0.75, PAL, PI / 2, G);
  vimana(b, -10 * s, 0, -10 * s, 22 * s, h * 0.7, G, 4);
  b.box(30 * s, 7 * s, 18 * s, 15 * s, 0, -10 * s, G);
}
/** generic fort on a hill: curtain walls with round bastions, gate, palace blocks inside */
export function hillFort(b: MB, o: { wall: Col; palace: Col; dome?: Col; hill?: number; w?: number; d?: number; rock?: Col; extra?: (b: MB, top: number) => void }) {
  const W = o.w ?? 150, D = o.d ?? 110, H = o.hill ?? 30;
  pad(b, W + 70, D + 70, o.rock ?? "#9a8a6a");
  if (H > 0) b.lathe([[W * 0.78, 0], [W * 0.7, H * 0.4], [W * 0.6, H * 0.85], [W * 0.55, H]], 0, 0, 0, o.rock ?? "#9a8a6a", 9);
  const pts: [number, number][] = [];
  for (let k = 0; k < 9; k++) { const a = (k / 9) * PI * 2 + 0.2; pts.push([Math.cos(a) * W * 0.5 * (0.85 + 0.15 * Math.sin(k * 2.1)), Math.sin(a) * D * 0.5 * (0.85 + 0.15 * Math.cos(k * 1.7))]); }
  for (let k = 0; k < pts.length; k++) {
    const [x1, z1] = pts[k], [x2, z2] = pts[(k + 1) % pts.length];
    const L = Math.hypot(x2 - x1, z2 - z1), a = Math.atan2(x2 - x1, z2 - z1);
    b.push((x1 + x2) / 2, H, (z1 + z2) / 2, a); b.box(4.5, 12, L, 0, -2, 0, o.wall); for (let t = -L / 2 + 2; t < L / 2 - 1; t += 3.5) b.box(4.6, 1.4, 1.5, 0, 10, t, o.wall); b.pop();
    b.cyl(5, 6, 15, x1, H - 2, z1, o.wall, 10);
  }
  b.box(36, 18, 26, -8, H, -6, o.palace); b.box(37, 1, 27, -8, H + 18, -6, "#efe6d6");
  for (const sx of [-1, 1]) chhatri(b, -8 + sx * 14, H + 18, -6, 3, o.palace, o.dome ?? o.palace);
  b.box(24, 12, 18, 22, H, 12, o.palace);
  if (o.extra) o.extra(b, H);
}
/** generic Indo-Islamic mosque */
export function mosque(b: MB, o: { body: Col; dome: Col; size?: number }) {
  const s = o.size ?? 1;
  pad(b, 110 * s, 90 * s, "#b7a78a");
  b.box(70 * s, 14 * s, 24 * s, 0, 0, -10 * s, o.body);
  arcade(b, 7, 64 * s, 0.5, 10 * s, 2.05 * s, "#5a4a3a");
  for (const k of [-1, 0, 1]) { b.cyl(6 * s, 6 * s, 3 * s, k * 22 * s, 14 * s, -10 * s, o.body, 12); b.dome(7 * s, k * 22 * s, 17 * s, -10 * s, o.dome, 14, undefined, 1.1); }
  for (const sx of [-1, 1]) minaret(b, sx * 37 * s, 0, 2 * s, 2.4 * s, 34 * s, o.body, o.dome);
  b.box(70 * s, 0.4, 40 * s, 0, 0, 22 * s, "#d8cbb0");
}
/** rock-cut caves in a basalt scarp */
/** ELEPHANTA: wooded basalt island in Mumbai harbour, rock-cut cave temple mouths, jetty */
export function elephantaIsland(b: MB) {
  b.cyl(100, 103, 2.5, 0, -2.8, 0, "#2f7898", 28, "water"); // harbour water around the island (thin, so no drum wall)
  b.lathe([[80, -1], [74, 6], [62, 22], [44, 38], [22, 48], [0, 50]], 0, 0, 0, "#5f7a3c", 14);
  b.lathe([[82, -1.5], [79, 2], [76, 5]], 0, 0, 0, "#7a6a58", 14); // rocky shore
  const R = rng(23); for (let k = 0; k < 30; k++) { const a = R() * PI * 2, d = 10 + R() * 55; const y = 50 * (1 - Math.pow(d / 80, 1.6)); tree(b, Math.cos(a) * d, Math.sin(a) * d, 5 + R() * 3, k % 2 ? "#2f6a2c" : "#3f7a34", Math.max(0, y - 1)); }
  b.push(0, 0, 0, 0.5); // great cave (Cave 1) cut into a scarp facing the landing
  b.box(40, 26, 14, 0, 6, 40, "#6a5e50");
  b.box(26, 9, 0.6, 0, 7, 47.1, "#221d18"); for (let k = -2; k <= 2; k++) b.box(2.2, 9, 1.2, k * 5.5, 7, 47.4, "#8a7c6c");
  b.box(16, 7, 0.6, 15, 6.5, 45, "#2a241e");
  b.box(6, 2, 50, 0, 0, 72, "#9a8c78"); // jetty
  b.pop();
}
export function caves(b: MB, o: { n?: number; col?: Col; kailasa?: boolean } = {}) {
  // horseshoe basalt scarp (one continuous curved cliff) with rock-cut cave mouths along its face
  const col = o.col ?? "#6f6355";
  pad(b, 220, 160, "#8a8a5c");
  const n = o.n ?? 12, R0 = 70, arc = 2.4;
  b.lathe([[R0 + 40, 0], [R0 + 40, 28], [R0 + 10, 34], [R0, 32], [R0, 0]], 0, 0, 30, col, 24, undefined, PI - arc / 2, arc);
  b.lathe([[R0 + 40, 34.5], [R0, 34.5]], 0, -0.5, 30, "#6f8a48", 24, undefined, PI - arc / 2, arc);
  for (let k = 0; k < n; k++) {
    const a = PI - arc / 2 + ((k + 0.5) / n) * arc;
    const x = Math.sin(a) * (R0 - 0.3), z = 30 + Math.cos(a) * (R0 - 0.3);
    b.push(x, 0, z, a + PI);
    b.box(8, 9, 0.6, 0, 1.5, 0, "#2c2620"); for (const sx of [-1, 1]) b.box(1.2, 9, 1, sx * 2.5, 1.5, 0.3, "#8a7c6c");
    if (k % 3 === 0) b.arch(6, 9, 0, 11, 0.4, 0, "#2c2620", true);
    b.pop();
  }
  water(b, 120, 10, 0, 50, 0.3, "#4c8a8a");
  if (o.kailasa) { b.box(60, 2, 40, 0, 0, 0, "#5f5448"); vimana(b, -8, 2, 0, 16, 28, "#8a7a68", 4); b.box(22, 9, 18, 14, 2, 0, "#8a7a68"); pidha(b, 14, 11, 0, 16, 8, "#8a7a68", 3); }
}
/** dome-on-cube / colonial / misc generic building used for small monuments */
export function smallPalace(b: MB, o: { body: Col; dome?: Col; roof?: Col; w?: number; h?: number }) {
  const w = o.w ?? 50, h = o.h ?? 18;
  pad(b, w * 2, w * 1.6, C.lawn);
  b.box(w, h, w * 0.6, 0, 0, 0, o.body);
  arcade(b, 7, w * 0.9, 1, h * 0.55, w * 0.3 + 0.05, "#5f5145");
  if (o.dome) { b.cyl(w * 0.14, w * 0.15, h * 0.2, 0, h, 0, o.body, 12); b.onion(w * 0.17, w * 0.24, 0, h * 1.2, 0, o.dome, 14); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) chhatri(b, sx * w * 0.42, h, sz * w * 0.24, w * 0.05, o.body, o.dome ?? o.body);
}
