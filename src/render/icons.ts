// Vector icon set (original, procedural). Glyphs are drawn in a unit box [-1,1]; badges are cached bitmaps.
type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

function star(ctx: C, x: number, y: number, r: number, n = 5, inner = 0.45) {
  ctx.beginPath();
  for (let k = 0; k < n * 2; k++) { const a = -Math.PI / 2 + (k * Math.PI) / n, rr = k % 2 ? r * inner : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
}
export { star };

/** Draw glyph `name` centred at 0,0 in unit coords (ctx already scaled). Uses current fill/stroke styles' colour `fg`. */
export function glyph(ctx: C, name: string, fg: string) {
  ctx.fillStyle = fg; ctx.strokeStyle = fg; ctx.lineWidth = 0.14; ctx.lineCap = "round"; ctx.lineJoin = "round";
  const P = () => ctx.beginPath();
  switch (name) {
    // ---- districts ----
    // Census industrial sections with no older badge: trade (shop awning), construction (crane), transport (truck), services (two hands)
    case "trade": P(); ctx.moveTo(-0.7, -0.15); ctx.lineTo(-0.55, -0.6); ctx.lineTo(0.55, -0.6); ctx.lineTo(0.7, -0.15); ctx.closePath(); ctx.fill(); P(); ctx.rect(-0.55, -0.05, 1.1, 0.65); ctx.stroke(); P(); ctx.rect(-0.15, 0.2, 0.3, 0.4); ctx.fill(); break;
    case "construction": P(); ctx.moveTo(-0.35, 0.7); ctx.lineTo(-0.35, -0.6); ctx.lineTo(0.7, -0.6); ctx.moveTo(-0.7, -0.6); ctx.lineTo(-0.35, -0.6); ctx.moveTo(-0.35, -0.3); ctx.lineTo(0.05, -0.6); ctx.moveTo(0.5, -0.6); ctx.lineTo(0.5, -0.1); ctx.stroke(); P(); ctx.rect(0.38, -0.1, 0.24, 0.2); ctx.fill(); P(); ctx.rect(-0.6, 0.6, 0.5, 0.14); ctx.fill(); break;
    case "transport": P(); ctx.rect(-0.7, -0.4, 0.85, 0.65); ctx.fill(); P(); ctx.moveTo(0.2, -0.2); ctx.lineTo(0.5, -0.2); ctx.lineTo(0.72, 0.05); ctx.lineTo(0.72, 0.25); ctx.lineTo(0.2, 0.25); ctx.closePath(); ctx.fill(); for (const x of [-0.45, 0.45]) { P(); ctx.arc(x, 0.42, 0.16, 0, TAU); ctx.fill(); } break;
    case "services": P(); ctx.arc(0, -0.4, 0.22, 0, TAU); ctx.fill(); P(); ctx.moveTo(-0.6, 0.65); ctx.quadraticCurveTo(-0.55, -0.05, 0, -0.05); ctx.quadraticCurveTo(0.55, -0.05, 0.6, 0.65); ctx.closePath(); ctx.fill(); break;
    case "tech": case "chip": P(); ctx.rect(-0.45, -0.45, 0.9, 0.9); ctx.stroke(); P(); ctx.rect(-0.2, -0.2, 0.4, 0.4); ctx.fill();
      P(); for (const d of [-0.25, 0, 0.25]) { ctx.moveTo(d, -0.45); ctx.lineTo(d, -0.7); ctx.moveTo(d, 0.45); ctx.lineTo(d, 0.7); ctx.moveTo(-0.45, d); ctx.lineTo(-0.7, d); ctx.moveTo(0.45, d); ctx.lineTo(0.7, d); } ctx.stroke(); break;
    case "film": P(); ctx.arc(0, 0, 0.62, 0, TAU); ctx.stroke(); for (let k = 0; k < 5; k++) { const a = (k * TAU) / 5; P(); ctx.arc(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.13, 0, TAU); ctx.fill(); } P(); ctx.arc(0, 0, 0.08, 0, TAU); ctx.fill(); break;
    case "finance": case "coin": P(); ctx.arc(0, 0, 0.62, 0, TAU); ctx.stroke(); ctx.font = "bold 0.9px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("₹", 0, 0.05); break;
    case "port": case "anchor": P(); ctx.arc(0, -0.55, 0.14, 0, TAU); ctx.moveTo(0, -0.41); ctx.lineTo(0, 0.6); ctx.moveTo(-0.3, -0.2); ctx.lineTo(0.3, -0.2); ctx.moveTo(-0.55, 0.2); ctx.quadraticCurveTo(-0.45, 0.65, 0, 0.6); ctx.quadraticCurveTo(0.45, 0.65, 0.55, 0.2); ctx.stroke(); break;
    case "industry": case "gear": P(); for (let k = 0; k < 16; k++) { const a = (k * TAU) / 16, rr = k % 2 ? 0.48 : 0.66; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = "destination-out"; P(); ctx.arc(0, 0, 0.2, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; break;
    case "auto": case "car": P(); ctx.moveTo(-0.7, 0.2); ctx.lineTo(-0.6, -0.05); ctx.lineTo(-0.35, -0.1); ctx.lineTo(-0.2, -0.38); ctx.lineTo(0.3, -0.38); ctx.lineTo(0.45, -0.1); ctx.lineTo(0.7, -0.02); ctx.lineTo(0.72, 0.2); ctx.closePath(); ctx.fill(); P(); ctx.arc(-0.38, 0.25, 0.16, 0, TAU); ctx.arc(0.4, 0.25, 0.16, 0, TAU); ctx.fill(); break;
    case "textile": case "spool": P(); ctx.rect(-0.45, -0.62, 0.9, 0.16); ctx.rect(-0.45, 0.46, 0.9, 0.16); ctx.fill(); P(); for (let y = -0.38; y <= 0.4; y += 0.16) { ctx.moveTo(-0.3, y); ctx.lineTo(0.3, y + 0.06); } ctx.stroke(); break;
    case "pharma": case "flask": P(); ctx.moveTo(-0.15, -0.65); ctx.lineTo(-0.15, -0.2); ctx.lineTo(-0.55, 0.55); ctx.lineTo(0.55, 0.55); ctx.lineTo(0.15, -0.2); ctx.lineTo(0.15, -0.65); ctx.stroke(); P(); ctx.moveTo(-0.38, 0.22); ctx.lineTo(0.38, 0.22); ctx.lineTo(0.55, 0.55); ctx.lineTo(-0.55, 0.55); ctx.closePath(); ctx.fill(); break;
    case "university": case "iit": case "iim": case "mortarboard": P(); ctx.moveTo(0, -0.55); ctx.lineTo(0.75, -0.2); ctx.lineTo(0, 0.12); ctx.lineTo(-0.75, -0.2); ctx.closePath(); ctx.fill(); P(); ctx.moveTo(-0.4, 0); ctx.lineTo(-0.4, 0.38); ctx.quadraticCurveTo(0, 0.6, 0.4, 0.38); ctx.lineTo(0.4, 0); ctx.stroke(); P(); ctx.moveTo(0.6, -0.15); ctx.lineTo(0.6, 0.35); ctx.stroke(); break;
    case "space": case "spaceport": case "rocket": P(); ctx.moveTo(0, -0.75); ctx.quadraticCurveTo(0.3, -0.4, 0.22, 0.3); ctx.lineTo(-0.22, 0.3); ctx.quadraticCurveTo(-0.3, -0.4, 0, -0.75); ctx.fill(); P(); ctx.moveTo(-0.22, 0.05); ctx.lineTo(-0.45, 0.45); ctx.lineTo(-0.2, 0.3); ctx.moveTo(0.22, 0.05); ctx.lineTo(0.45, 0.45); ctx.lineTo(0.2, 0.3); ctx.fill(); ctx.stroke(); P(); ctx.moveTo(-0.1, 0.4); ctx.lineTo(0, 0.72); ctx.lineTo(0.1, 0.4); ctx.stroke(); break;
    case "earthquake": P(); ctx.moveTo(-0.75, 0.05); ctx.lineTo(-0.45, 0.05); ctx.lineTo(-0.3, -0.5); ctx.lineTo(-0.05, 0.55); ctx.lineTo(0.15, -0.35); ctx.lineTo(0.32, 0.25); ctx.lineTo(0.45, 0.05); ctx.lineTo(0.75, 0.05); ctx.stroke(); break;
    case "cyclone": P(); for (let a = 0; a < TAU * 1.6; a += 0.2) { const rr = 0.08 + a * 0.06; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke(); P(); ctx.arc(0, 0, 0.12, 0, TAU); ctx.fill(); break;
    case "flood": case "tsunami": P(); for (const y of [-0.3, 0.05, 0.4]) { ctx.moveTo(-0.65, y); ctx.quadraticCurveTo(-0.32, y - 0.22, 0, y); ctx.quadraticCurveTo(0.32, y + 0.22, 0.65, y); } ctx.stroke(); break;
    case "drought": P(); ctx.arc(0, -0.15, 0.28, 0, TAU); ctx.fill(); P(); for (let k = 0; k < 8; k++) { const a = (k * TAU) / 8; ctx.moveTo(Math.cos(a) * 0.38, -0.15 + Math.sin(a) * 0.38); ctx.lineTo(Math.cos(a) * 0.52, -0.15 + Math.sin(a) * 0.52); } ctx.moveTo(-0.6, 0.55); ctx.lineTo(-0.2, 0.4); ctx.lineTo(0.05, 0.6); ctx.lineTo(0.35, 0.42); ctx.lineTo(0.62, 0.55); ctx.stroke(); break;
    case "landslide": P(); ctx.moveTo(-0.7, 0.6); ctx.lineTo(-0.7, -0.5); ctx.lineTo(0.7, 0.6); ctx.closePath(); ctx.stroke(); P(); ctx.arc(0.15, 0.15, 0.12, 0, TAU); ctx.arc(0.42, 0.42, 0.1, 0, TAU); ctx.fill(); break;
    case "heatwave": P(); ctx.arc(0, 0, 0.3, 0, TAU); ctx.fill(); P(); for (let k = 0; k < 12; k++) { const a = (k * TAU) / 12; ctx.moveTo(Math.cos(a) * 0.42, Math.sin(a) * 0.42); ctx.lineTo(Math.cos(a) * 0.66, Math.sin(a) * 0.66); } ctx.stroke(); break;
    case "hazard": P(); ctx.moveTo(0, -0.65); ctx.lineTo(0.68, 0.55); ctx.lineTo(-0.68, 0.55); ctx.closePath(); ctx.stroke(); P(); ctx.moveTo(0, -0.2); ctx.lineTo(0, 0.18); ctx.stroke(); P(); ctx.arc(0, 0.36, 0.06, 0, TAU); ctx.fill(); break;
    case "district": P(); for (let k = 0; k < 6; k++) { const a = ((60 * k - 30) * Math.PI) / 180; ctx.lineTo(Math.cos(a) * 0.62, Math.sin(a) * 0.62); } ctx.closePath(); ctx.stroke(); P(); ctx.arc(0, 0, 0.16, 0, TAU); ctx.fill(); break;
    case "military": case "shield": P(); ctx.moveTo(0, -0.68); ctx.lineTo(0.55, -0.45); ctx.quadraticCurveTo(0.55, 0.35, 0, 0.7); ctx.quadraticCurveTo(-0.55, 0.35, -0.55, -0.45); ctx.closePath(); ctx.fill(); break;
    case "holy": case "lotus": for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) { ctx.save(); ctx.translate(0, 0.35); ctx.rotate(a); P(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(0.25, -0.45, 0, -0.85); ctx.quadraticCurveTo(-0.25, -0.45, 0, 0); ctx.fill(); ctx.restore(); } P(); ctx.moveTo(-0.6, 0.5); ctx.lineTo(0.6, 0.5); ctx.stroke(); break;
    case "heritage": case "column": case "colonial": P(); ctx.rect(-0.55, -0.6, 1.1, 0.16); ctx.rect(-0.6, 0.48, 1.2, 0.16); ctx.fill(); P(); for (const x of [-0.35, 0, 0.35]) { ctx.moveTo(x, -0.4); ctx.lineTo(x, 0.44); } ctx.stroke(); P(); ctx.moveTo(-0.65, -0.6); ctx.lineTo(0, -0.85); ctx.lineTo(0.65, -0.6); ctx.fill(); break;
    case "government": case "dome": P(); ctx.arc(0, -0.05, 0.42, Math.PI, TAU); ctx.fill(); P(); ctx.rect(-0.6, -0.02, 1.2, 0.14); ctx.rect(-0.6, 0.5, 1.2, 0.14); ctx.fill(); P(); for (const x of [-0.42, -0.14, 0.14, 0.42]) { ctx.moveTo(x, 0.12); ctx.lineTo(x, 0.5); } ctx.stroke(); P(); ctx.moveTo(0, -0.47); ctx.lineTo(0, -0.75); ctx.stroke(); break;
    case "tourism": P(); ctx.rect(-0.65, -0.35, 1.3, 0.85); ctx.fill(); P(); ctx.rect(-0.25, -0.52, 0.5, 0.2); ctx.fill(); ctx.globalCompositeOperation = "destination-out"; P(); ctx.arc(0, 0.08, 0.26, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; P(); ctx.arc(0, 0.08, 0.13, 0, TAU); ctx.fill(); break;
    case "agri": case "wheat": case "rice": P(); ctx.moveTo(0, 0.75); ctx.lineTo(0, -0.7); ctx.stroke(); for (let k = 0; k < 4; k++) { const y = -0.55 + k * 0.28; for (const sx of [-1, 1]) { P(); ctx.ellipse(sx * 0.17, y, 0.11, 0.2, sx * 0.6, 0, TAU); ctx.fill(); } } break;
    case "mining": case "coal": if (name === "coal") { P(); ctx.arc(-0.25, 0.15, 0.32, 0, TAU); ctx.arc(0.28, 0.2, 0.28, 0, TAU); ctx.arc(0.02, -0.25, 0.3, 0, TAU); ctx.fill(); break; }
      P(); ctx.moveTo(-0.55, 0.65); ctx.lineTo(0.35, -0.35); ctx.stroke(); P(); ctx.moveTo(-0.1, -0.7); ctx.quadraticCurveTo(0.45, -0.6, 0.7, -0.05); ctx.lineWidth = 0.2; ctx.stroke(); break;
    case "energy": case "bolt": P(); ctx.moveTo(0.15, -0.8); ctx.lineTo(-0.45, 0.1); ctx.lineTo(-0.02, 0.1); ctx.lineTo(-0.15, 0.8); ctx.lineTo(0.45, -0.1); ctx.lineTo(0.02, -0.1); ctx.closePath(); ctx.fill(); break;
    case "steel": case "iron": P(); ctx.moveTo(-0.6, 0.35); ctx.lineTo(-0.35, -0.25); ctx.lineTo(0.35, -0.25); ctx.lineTo(0.6, 0.35); ctx.closePath(); ctx.fill(); P(); ctx.moveTo(-0.6, 0.5); ctx.lineTo(0.6, 0.5); ctx.stroke(); break;
    case "petro": case "oil": case "refinery": P(); ctx.moveTo(0, -0.75); ctx.bezierCurveTo(0.2, -0.4, 0.5, -0.05, 0.5, 0.25); ctx.arc(0, 0.25, 0.5, 0, Math.PI); ctx.bezierCurveTo(-0.5, -0.05, -0.2, -0.4, 0, -0.75); ctx.fill(); break;
    case "gas": P(); ctx.moveTo(0, -0.75); ctx.bezierCurveTo(0.6, -0.2, 0.55, 0.65, 0, 0.7); ctx.bezierCurveTo(-0.55, 0.65, -0.6, 0, -0.2, -0.3); ctx.quadraticCurveTo(-0.1, 0, 0, -0.75); ctx.fill(); break;
    case "diamond": case "diamonds": P(); ctx.moveTo(-0.6, -0.2); ctx.lineTo(-0.3, -0.55); ctx.lineTo(0.3, -0.55); ctx.lineTo(0.6, -0.2); ctx.lineTo(0, 0.65); ctx.closePath(); ctx.fill(); break;
    case "tea": P(); ctx.moveTo(0, 0.7); ctx.quadraticCurveTo(-0.75, 0.1, 0, -0.7); ctx.quadraticCurveTo(0.75, 0.1, 0, 0.7); ctx.fill(); break;
    case "coffee": P(); ctx.ellipse(0, 0, 0.45, 0.65, 0.5, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "destination-out"; P(); ctx.moveTo(-0.1, -0.55); ctx.quadraticCurveTo(0.2, 0, -0.05, 0.55); ctx.lineWidth = 0.12; ctx.stroke(); ctx.globalCompositeOperation = "source-over"; break;
    case "spices": P(); ctx.moveTo(-0.5, -0.45); ctx.quadraticCurveTo(0.5, -0.4, 0.45, 0.65); ctx.quadraticCurveTo(-0.1, 0.1, -0.5, -0.2); ctx.closePath(); ctx.fill(); P(); ctx.moveTo(-0.5, -0.35); ctx.lineTo(-0.7, -0.65); ctx.stroke(); break;
    case "cotton": for (const [x, y] of [[-0.25, -0.15], [0.25, -0.15], [0, 0.22], [0, -0.42]]) { P(); ctx.arc(x, y, 0.28, 0, TAU); ctx.fill(); } break;
    case "sugarcane": P(); for (const x of [-0.3, 0.05, 0.38]) { ctx.moveTo(x, 0.75); ctx.lineTo(x, -0.7); } ctx.lineWidth = 0.18; ctx.stroke(); P(); for (const y of [-0.3, 0.1, 0.45]) { ctx.moveTo(-0.45, y); ctx.lineTo(0.5, y); } ctx.lineWidth = 0.08; ctx.stroke(); break;
    case "bauxite": P(); ctx.moveTo(-0.6, 0.45); ctx.lineTo(-0.4, -0.3); ctx.lineTo(0.1, -0.55); ctx.lineTo(0.6, -0.1); ctx.lineTo(0.5, 0.45); ctx.closePath(); ctx.fill(); break;
    case "gold": P(); ctx.moveTo(-0.65, 0.35); ctx.lineTo(-0.4, -0.15); ctx.lineTo(0.4, -0.15); ctx.lineTo(0.65, 0.35); ctx.closePath(); ctx.fill(); P(); ctx.moveTo(-0.3, -0.25); ctx.lineTo(-0.15, -0.55); ctx.lineTo(0.15, -0.55); ctx.lineTo(0.3, -0.25); ctx.closePath(); ctx.fill(); break;
    case "fish": case "fishing": P(); ctx.moveTo(-0.55, 0); ctx.quadraticCurveTo(0, -0.5, 0.45, 0); ctx.quadraticCurveTo(0, 0.5, -0.55, 0); ctx.fill(); P(); ctx.moveTo(0.35, 0); ctx.lineTo(0.75, -0.3); ctx.lineTo(0.75, 0.3); ctx.closePath(); ctx.fill(); break;
    case "rubber": P(); ctx.moveTo(0, -0.7); ctx.quadraticCurveTo(0.5, 0, 0.35, 0.35); ctx.arc(0, 0.35, 0.35, 0, Math.PI); ctx.quadraticCurveTo(-0.5, 0, 0, -0.7); ctx.fill(); break;
    case "jute": P(); for (const a of [-0.35, -0.12, 0.12, 0.35]) { ctx.moveTo(a * 0.6, 0.7); ctx.quadraticCurveTo(a * 1.6, 0, a * 0.8, -0.7); } ctx.stroke(); break;
    case "uranium": case "power-nuclear": case "atom": P(); for (const a of [0, Math.PI / 3, -Math.PI / 3]) { ctx.ellipse(0, 0, 0.7, 0.26, a, 0, TAU); } ctx.lineWidth = 0.1; ctx.stroke(); P(); ctx.arc(0, 0, 0.14, 0, TAU); ctx.fill(); break;
    case "marble": P(); ctx.moveTo(-0.6, -0.2); ctx.lineTo(0, -0.55); ctx.lineTo(0.6, -0.2); ctx.lineTo(0.6, 0.4); ctx.lineTo(0, 0.7); ctx.lineTo(-0.6, 0.4); ctx.closePath(); ctx.fill(); break;
    case "aviation": case "airport": case "plane": P(); ctx.moveTo(0, -0.8); ctx.quadraticCurveTo(0.1, -0.7, 0.1, -0.2); ctx.lineTo(0.75, 0.15); ctx.lineTo(0.75, 0.3); ctx.lineTo(0.1, 0.12); ctx.lineTo(0.08, 0.5); ctx.lineTo(0.3, 0.68); ctx.lineTo(0.3, 0.78); ctx.lineTo(0, 0.68); ctx.lineTo(-0.3, 0.78); ctx.lineTo(-0.3, 0.68); ctx.lineTo(-0.08, 0.5); ctx.lineTo(-0.1, 0.12); ctx.lineTo(-0.75, 0.3); ctx.lineTo(-0.75, 0.15); ctx.lineTo(-0.1, -0.2); ctx.quadraticCurveTo(-0.1, -0.7, 0, -0.8); ctx.fill(); break;
    case "power-coal": P(); ctx.rect(-0.6, 0.0, 1.2, 0.6); ctx.rect(0.15, -0.55, 0.25, 0.6); ctx.fill(); P(); ctx.arc(0.32, -0.7, 0.13, 0, TAU); ctx.arc(0.05, -0.75, 0.1, 0, TAU); ctx.fill(); break;
    case "power-hydro": case "dam": P(); ctx.moveTo(-0.7, -0.5); ctx.lineTo(-0.3, 0.6); ctx.lineTo(0.3, 0.6); ctx.lineTo(0.7, -0.5); ctx.lineTo(0.45, -0.5); ctx.lineTo(0.15, 0.3); ctx.lineTo(-0.15, 0.3); ctx.lineTo(-0.45, -0.5); ctx.closePath(); ctx.fill(); P(); for (const x of [-0.1, 0.1]) { ctx.moveTo(x, -0.5); ctx.quadraticCurveTo(x + 0.05, -0.2, x, 0.1); } ctx.lineWidth = 0.09; ctx.stroke(); break;
    case "power-solar": P(); ctx.moveTo(-0.65, 0.45); ctx.lineTo(-0.35, -0.3); ctx.lineTo(0.65, -0.3); ctx.lineTo(0.35, 0.45); ctx.closePath(); ctx.stroke(); P(); ctx.moveTo(-0.5, 0.08); ctx.lineTo(0.5, 0.08); ctx.moveTo(0.15, -0.3); ctx.lineTo(-0.15, 0.45); ctx.lineWidth = 0.08; ctx.stroke(); P(); ctx.arc(0.45, -0.62, 0.15, 0, TAU); ctx.fill(); break;
    case "power-wind": P(); ctx.moveTo(0, -0.15); ctx.lineTo(-0.06, 0.75); ctx.lineTo(0.06, 0.75); ctx.closePath(); ctx.fill(); for (const a of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) { P(); ctx.ellipse(Math.cos(a) * 0.33, -0.15 + Math.sin(a) * 0.33, 0.33, 0.08, a, 0, TAU); ctx.fill(); } break;
    case "saffron": for (const a of [-0.5, 0, 0.5]) { ctx.save(); ctx.rotate(a); P(); ctx.moveTo(0, 0.55); ctx.quadraticCurveTo(0.12, -0.1, 0, -0.7); ctx.lineWidth = 0.12; ctx.stroke(); P(); ctx.arc(0, -0.7, 0.1, 0, TAU); ctx.fill(); ctx.restore(); } break;
    case "apples": case "mangoes": P(); if (name === "apples") { ctx.arc(-0.2, 0.15, 0.42, 0, TAU); ctx.arc(0.2, 0.15, 0.42, 0, TAU); } else ctx.ellipse(0, 0.12, 0.45, 0.6, -0.5, 0, TAU); ctx.fill(); P(); ctx.moveTo(0, -0.25); ctx.quadraticCurveTo(0.05, -0.55, 0.15, -0.7); ctx.stroke(); P(); ctx.ellipse(0.32, -0.55, 0.22, 0.1, -0.4, 0, TAU); ctx.fill(); break;
    case "salt": P(); ctx.moveTo(-0.7, 0.55); ctx.lineTo(0, -0.55); ctx.lineTo(0.7, 0.55); ctx.closePath(); ctx.fill(); break;
    case "silk": P(); ctx.ellipse(0, 0, 0.62, 0.42, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "destination-out"; P(); for (const y of [-0.15, 0.05, 0.25]) { ctx.moveTo(-0.5, y); ctx.quadraticCurveTo(0, y - 0.18, 0.5, y); } ctx.lineWidth = 0.07; ctx.stroke(); ctx.globalCompositeOperation = "source-over"; break;
    // ---- wonders ----
    case "monument": P(); ctx.arc(0, -0.15, 0.36, Math.PI, TAU); ctx.fill(); P(); ctx.rect(-0.5, -0.15, 1.0, 0.75); ctx.fill(); P(); ctx.moveTo(0, -0.51); ctx.lineTo(0, -0.75); ctx.stroke(); for (const x of [-0.72, 0.72]) { P(); ctx.rect(x - 0.06, -0.5, 0.12, 1.1); ctx.fill(); } break;
    case "temple": P(); ctx.moveTo(-0.55, 0.65); ctx.lineTo(-0.35, -0.05); ctx.quadraticCurveTo(-0.15, -0.65, 0, -0.8); ctx.quadraticCurveTo(0.15, -0.65, 0.35, -0.05); ctx.lineTo(0.55, 0.65); ctx.closePath(); ctx.fill(); break;
    case "fort": P(); ctx.moveTo(-0.7, 0.6); ctx.lineTo(-0.7, -0.4); for (let k = 0; k < 4; k++) { const x = -0.7 + k * 0.4; ctx.lineTo(x, -0.6); ctx.lineTo(x + 0.2, -0.6); ctx.lineTo(x + 0.2, -0.4); ctx.lineTo(x + 0.4, -0.4); } ctx.lineTo(0.7, -0.6); ctx.lineTo(0.7, 0.6); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = "destination-out"; P(); ctx.arc(0, 0.6, 0.22, Math.PI, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; break;
    case "natural": case "peak": P(); ctx.moveTo(-0.75, 0.55); ctx.lineTo(-0.15, -0.6); ctx.lineTo(0.15, -0.1); ctx.lineTo(0.35, -0.35); ctx.lineTo(0.8, 0.55); ctx.closePath(); ctx.fill(); break;
    case "modern": P(); ctx.rect(-0.55, -0.2, 0.35, 0.85); ctx.rect(-0.12, -0.75, 0.32, 1.4); ctx.rect(0.28, -0.4, 0.3, 1.05); ctx.fill(); break;
    // ---- wonder silhouettes (per monument, see WONDER_LOOK) ----
    case "w-dome": // onion dome on a plinth, two minarets (Taj, Humayun's tomb, Victoria Memorial, Gol Gumbaz)
      P(); ctx.moveTo(-0.34, -0.05); ctx.bezierCurveTo(-0.42, -0.45, -0.05, -0.5, 0, -0.78); ctx.bezierCurveTo(0.05, -0.5, 0.42, -0.45, 0.34, -0.05); ctx.closePath(); ctx.fill();
      P(); ctx.rect(-0.46, -0.05, 0.92, 0.62); ctx.fill(); P(); ctx.rect(-0.78, -0.45, 0.12, 1.02); ctx.rect(0.66, -0.45, 0.12, 1.02); ctx.fill(); break;
    case "w-minar": // tapering fluted tower (Qutub Minar, Charminar)
      P(); ctx.moveTo(-0.3, 0.7); ctx.lineTo(-0.14, -0.72); ctx.lineTo(0.14, -0.72); ctx.lineTo(0.3, 0.7); ctx.closePath(); ctx.fill();
      P(); for (const y of [-0.35, 0.0, 0.35]) { ctx.rect(-0.3 + (0.7 - y) * 0.0, y - 0.04, 0.6, 0.08); } ctx.fill(); break;
    case "w-gopuram": // stepped gateway tower (Meenakshi, Brihadeeswarar, Rameswaram)
      P(); for (let k = 0; k < 5; k++) { const w = 0.72 - k * 0.13, y = 0.62 - k * 0.27; ctx.rect(-w, y - 0.25, w * 2, 0.25); } ctx.fill();
      P(); ctx.moveTo(-0.12, -0.73); ctx.lineTo(0, -0.9); ctx.lineTo(0.12, -0.73); ctx.fill(); break;
    case "w-stupa": // hemispherical stupa with harmika (Sanchi, moidams)
      P(); ctx.arc(0, 0.35, 0.62, Math.PI, TAU); ctx.fill(); P(); ctx.rect(-0.78, 0.35, 1.56, 0.22); ctx.fill(); P(); ctx.rect(-0.14, -0.5, 0.28, 0.22); ctx.fill(); P(); ctx.moveTo(0, -0.5); ctx.lineTo(0, -0.8); ctx.stroke(); break;
    case "w-arch": // triumphal arch / gateway (Gateway of India, Buland Darwaza)
      P(); ctx.rect(-0.7, -0.55, 1.4, 1.15); ctx.fill(); ctx.globalCompositeOperation = "destination-out"; P(); ctx.moveTo(-0.3, 0.6); ctx.lineTo(-0.3, -0.05); ctx.arc(0, -0.05, 0.3, Math.PI, TAU); ctx.lineTo(0.3, 0.6); ctx.fill(); ctx.globalCompositeOperation = "source-over";
      P(); ctx.rect(-0.78, -0.72, 0.2, 0.2); ctx.rect(0.58, -0.72, 0.2, 0.2); ctx.fill(); break;
    case "w-statue": // standing figure on a plinth (Statue of Unity, Gommateshwara)
      P(); ctx.arc(0, -0.6, 0.15, 0, TAU); ctx.fill(); P(); ctx.moveTo(-0.24, -0.42); ctx.lineTo(0.24, -0.42); ctx.lineTo(0.18, 0.42); ctx.lineTo(-0.18, 0.42); ctx.closePath(); ctx.fill(); P(); ctx.rect(-0.45, 0.42, 0.9, 0.24); ctx.fill(); break;
    case "w-bridge": // cantilever truss (Howrah Bridge)
      P(); ctx.moveTo(-0.85, 0.35); ctx.lineTo(0.85, 0.35); ctx.moveTo(-0.55, 0.35); ctx.lineTo(-0.55, -0.6); ctx.moveTo(0.55, 0.35); ctx.lineTo(0.55, -0.6); ctx.moveTo(-0.55, -0.6); ctx.quadraticCurveTo(0, 0.05, 0.55, -0.6); ctx.moveTo(-0.85, 0.0); ctx.lineTo(-0.55, -0.6); ctx.moveTo(0.85, 0.0); ctx.lineTo(0.55, -0.6); ctx.stroke(); break;
    case "w-stepwell": // inverted stepped pyramid (Rani ki Vav)
      P(); for (let k = 0; k < 4; k++) { const w = 0.3 + k * 0.17, y = 0.45 - k * 0.3; ctx.rect(-w, y - 0.12, w * 2, 0.14); } ctx.fill(); break;
    case "w-lattice": // honeycomb palace façade (Hawa Mahal)
      P(); ctx.moveTo(-0.7, 0.65); ctx.lineTo(-0.7, -0.2); ctx.lineTo(-0.35, -0.5); ctx.lineTo(0, -0.78); ctx.lineTo(0.35, -0.5); ctx.lineTo(0.7, -0.2); ctx.lineTo(0.7, 0.65); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = "destination-out"; P(); for (let r = 0; r < 4; r++) for (let c = -2; c <= 2; c++) { const x = c * 0.24 + (r % 2 ? 0.12 : 0), y = -0.25 + r * 0.24; if (Math.abs(x) < 0.62 - (r === 0 ? 0.2 : 0)) { ctx.moveTo(x + 0.06, y); ctx.arc(x, y, 0.06, 0, TAU); } } ctx.fill(); ctx.globalCompositeOperation = "source-over"; break;
    case "w-lotus": // petals (Lotus Temple)
      P(); for (const [a, h] of [[0, 0.8], [-0.5, 0.62], [0.5, 0.62], [-0.95, 0.45], [0.95, 0.45]] as [number, number][]) { ctx.save(); ctx.translate(0, 0.45); ctx.rotate(a); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-0.28, -h * 0.6, 0, -h * 1.15); ctx.quadraticCurveTo(0.28, -h * 0.6, 0, 0); ctx.restore(); } ctx.fill(); break;
    case "w-water": // lake / falls ripple
      P(); for (const y of [-0.3, 0.05, 0.4]) { ctx.moveTo(-0.65, y); ctx.quadraticCurveTo(-0.32, y - 0.2, 0, y); ctx.quadraticCurveTo(0.32, y + 0.2, 0.65, y); } ctx.lineWidth = 0.15; ctx.stroke(); break;
    // ---- history ----
    case "indus": P(); ctx.rect(-0.55, -0.55, 1.1, 1.1); ctx.stroke(); P(); ctx.moveTo(-0.3, 0.25); ctx.lineTo(-0.1, -0.1); ctx.lineTo(0.3, -0.1); ctx.lineTo(0.35, 0.25); ctx.moveTo(-0.3, -0.3); ctx.lineTo(-0.3, -0.3); ctx.moveTo(0, -0.3); ctx.lineTo(0.3, -0.35); ctx.stroke(); break;
    case "vedic": P(); ctx.moveTo(0, -0.7); ctx.bezierCurveTo(0.45, -0.25, 0.35, 0.1, 0, 0.15); ctx.bezierCurveTo(-0.35, 0.1, -0.45, -0.25, 0, -0.7); ctx.fill(); P(); ctx.rect(-0.6, 0.3, 1.2, 0.3); ctx.fill(); break;
    case "buddhist": P(); ctx.arc(0, 0.2, 0.55, Math.PI, TAU); ctx.fill(); P(); ctx.rect(-0.7, 0.22, 1.4, 0.2); ctx.fill(); P(); ctx.rect(-0.12, -0.55, 0.24, 0.2); ctx.fill(); P(); ctx.moveTo(0, -0.55); ctx.lineTo(0, -0.8); ctx.stroke(); break;
    case "capital": P(); ctx.moveTo(-0.65, 0.45); ctx.lineTo(-0.7, -0.35); ctx.lineTo(-0.3, 0.0); ctx.lineTo(0, -0.55); ctx.lineTo(0.3, 0.0); ctx.lineTo(0.7, -0.35); ctx.lineTo(0.65, 0.45); ctx.closePath(); ctx.fill(); break;
    case "battle": P(); ctx.moveTo(-0.6, -0.6); ctx.lineTo(0.55, 0.55); ctx.moveTo(0.6, -0.6); ctx.lineTo(-0.55, 0.55); ctx.lineWidth = 0.16; ctx.stroke(); P(); ctx.moveTo(-0.55, 0.25); ctx.lineTo(-0.25, 0.55); ctx.moveTo(0.55, 0.25); ctx.lineTo(0.25, 0.55); ctx.stroke(); break;
    case "cave": P(); ctx.moveTo(-0.75, 0.6); ctx.quadraticCurveTo(-0.6, -0.65, 0, -0.65); ctx.quadraticCurveTo(0.6, -0.65, 0.75, 0.6); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = "destination-out"; P(); ctx.moveTo(-0.35, 0.6); ctx.quadraticCurveTo(-0.3, -0.15, 0, -0.15); ctx.quadraticCurveTo(0.3, -0.15, 0.35, 0.6); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = "source-over"; break;
    case "freedom": P(); ctx.moveTo(-0.45, 0.75); ctx.lineTo(-0.45, -0.75); ctx.stroke(); P(); ctx.rect(-0.4, -0.7, 1.0, 0.65); ctx.stroke(); P(); ctx.arc(0.1, -0.375, 0.13, 0, TAU); ctx.lineWidth = 0.07; ctx.stroke(); break;
    // ---- nature ----
    case "national-park": case "tree": P(); ctx.moveTo(0, -0.75); ctx.lineTo(0.5, 0.0); ctx.lineTo(0.25, 0.0); ctx.lineTo(0.6, 0.45); ctx.lineTo(-0.6, 0.45); ctx.lineTo(-0.25, 0.0); ctx.lineTo(-0.5, 0.0); ctx.closePath(); ctx.fill(); P(); ctx.rect(-0.08, 0.45, 0.16, 0.3); ctx.fill(); break;
    case "tiger-reserve": case "paw": P(); ctx.ellipse(0, 0.3, 0.32, 0.27, 0, 0, TAU); ctx.fill(); for (const [x, y] of [[-0.48, -0.1], [-0.18, -0.42], [0.18, -0.42], [0.48, -0.1]]) { P(); ctx.ellipse(x, y, 0.13, 0.17, 0, 0, TAU); ctx.fill(); } break;
    case "biosphere": case "leaf": P(); ctx.moveTo(-0.6, 0.6); ctx.quadraticCurveTo(-0.6, -0.6, 0.65, -0.65); ctx.quadraticCurveTo(0.6, 0.6, -0.6, 0.6); ctx.fill(); break;
    case "wildlife-sanctuary": P(); ctx.moveTo(-0.6, 0.0); ctx.quadraticCurveTo(-0.2, -0.45, 0.25, -0.2); ctx.lineTo(0.55, -0.45); ctx.lineTo(0.5, -0.05); ctx.quadraticCurveTo(0.2, 0.45, -0.3, 0.3); ctx.closePath(); ctx.fill(); P(); ctx.moveTo(-0.3, 0.3); ctx.lineTo(-0.35, 0.65); ctx.moveTo(0.05, 0.3); ctx.lineTo(0.05, 0.65); ctx.stroke(); break;
    case "ramsar": case "bird": P(); ctx.moveTo(-0.7, -0.1); ctx.quadraticCurveTo(-0.35, -0.55, 0, -0.05); ctx.quadraticCurveTo(0.35, -0.55, 0.7, -0.1); ctx.stroke(); P(); ctx.moveTo(-0.6, 0.45); ctx.quadraticCurveTo(-0.3, 0.3, 0, 0.45); ctx.quadraticCurveTo(0.3, 0.6, 0.6, 0.45); ctx.lineWidth = 0.1; ctx.stroke(); break;
    case "pass": P(); ctx.moveTo(-0.75, 0.5); ctx.lineTo(-0.35, -0.5); ctx.lineTo(0, 0.0); ctx.lineTo(0.35, -0.5); ctx.lineTo(0.75, 0.5); ctx.closePath(); ctx.fill(); break;
    default: P(); ctx.arc(0, 0, 0.35, 0, TAU); ctx.fill();
  }
}

export const DISTRICT_COLOR: Record<string, string> = {
  tech: "#3a7bd5", film: "#b0306a", finance: "#c9a227", port: "#2b6c9e", industry: "#7a6a5a", auto: "#c4572b", textile: "#9c5bb5",
  pharma: "#2f9e8f", university: "#3d5aa8", space: "#3b3f8f", military: "#5b6b3a", holy: "#d9822b", heritage: "#a0703c", government: "#7a2f3a",
  tourism: "#d1497a", agri: "#6f9a2e", mining: "#5b4a3a", energy: "#d4a017", steel: "#55606e", petro: "#333a44", diamond: "#4aa3c0",
  tea: "#3f7f3a", fishing: "#2e8bb0", aviation: "#4a6d8c",
  construction: "#b07a2a", trade: "#a8402a", transport: "#4f5f8a", services: "#8a4f8a",
};
export const RESOURCE_COLOR: Record<string, string> = {
  coal: "#3a3a3a", iron: "#8a4b3a", oil: "#222831", gas: "#4a6fa5", tea: "#3f8f3a", coffee: "#6b4226", spices: "#b8322a", cotton: "#7c8fa8",
  rice: "#8aa13a", wheat: "#c79a2a", sugarcane: "#5a9a3a", bauxite: "#b5523a", diamonds: "#3a9ec0", gold: "#c9a227", fish: "#2e7fb0",
  rubber: "#4a6a3a", jute: "#9a8040", uranium: "#4c9a2a", marble: "#8a8a9a",
  saffron: "#c2410c", apples: "#b91c1c", mangoes: "#d97706", salt: "#64748b", silk: "#9d4edd",
};
export const INFRA_COLOR: Record<string, string> = {
  port: "#2b6c9e", airport: "#4a6d8c", "power-coal": "#4a4a4a", "power-hydro": "#2a7fb0", "power-nuclear": "#6a9a2a", "power-solar": "#d49a17",
  "power-wind": "#5aa0a8", dam: "#3a6a8a", spaceport: "#3b3f8f", iit: "#3d5aa8", iim: "#7a3d8a", refinery: "#333a44",
};
export const SITE_COLOR: Record<string, string> = {
  indus: "#a0603a", vedic: "#d9822b", buddhist: "#c9a227", capital: "#7a2f3a", battle: "#9b2a2a", port: "#2b6c9e", cave: "#6b5a4a",
  temple: "#c46a2b", fort: "#8a6a4a", colonial: "#5a6a8a", freedom: "#2f8a4a",
};
export const MIL_COLOR: Record<string, string> = { army: "#4b5320", navy: "#1f3a68", "air-force": "#5b7fb0", joint: "#7a1f1a", "coast-guard": "#b07a2a", paramilitary: "#b07a2a", "defence-industry": "#555a66", research: "#555a66" };
export const PARK_COLOR: Record<string, string> = { "national-park": "#2f7a3a", "tiger-reserve": "#d07a1a", biosphere: "#3a8a6a", "wildlife-sanctuary": "#6a8a2a", ramsar: "#2a7ab0" };

const badgeCache = new Map<string, HTMLCanvasElement>();
/** Round badge (or hex when shape="hex") with glyph, cached. size = diameter in device px. */
export function badge(name: string, color: string, size: number, shape: "circle" | "hex" | "diamond" = "circle", fg = "#fff8e8"): HTMLCanvasElement {
  const sz = Math.max(8, Math.round(size));
  const key = `${name}|${color}|${sz}|${shape}|${fg}`;
  let cv = badgeCache.get(key); if (cv) return cv;
  cv = document.createElement("canvas"); const pad = 3; cv.width = cv.height = sz + pad * 2;
  const ctx = cv.getContext("2d")!; const r = sz / 2, c = sz / 2 + pad;
  ctx.translate(c, c);
  const shapePath = (rr: number) => {
    ctx.beginPath();
    if (shape === "circle") ctx.arc(0, 0, rr, 0, TAU);
    else if (shape === "diamond") { ctx.moveTo(0, -rr); ctx.lineTo(rr, 0); ctx.lineTo(0, rr); ctx.lineTo(-rr, 0); ctx.closePath(); }
    else for (let k = 0; k < 6; k++) { const a = ((60 * k - 30) * Math.PI) / 180; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath();
  };
  ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1;
  shapePath(r); ctx.fillStyle = "#e8c36a"; ctx.fill(); ctx.shadowColor = "transparent";
  shapePath(r * 0.84);
  const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, color); g.addColorStop(1, shadeHex(color, -0.35));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.scale(r * 0.58, r * 0.58); glyph(ctx, name, fg); ctx.restore();
  badgeCache.set(key, cv); return cv;
}
export function shadeHex(h: string, f: number): string {
  const n = parseInt(h.replace("#", "").padEnd(6, "0").slice(0, 6), 16); let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const t = f < 0 ? 0 : 255, a = Math.abs(f); r += (t - r) * a; g += (t - g) * a; b += (t - b) * a;
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
/** Small inline SVG-free icon for DOM: returns a data URL of a badge, made once per look.
 *  toDataURL waits on the GPU in hardware-accelerated browsers (about 16 ms a call on a desktop), so the same
 *  badge is never encoded twice. */
const badgeUrlCache = new Map<string, string>();
export function badgeURL(name: string, color: string, size = 22, shape: "circle" | "hex" | "diamond" = "circle"): string {
  const key = `${name}|${color}|${size}|${shape}`;
  let url = badgeUrlCache.get(key);
  if (url === undefined) { url = badge(name, color, size * 2, shape).toDataURL(); badgeUrlCache.set(key, url); }
  return url;
}

/** Per-wonder look: a silhouette plus the monument's real material colour (marble white, red sandstone, gold leaf,
 *  Jaipur pink, bronze …), so wonders are recognisable at a glance instead of sharing one generic badge. */
export interface WonderLook { glyph: string; bg: string; fg: string }
const W = (glyph: string, bg: string, fg = "#fff8e8"): WonderLook => ({ glyph, bg, fg });
const MARBLE = "#f2efe6", RED_SST = "#b4472f", INK = "#4a3a2a";
export const WONDER_LOOK: Record<string, WonderLook> = {
  "taj-mahal": W("w-dome", MARBLE, "#7a6a55"), "red-fort": W("fort", RED_SST), "qutub-minar": W("w-minar", "#b0573a"),
  "humayuns-tomb": W("w-dome", "#a9523a", MARBLE), "lotus-temple": W("w-lotus", MARBLE, "#6a7a8a"), "india-gate": W("w-arch", "#c9a46a", "#3a2a10"), hampi: W("temple", "#8d7a62"),
  konark: W("temple", "#6e5844"), khajuraho: W("temple", "#c79a62", "#4a2e10"), ajanta: W("cave", "#8a6e4e"), ellora: W("temple", "#6f6152"),
  "golden-temple": W("w-dome", "#d4a017", "#5a3a00"), meenakshi: W("w-gopuram", "#c8553d", "#ffe08a"), brihadeeswarar: W("w-gopuram", "#b89a68", "#3a2a10"),
  sanchi: W("w-stupa", "#c8b28a", "#4a3a20"), sarnath: W("w-stupa", "#b0764e", "#3a2414"), mahabodhi: W("temple", "#a89060"), nalanda: W("monument", "#a0522d"),
  "jaisalmer-fort": W("fort", "#d8a94a", "#4a2e08"), "amber-fort": W("fort", "#e0b867", "#5a3a10"), "chittorgarh-fort": W("fort", "#9c8668"), kumbhalgarh: W("fort", "#8e7c64"),
  "hawa-mahal": W("w-lattice", "#e0846c"), "jantar-mantar": W("monument", "#d9984f", "#4a2a08"), "mysore-palace": W("w-dome", "#c9b48a", "#8a2a3a"),
  "gateway-of-india": W("w-arch", "#c9a46a", "#3a2a10"), "bandra-worli-sea-link": W("w-bridge", "#6a7884"), "cst-mumbai": W("w-dome", "#b07a4a"), elephanta: W("cave", "#6e6355"),
  "victoria-memorial": W("w-dome", MARBLE, "#5a6a7a"), "howrah-bridge": W("w-bridge", "#5f6b78"), "statue-of-unity": W("w-statue", "#8a5a32", "#ffe0b0"),
  charminar: W("w-minar", "#c9b38a", "#4a3a20"), golconda: W("fort", "#9a8b74"), "rani-ki-vav": W("w-stepwell", "#c4a46e", "#3a2a10"),
  champaner: W("w-dome", "#b59c72", "#3a2a10"), somnath: W("temple", "#e2c79a", "#5a3a10"), dwarkadhish: W("temple", "#d9b77e", "#5a3a10"),
  kedarnath: W("temple", "#8a8a86"), "vaishno-devi": W("cave", "#b8413a", "#ffe08a"), rameswaram: W("w-gopuram", "#c9b48a", "#4a3a20"),
  "shore-temple": W("temple", "#8a7a66"), "jagannath-puri": W("temple", "#ece6d6", "#8a2a1a"), "gol-gumbaz": W("w-dome", "#8e8a80"),
  "fatehpur-sikri": W("w-arch", RED_SST), bhimbetka: W("cave", "#8a6a4a"), shravanabelagola: W("w-statue", "#cfc6b5", INK),
  "tawang-monastery": W("temple", "#b8413a", "#ffd76a"), "agra-fort": W("fort", RED_SST), "churches-of-goa": W("w-arch", "#a8603a"),
  pattadakal: W("temple", "#b89a6a", "#3a2a10"), "darjeeling-railway": W("modern", "#2f5a3a"), "capitol-complex": W("modern", "#9a9a92", INK),
  "ahmedabad-old-city": W("w-dome", "#b59c72", "#3a2a10"), ramappa: W("temple", "#b07c5a"), dholavira: W("monument", "#c9a46a", "#3a2a10"),
  santiniketan: W("monument", "#b0623a"), "hoysala-belur": W("temple", "#6a6a60"), "charaideo-moidams": W("w-stupa", "#5a7a3a"), "maratha-forts": W("fort", "#6e6355"),
  // natural wonders: colour by what you would see there
  kaziranga: W("natural", "#4d7a3a"), sundarbans: W("national-park", "#2f6a4a"), "valley-of-flowers": W("natural", "#b05a8a"),
  "nanda-devi": W("natural", "#dfe6ee", "#3a4a5a"), kanchenjunga: W("natural", "#dfe6ee", "#3a4a5a"), "dal-lake": W("w-water", "#3a78a8"), pangong: W("w-water", "#2f86b8"),
  "living-root-bridges": W("national-park", "#5a7a3a"), "rann-of-kutch": W("w-water", "#e8e2d0", "#7a6a4a"), gir: W("tiger-reserve", "#b08a3a"),
  chilika: W("w-water", "#3a78a8"), loktak: W("w-water", "#3f8a90"), dudhsagar: W("w-water", "#3a8ac0"), "jog-falls": W("w-water", "#3a8ac0"),
  "western-ghats": W("national-park", "#3f7a3a"), keoladeo: W("bird", "#4a8a5a"), manas: W("national-park", "#3f7a3a"), "great-himalayan-np": W("natural", "#4a6a4a"),
};
const WONDER_KIND_LOOK: Record<string, WonderLook> = { monument: W("monument", "#8a5a3a"), temple: W("temple", "#b0703a"), fort: W("fort", "#8e3a2a"), modern: W("modern", "#4a5a6a"), natural: W("natural", "#3f7a3a") };
export const wonderLook = (id: string, kind: string): WonderLook => WONDER_LOOK[id] ?? WONDER_KIND_LOOK[kind] ?? W(kind, "#6a2a5a");
