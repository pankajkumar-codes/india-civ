// Landmark model table (no runtime deps beyond three + model builders, so it can be measured offline).
import type { Wonder } from "../core/types";
import type { MB } from "./mb";
import * as M from "./models";
import * as M2 from "./models2";

export type Icon = "dome" | "temple" | "fort" | "tower" | "arch" | "tree" | "falls" | "peak" | "lake" | "cave";
export const ICONS: Icon[] = ["dome", "temple", "fort", "tower", "arch", "tree", "falls", "peak", "lake", "cave"];
export const ICON_BG: Record<Icon, string> = { dome: "#f2efe6", temple: "#f0b44a", fort: "#c4573a", tower: "#c98a5a", arch: "#d9bf91", tree: "#4f9a3c", falls: "#4aa3d0", peak: "#e8eef4", lake: "#3a86c0", cave: "#8a7560" };

/** bank: the model is built with its own riverfront on its north side (the river ribbon is laid along that edge) */
export interface Def { build: (b: MB) => void; icon: Icon; pri?: number; bank?: boolean }
const D = (build: (b: MB) => void, icon: Icon, pri = 1): Def => ({ build, icon, pri });
const C = M.C;
export const TABLE: Record<string, Def> = {
  "taj-mahal": { ...D(M.tajMahal, "dome", 10), bank: true },
  "red-fort": D(M.redFort, "fort", 6),
  "qutub-minar": D(M.qutubMinar, "tower", 8),
  "humayuns-tomb": D((b) => M.mughalTomb(b, {}), "dome", 5),
  "lotus-temple": D(M.lotusTemple, "temple", 5),
  "india-gate": D(M.indiaGate, "arch", 7),
  hampi: D(M.hampi, "temple", 4),
  konark: D(M.konark, "temple", 5),
  khajuraho: D(M.khajuraho, "temple", 5),
  ajanta: D((b) => M.caves(b, { n: 14 }), "cave"),
  ellora: D((b) => M.caves(b, { n: 9, kailasa: true }), "cave"),
  "golden-temple": D(M.goldenTemple, "temple", 9),
  meenakshi: D(M.meenakshi, "temple", 6),
  brihadeeswarar: D(M.brihadeeswarar, "temple", 6),
  sanchi: D(M.sanchi, "dome", 5),
  mahabodhi: D((b) => M.nagaraTemple(b, { col: "#b9a887", h: 55, mahabodhi: true }), "temple", 4),
  nalanda: D(M2.ruinsBrick, "cave"),
  "jaisalmer-fort": D((b) => M.hillFort(b, { wall: "#d9b26a", palace: "#e0bd78", hill: 30, rock: "#b8995e" }), "fort", 3),
  "amber-fort": D((b) => M.hillFort(b, { wall: "#d8b48a", palace: "#e6c49a", dome: "#efe4cf", hill: 40, extra: (bb) => M.water(bb, 80, 40, 0, 95, 0.5) }), "fort", 3),
  "chittorgarh-fort": D((b) => M.hillFort(b, { wall: "#a89a80", palace: "#b8a888", hill: 35, w: 220, d: 90, extra: (bb, t) => { for (let k = 0; k < 9; k++) bb.box(10 - k * 0.5, 4, 10 - k * 0.5, 50, t + k * 4, 0, k % 2 ? "#c8b898" : "#b8a888"); bb.dome(3, 50, t + 36, 0, "#c8b898"); } }), "fort", 3),
  kumbhalgarh: D((b) => M.hillFort(b, { wall: "#b9a686", palace: "#c9b896", hill: 45, w: 200, d: 150 }), "fort", 2),
  "hawa-mahal": D(M.hawaMahal, "arch", 8),
  "jantar-mantar": D(M2.jantarMantar, "tower", 2),
  "mysore-palace": D(M.mysorePalace, "dome", 6),
  "gateway-of-india": D(M.gatewayOfIndia, "arch", 9),
  "cst-mumbai": D(M.cstMumbai, "tower", 6),
  elephanta: D(M.elephantaIsland, "cave", 3),
  "victoria-memorial": D(M.victoriaMemorial, "dome", 8),
  "howrah-bridge": D(M2.howrahBridge, "arch", 6),
  "statue-of-unity": D(M.statueOfUnity, "tower", 9),
  charminar: D(M.charminar, "tower", 9),
  golconda: D((b) => M.hillFort(b, { wall: "#9a9080", palace: "#aaa090", hill: 40, rock: "#8a8070" }), "fort", 3),
  "rani-ki-vav": D(M2.stepwell, "cave"),
  champaner: D((b) => M.mosque(b, { body: "#c9b48a", dome: "#c9b48a" }), "dome"),
  somnath: D((b) => M.nagaraTemple(b, { col: "#e2c99a", band: "#c9a878", h: 50, sea: true }), "temple", 4),
  dwarkadhish: D((b) => M.nagaraTemple(b, { col: "#d8c09a", band: "#b89a70", h: 52 }), "temple", 3),
  kedarnath: D((b) => M.nagaraTemple(b, { col: "#8f8a80", band: "#77736a", h: 26, ground: "#8a8478" }), "temple", 4),
  "vaishno-devi": D(M2.vaishnoDevi, "temple"),
  rameswaram: D((b) => M.dravidaTemple(b, { h: 38, col: "#c8bca4" }), "temple"),
  "shore-temple": D((b) => { M.pad(b, 120, 90, "#c9b48a"); M.water(b, 60, 120, 70, 0, -0.2); M.vimana(b, -12, 0, 0, 16, 18, "#9a8a76", 4); M.vimana(b, 14, 0, 0, 10, 12, "#9a8a76", 3); }, "temple"),
  "jagannath-puri": D((b) => M.nagaraTemple(b, { col: "#f0ece2", band: "#d9d2c4", h: 65 }), "temple", 4),
  "gol-gumbaz": D(M.golGumbaz, "dome", 5),
  "fatehpur-sikri": D((b) => { M.mosque(b, { body: C.redSand, dome: C.marble }); b.push(0, 0, 40); b.box(40, 54, 14, 0, 0, 0, C.redSand); b.arch(20, 40, 0, 0, 7.05, 0, C.marble); b.arch(17, 37, 0, 0, 7.1, 0, C.redDark); for (let k = 0; k < 9; k++) M.chhatri(b, -16 + k * 4, 54, 0, 1.5, C.redSand2, C.marble, 6); b.pop(); }, "fort", 3),
  bhimbetka: D((b) => M.caves(b, { n: 4, col: "#8a6a50" }), "cave"),
  shravanabelagola: D(M2.gommateshwara, "tower", 2),
  "tawang-monastery": D(M2.tibetanMonastery, "temple", 2),
  kaziranga: D((b) => M2.forestMarker(b, { tower: true, wet: true }), "tree"),
  sundarbans: D((b) => M2.forestMarker(b, { mangrove: true }), "tree"),
  "valley-of-flowers": D((b) => M2.forestMarker(b, { flowers: true, dense: 20 }), "tree"),
  "nanda-devi": D(() => { /* the real DEM relief draws the peak itself */ }, "peak"),
  kanchenjunga: D(() => { /* the real DEM relief draws the peak itself */ }, "peak"),
  "dal-lake": D((b) => M2.lakeMarker(b, { houseboats: true }), "lake"),
  pangong: D((b) => M2.lakeMarker(b, { col: "#2a6fc0" }), "lake"),
  "living-root-bridges": D(M2.rootBridge, "tree"),
  "rann-of-kutch": D(M2.saltFlat, "lake"),
  gir: D((b) => M2.forestMarker(b, { dense: 50, tower: true }), "tree"),
  chilika: D((b) => M2.lakeMarker(b, {}), "lake"),
  loktak: D((b) => M2.lakeMarker(b, { phumdi: true }), "lake"),
  dudhsagar: D((b) => M2.waterfall(b, { h: 140, rail: true }), "falls"),
  "jog-falls": D((b) => M2.waterfall(b, { h: 120 }), "falls"),
  "western-ghats": D((b) => M2.forestMarker(b, { dense: 90 }), "tree"),
  "agra-fort": D(M.redFort, "fort", 4),
  "churches-of-goa": D(M2.church, "temple", 2),
  pattadakal: D((b) => { M.pad(b, 150, 110, "#b9a98a"); M.shikhara(b, -30, 0, -10, 8, 26, "#c9a46a", "#b08a56"); M.vimana(b, 10, 0, -10, 18, 24, "#c9a46a", 3); M.vimana(b, 40, 0, 20, 12, 16, "#c9a46a", 3); M.shikhara(b, -20, 0, 30, 6, 18, "#c9a46a", "#b08a56"); }, "temple"),
  "darjeeling-railway": D((b) => { M.pad(b, 140, 120, "#4f7a34"); b.lathe([[60, 0], [40, 20], [20, 30], [0, 32]], 0, 0, 0, "#5f8a3c", 10); b.torus(48, 1.2, 0, 10, 0, "#5a4a3a", 24); b.box(10, 6, 5, 48, 10.5, 0, "#2f5fa8"); for (let k = 1; k < 4; k++) b.box(9, 5, 5, 48 - k * 1.5, 10.5, -k * 10, "#3a6ab8"); for (let k = 0; k < 14; k++) M.tree(b, Math.cos(k) * 30, Math.sin(k * 1.3) * 30, 5, "#2f6a2c", 22); }, "arch"),
  "capitol-complex": D(M2.capitolComplex, "arch", 2),
  "ahmedabad-old-city": D((b) => M.mosque(b, { body: "#d2b88a", dome: "#d2b88a" }), "dome"),
  ramappa: D((b) => M.nagaraTemple(b, { col: "#b8866a", band: "#9a6e56", h: 30 }), "temple"),
  dholavira: D(M2.ruinsBrick, "cave"),
  santiniketan: D((b) => { M.pad(b, 200, 160, "#7a9a4a"); M2.pCampus(b, true); }, "arch"),
  "hoysala-belur": D((b) => M.dravidaTemple(b, { h: 22, col: "#6f6a62" }), "temple"),
  "charaideo-moidams": D(M2.moidams, "dome"),
  "maratha-forts": D((b) => M.hillFort(b, { wall: "#5f5a52", palace: "#6f6a62", hill: 50, rock: "#6a6458" }), "fort"),
  keoladeo: D((b) => M2.forestMarker(b, { wet: true, dense: 40 }), "tree"),
  manas: D((b) => M2.forestMarker(b, { dense: 80, tower: true }), "tree"),
  "great-himalayan-np": D((b) => M2.forestMarker(b, { dense: 60 }), "tree"),
  "bandra-worli-sea-link": D(M2.seaLink, "arch", 3),
};
/** landmarks drawn in 3D that are not (yet) in data/wonders.json */
export const EXTRA: Wonder[] = [
  { id: "india-gate", name: "India Gate", lat: 28.6129, lon: 77.2295, kind: "monument", year: "1931", blurb: "" },
  { id: "bandra-worli-sea-link", name: "Bandra-Worli Sea Link", lat: 19.036, lon: 72.817, kind: "modern", year: "2009", blurb: "" },
];
export function generic(w: Wonder): Def {
  switch (w.kind) {
    case "temple": return w.lat < 16 ? D((b) => M.dravidaTemple(b, {}), "temple") : D((b) => M.nagaraTemple(b, { col: "#d2b48a", band: "#b8966a", h: 40 }), "temple");
    case "fort": return D((b) => M.hillFort(b, { wall: "#b08a64", palace: "#c9a87e" }), "fort");
    case "natural": return D((b) => M2.forestMarker(b, {}), "tree");
    case "modern": return D((b) => M.smallPalace(b, { body: "#d8d4cc" }), "arch");
    default: return D((b) => M.mughalTomb(b, { size: 0.6, garden: false }), "dome");
  }
}

export const defFor = (w: Wonder): Def => TABLE[w.id] ?? generic(w);
