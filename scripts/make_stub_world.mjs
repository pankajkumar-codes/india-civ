// Generates data/world.stub.json: a rough synthetic India-shaped hex grid in the WorldFile format.
// Dev-only stand-in until the geo pipeline writes data/world.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const COS22 = Math.cos((22 * Math.PI) / 180);
const project = (lon, lat) => [(lon - 82.5) * 111.32 * COS22, -(lat - 22) * 110.57];
const unproject = (x, y) => [x / (111.32 * COS22) + 82.5, -y / 110.57 + 22];

const R = 8, W = Math.sqrt(3) * R;
const [x0, y0] = project(66, 38), [x1, y1] = project(99, 5);
const cols = Math.ceil((x1 - x0) / W) + 1, rows = Math.ceil((y1 - y0) / (1.5 * R)) + 1;
const N = cols * rows;

const INDIA = [[68.5,23.6],[69.6,24.3],[70.8,25.2],[70.2,26.5],[69.5,27.0],[70.6,28.0],[72.2,28.9],[73.4,29.9],[74.6,31.0],[74.6,32.5],[74.0,33.5],[73.8,34.5],[74.5,35.0],[75.8,36.0],[77.0,35.6],[78.0,35.4],[79.5,34.8],[79.4,32.5],[78.8,31.5],[80.2,30.4],[81.0,30.1],[80.1,28.8],[81.5,27.9],[83.3,27.3],[84.6,27.2],[85.9,26.6],[88.1,26.4],[88.0,27.2],[88.2,28.1],[88.9,27.3],[89.8,26.7],[91.5,26.8],[92.1,26.9],[91.6,27.8],[92.6,27.9],[94.0,28.9],[95.5,29.3],[96.6,29.0],[97.4,28.2],[96.2,27.3],[95.2,26.6],[94.6,25.3],[94.1,23.9],[93.3,23.0],[93.1,22.1],[92.6,21.9],[92.3,23.6],[91.7,22.9],[91.2,23.6],[91.6,24.1],[92.2,24.3],[92.4,25.1],[90.0,25.2],[89.8,25.9],[89.0,26.2],[88.4,25.9],[88.0,25.4],[88.5,24.8],[88.7,24.2],[88.9,23.0],[89.0,22.0],[88.9,21.6],[87.0,21.4],[86.8,20.6],[85.4,19.6],[84.6,19.0],[83.4,18.0],[82.3,16.6],[81.3,16.3],[80.3,15.4],[80.1,13.5],[79.9,12.0],[79.8,10.3],[79.2,10.2],[78.9,9.2],[78.1,8.8],[77.5,8.1],[76.6,8.9],[76.2,10.0],[75.8,11.3],[75.1,12.6],[74.6,13.9],[74.1,15.0],[73.6,16.3],[73.0,18.5],[72.8,19.5],[72.7,21.1],[72.5,21.9],[71.4,20.8],[70.1,21.3],[69.0,22.3],[70.0,22.9],[68.6,23.3]];
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function hash(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const s = (t) => t * t * (3 - 2 * t);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy);
}
const fbm = (x, y) => 0.5 * vnoise(x, y) + 0.3 * vnoise(x * 2.1, y * 2.1) + 0.2 * vnoise(x * 4.3, y * 4.3);
function distToLine(p, line) {
  let best = 1e9;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1];
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy));
  }
  return best;
}
const HIMA = [[73.5,34.5],[76,33],[78.5,31],[81,29.8],[84,28.3],[87,27.8],[89,27.6],[92,27.8],[95,28.6],[97,28.3]];
const WGHATS = [[73.6,21],[73.8,17],[74.5,14],[75.8,11.5],[77.2,9.5]];
const EGHATS = [[78,13],[80,16],[82.5,18.5],[85,20.5]];
const ARAVALLI = [[72.6,24.5],[74.5,26],[76.5,28.4]];
const NEHILLS = [[90.3,25.5],[92,25.3],[93.5,25.2],[94.5,26.5],[93.2,23.5],[92.8,22.5]];
const himaY = (lon) => { for (let i = 0; i < HIMA.length - 1; i++) if (lon >= HIMA[i][0] && lon <= HIMA[i + 1][0]) { const t = (lon - HIMA[i][0]) / (HIMA[i + 1][0] - HIMA[i][0]); return HIMA[i][1] + t * (HIMA[i + 1][1] - HIMA[i][1]); } return lon < 73.5 ? 34.5 : 28.3; };

const STATES = [["JK","Jammu and Kashmir",75,33.8],["LA","Ladakh",77.5,34.2],["HP","Himachal Pradesh",77.2,31.9],["PB","Punjab",75.4,30.8],["HR","Haryana",76.3,29.2],["DL","Delhi",77.1,28.6],["RJ","Rajasthan",73.8,26.6],["UK","Uttarakhand",79.2,30.1],["UP","Uttar Pradesh",80.9,26.9],["BR","Bihar",85.6,25.7],["WB","West Bengal",87.9,23.3],["SK","Sikkim",88.5,27.5],["AS","Assam",92.8,26.2],["AR","Arunachal Pradesh",94.5,28],["NL","Nagaland",94.3,26.1],["MN","Manipur",93.9,24.7],["MZ","Mizoram",92.8,23.3],["TR","Tripura",91.7,23.8],["ML","Meghalaya",91.3,25.5],["JH","Jharkhand",85.3,23.6],["OD","Odisha",84.5,20.5],["CG","Chhattisgarh",82,21.3],["MP","Madhya Pradesh",78.3,23.5],["GJ","Gujarat",71.6,22.7],["MH","Maharashtra",75.7,19.4],["TG","Telangana",79,17.9],["AP","Andhra Pradesh",80.2,15.5],["KA","Karnataka",76.1,14.6],["GA","Goa",74.1,15.4],["KL","Kerala",76.4,10.3],["TN","Tamil Nadu",78.5,11.1],["AN","Andaman and Nicobar Islands",92.7,11.7]];

const terrain = new Uint8Array(N), elev = new Int16Array(N), state = new Uint8Array(N), river = new Uint8Array(N);
const T = { Ocean:0, Coast:1, Lake:2, Grassland:3, Plains:4, Farmland:5, Desert:6, SaltFlat:7, Scrub:8, Forest:9, Jungle:10, Mangrove:11, Marsh:12, Hills:13, Mountains:14, Snow:15, ColdDesert:16, Beach:17, OutsideLand:18 };
const land = new Uint8Array(N);
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const i = r * cols + c;
  const x = x0 + W * (c + 0.5 * (r & 1)), y = y0 + 1.5 * R * r;
  const [lon, lat] = unproject(x, y);
  const nn = (fbm(lon * 1.3, lat * 1.3) - 0.5) * 0.35;
  const andaman = ((lon - 92.75) / 0.25) ** 2 + ((lat - 12.2) / 1.4) ** 2 < 1 || ((lon - 93.6) / 0.2) ** 2 + ((lat - 7.5) / 0.6) ** 2 < 1;
  const india = inPoly([lon + nn * 0.4, lat + nn * 0.4], INDIA) || andaman;
  let outside = false;
  if (!india) {
    if (lat > 30) outside = true;
    else if (lon < 68.3 && lat >= 24.7 + nn) outside = true;
    else if (lon >= 68.3 && lon < 69 && lat >= 23.9 + nn) outside = true;
    else if (lon >= 69 && lon < 88 && lat > 23.6) outside = true;
    else if (lon >= 88 && lon < 92.5 && lat > 21.9 + nn) outside = true;
    else if (lon >= 92.3 && lat > 20.5 - (lon - 92.3) * 2.5 + nn) outside = true;
    else if (((lon - 80.7) / 1.05) ** 2 + ((lat - 7.8) / 1.95) ** 2 < 1) outside = true;
  }
  land[i] = india ? 1 : outside ? 2 : 0;
  // elevation
  const n = fbm(lon * 2, lat * 2), hy = himaY(lon);
  let e = 0;
  if (land[i]) {
    e = 150 + n * 250;
    const dh = lat - hy; // >0 north of arc
    if (dh > 0) e = 4200 + n * 1800 + Math.min(dh, 1) * 400;
    else if (dh > -1.8) e = Math.max(e, 5600 * Math.exp(-((dh) ** 2) / 0.35) + n * 900);
    if (lat < 22 && lon > 74) e += 350;
    e += 1100 * Math.exp(-(distToLine([lon, lat], WGHATS) ** 2) / 0.12) * (0.6 + n);
    e += 700 * Math.exp(-(distToLine([lon, lat], EGHATS) ** 2) / 0.15) * (0.5 + n);
    e += 600 * Math.exp(-(distToLine([lon, lat], ARAVALLI) ** 2) / 0.1) * (0.5 + n);
    e += 1500 * Math.exp(-(distToLine([lon, lat], NEHILLS) ** 2) / 0.2) * (0.5 + n);
    if (lat > 24 && lat < hy - 0.8 && lon > 74 && lon < 89) e = Math.min(e, 80 + n * 200);
    if (andaman) e = 100 + n * 500;
  } else e = -50 - n * 3000;
  elev[i] = Math.round(e);
}
// terrain
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const i = r * cols + c;
  const x = x0 + W * (c + 0.5 * (r & 1)), y = y0 + 1.5 * R * r;
  const [lon, lat] = unproject(x, y);
  const e = elev[i], n = fbm(lon * 3 + 9, lat * 3 + 4), h = hash(c, r);
  if (!land[i]) { terrain[i] = T.Ocean; continue; }
  if (land[i] === 2) { terrain[i] = T.OutsideLand; continue; }
  let t = T.Plains;
  if (e > 5200) t = T.Snow;
  else if (e > 3000 && lon < 80 && lat > 32 && n < 0.55) t = T.ColdDesert;
  else if (e > 2200) t = T.Mountains;
  else if (e > 850) t = n > 0.5 && lon > 89 ? T.Jungle : n > 0.6 ? T.Forest : T.Hills;
  else if (lon > 69 && lon < 71.5 && lat > 23.3 && lat < 24.3) t = T.SaltFlat;
  else if (lon < 73.6 && lat > 24.2 && lat < 29.5 + n * 0.3) t = n > 0.62 ? T.Scrub : T.Desert;
  else if (lon > 88 && lon < 89.2 && lat > 21.4 && lat < 22.4) t = T.Mangrove;
  else if (lon > 89.7) t = n > 0.45 ? T.Jungle : n > 0.35 ? T.Forest : T.Farmland;
  else if (lat > 24.5 && lat < 31 && lon > 74 && lon < 89) t = n > 0.7 ? T.Grassland : n < 0.2 ? T.Marsh : T.Farmland;
  else if (lat < 13 && lon < 77.3 && lon > 74.8) t = n > 0.4 ? T.Jungle : T.Farmland;
  else if (lon > 79 && lon < 85.5 && lat > 18.5 && lat < 24.2) t = n > 0.45 ? T.Forest : n > 0.3 ? T.Hills : T.Plains;
  else if (lon > 74.5 && lon < 78.5 && lat > 14 && lat < 19.5) t = n > 0.6 ? T.Scrub : n > 0.4 ? T.Plains : T.Farmland;
  else t = n > 0.66 ? T.Forest : n > 0.45 ? T.Grassland : n > 0.3 ? T.Farmland : T.Plains;
  terrain[i] = t;
}
const nb = (c, r) => (r & 1) ? [[c+1,r],[c+1,r-1],[c,r-1],[c-1,r],[c,r+1],[c+1,r+1]] : [[c+1,r],[c,r-1],[c-1,r-1],[c-1,r],[c-1,r+1],[c,r+1]];
// coast + beaches
const dist = new Uint8Array(N).fill(255);
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (land[r * cols + c]) dist[r * cols + c] = 0;
for (let pass = 1; pass <= 2; pass++) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const i = r * cols + c; if (dist[i] !== 255) continue;
  for (const [nc, nr] of nb(c, r)) if (nc >= 0 && nr >= 0 && nc < cols && nr < rows && dist[nr * cols + nc] === pass - 1) { dist[i] = pass; break; }
}
for (let i = 0; i < N; i++) if (terrain[i] === T.Ocean && dist[i] <= 2) terrain[i] = T.Coast;
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const i = r * cols + c; if (land[i] !== 1) continue;
  const [lon, lat] = unproject(x0 + W * (c + 0.5 * (r & 1)), y0 + 1.5 * R * r);
  const touchesSea = nb(c, r).some(([nc, nr]) => nc >= 0 && nr >= 0 && nc < cols && nr < rows && !land[nr * cols + nc]);
  if (touchesSea && lat < 20 && hash(c * 7, r * 3) < 0.35 && terrain[i] !== T.Mangrove) terrain[i] = T.Beach;
  // Chilika lake
  if (((lon - 85.35) / 0.25) ** 2 + ((lat - 19.72) / 0.2) ** 2 < 1) terrain[i] = T.Lake;
}
// states (Voronoi of seeds), Andaman only gets AN
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const i = r * cols + c; if (land[i] !== 1) continue;
  const [lon, lat] = unproject(x0 + W * (c + 0.5 * (r & 1)), y0 + 1.5 * R * r);
  let best = 0, bd = 1e9;
  STATES.forEach((s, k) => { const w = s[0] === "DL" ? 3 : 1; const d = Math.hypot((lon - s[2]) * 0.93, lat - s[3]) * w; if (d < bd) { bd = d; best = k; } });
  if (lon > 92.3 && lat < 14) best = STATES.length - 1;
  state[i] = best + 1;
}
const RIVERS = [
  ["Ganga",3,[[78.9,30.9],[78.2,29.9],[78.6,28.5],[79.9,27.0],[81.9,25.4],[83.0,25.3],[85.1,25.6],[87.3,25.2],[88.1,24.4],[88.3,22.5],[88.1,21.7]]],
  ["Yamuna",2,[[78.4,31.0],[77.3,30.0],[77.2,28.6],[78.0,27.2],[79.4,26.3],[81.9,25.4]]],
  ["Brahmaputra",3,[[95.4,28.0],[94.5,27.4],[93.0,26.8],[91.7,26.2],[90.0,26.0],[89.7,25.3]]],
  ["Indus",2,[[79.5,32.6],[77.6,34.1],[75.5,35.5],[73.5,35.2]]],
  ["Narmada",2,[[81.7,22.7],[80.0,23.1],[78.0,22.6],[76.0,22.2],[73.5,21.8],[72.7,21.6]]],
  ["Godavari",3,[[73.6,19.9],[75.5,19.4],[77.5,18.9],[79.9,18.6],[81.0,17.6],[81.8,16.6],[82.3,16.5]]],
  ["Krishna",2,[[73.7,17.9],[74.6,16.6],[76.5,16.2],[78.3,16.0],[80.0,16.6],[81.0,15.9]]],
  ["Kaveri",2,[[75.6,12.4],[76.7,12.3],[77.7,11.9],[78.7,10.9],[79.8,11.1]]],
  ["Mahanadi",2,[[81.9,20.2],[83.0,21.5],[84.0,21.3],[85.0,20.4],[86.6,20.3]]],
];
const rivers = RIVERS.map(([name, size, pts]) => ({ name, size, points: pts.map(([lo, la]) => project(lo, la).map((v) => Math.round(v * 10) / 10)) }));
for (const rv of rivers) for (let k = 0; k < rv.points.length - 1; k++) {
  const [ax, ay] = rv.points[k], [bx, by] = rv.points[k + 1], steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 4);
  for (let s = 0; s <= steps; s++) {
    const x = ax + ((bx - ax) * s) / steps, y = ay + ((by - ay) * s) / steps;
    const r = Math.round((y - y0) / (1.5 * R)), c = Math.round((x - x0) / W - 0.5 * (r & 1));
    if (r >= 0 && r < rows && c >= 0 && c < cols) river[r * cols + c] = Math.max(river[r * cols + c], rv.size);
  }
}
const b64 = (ta) => Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength).toString("base64");
const world = {
  meta: { hexR: R, cols, rows, originX: x0, originY: y0, bboxLonLat: [66, 5, 99, 38], generated: new Date().toISOString(), sources: ["synthetic stub (scripts/make_stub_world.mjs)"] },
  terrain: b64(terrain), elevation: b64(elev), state: b64(state), river: b64(river),
  states: STATES.map(([id, name]) => ({ id, name })), rivers,
  borders: [{ kind: "international", points: INDIA.map(([lo, la]) => project(lo, la)) }],
};
fs.mkdirSync(path.join(root, "data"), { recursive: true });
fs.writeFileSync(path.join(root, "data/world.stub.json"), JSON.stringify(world));
console.log(`wrote data/world.stub.json ${cols}x${rows}=${N} cells`);
