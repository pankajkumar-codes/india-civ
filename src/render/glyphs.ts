// Procedural per-hex terrain glyphs. All coordinates are world km; u = hex radius (km); lw = 1 screen px in km.
import { Terrain } from "../core/types";
import { hash2 } from "../core/world";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

function peak(ctx: C, px: number, py: number, w: number, ht: number, lw: number, snow: number, rock: [string, string]) {
  ctx.beginPath(); ctx.moveTo(px - w / 2, py); ctx.lineTo(px, py - ht); ctx.lineTo(px + w * 0.08, py); ctx.closePath();
  ctx.fillStyle = rock[0]; ctx.fill();
  ctx.beginPath(); ctx.moveTo(px, py - ht); ctx.lineTo(px + w / 2, py); ctx.lineTo(px + w * 0.08, py); ctx.closePath();
  ctx.fillStyle = rock[1]; ctx.fill();
  if (snow > 0) {
    const f = snow; const sy = py - ht * (1 - f);
    ctx.beginPath(); ctx.moveTo(px - (w / 2) * f, sy); ctx.lineTo(px, py - ht); ctx.lineTo(px + (w / 2) * f, sy);
    ctx.lineTo(px + (w / 4) * f, sy - ht * 0.05); ctx.lineTo(px + w * 0.04, sy + ht * 0.07); ctx.lineTo(px - (w / 5) * f, sy - ht * 0.04); ctx.closePath();
    ctx.fillStyle = "#f7f9fb"; ctx.fill();
    ctx.beginPath(); ctx.moveTo(px, py - ht); ctx.lineTo(px + (w / 2) * f, sy); ctx.lineTo(px + (w / 4) * f, sy - ht * 0.05); ctx.lineTo(px + w * 0.04, sy + ht * 0.07); ctx.closePath();
    ctx.fillStyle = "#c9d6e2"; ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(px - w / 2, py); ctx.lineTo(px, py - ht); ctx.lineTo(px + w / 2, py);
  ctx.strokeStyle = "rgba(40,30,25,0.55)"; ctx.lineWidth = lw * 0.9; ctx.stroke();
}
function conifer(ctx: C, x: number, y: number, s: number, lw: number, dark: string, light: string) {
  ctx.fillStyle = "#5a3d22"; ctx.fillRect(x - s * 0.06, y - s * 0.05, s * 0.12, s * 0.22);
  for (let t = 0; t < 2; t++) {
    const by = y - t * s * 0.32, w = s * (0.5 - t * 0.12), h = s * 0.55;
    ctx.beginPath(); ctx.moveTo(x - w / 2, by); ctx.lineTo(x, by - h); ctx.lineTo(x + w / 2, by); ctx.closePath(); ctx.fillStyle = dark; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - w / 2, by); ctx.lineTo(x, by - h); ctx.lineTo(x, by); ctx.closePath(); ctx.fillStyle = light; ctx.fill();
  }
  void lw;
}
function blob(ctx: C, x: number, y: number, r: number, dark: string, light: string) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = dark; ctx.fill();
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, TAU); ctx.fillStyle = light; ctx.fill();
}
function tuft(ctx: C, x: number, y: number, s: number) {
  ctx.moveTo(x - s * 0.5, y - s * 0.7); ctx.lineTo(x, y); ctx.lineTo(x + s * 0.5, y - s * 0.75); ctx.moveTo(x, y); ctx.lineTo(x + s * 0.05, y - s);
}
const JIT = [[-0.38, -0.12], [0.28, -0.32], [0.05, 0.12], [-0.22, 0.4], [0.38, 0.3], [-0.05, -0.45], [0.48, -0.02], [-0.48, 0.15]];

/** detail: 0 = tiny (hex < 20px), 1 = normal */
export function drawGlyph(ctx: C, t: number, x: number, y: number, u: number, lw: number, c: number, r: number, elev: number, detail: number) {
  const h = hash2(c, r), h2 = hash2(r + 17, c + 3);
  switch (t) {
    case Terrain.Mountains: case Terrain.Snow: {
      const snowy = t === Terrain.Snow ? 0.62 : elev > 4200 ? 0.42 : elev > 3000 ? 0.25 : 0;
      const rock: [string, string] = t === Terrain.Snow ? ["#dfe6ec", "#aebccb"] : ["#a89a88", "#6e6153"];
      const ox = (h - 0.5) * u * 0.2;
      if (detail) peak(ctx, x + ox - u * 0.42, y + u * 0.42, u * 0.75, u * 0.62, lw, snowy * 0.8, rock);
      peak(ctx, x + ox + u * 0.05, y + u * 0.3, u * 1.0, u * (0.95 + h2 * 0.2), lw, snowy, rock);
      if (detail) peak(ctx, x + ox + u * 0.45, y + u * 0.5, u * 0.6, u * 0.5, lw, snowy * 0.7, rock);
      break;
    }
    case Terrain.Hills: {
      for (let k = 0; k < (detail ? 3 : 2); k++) {
        const bx = x + (k - 1) * u * 0.42 + (h - 0.5) * u * 0.15, by = y + u * (k === 1 ? 0.05 : 0.32), w = u * (k === 1 ? 0.62 : 0.48);
        ctx.beginPath(); ctx.ellipse(bx, by, w, w * 0.62, 0, Math.PI, TAU); ctx.closePath(); ctx.fillStyle = "#7f8048"; ctx.fill();
        ctx.beginPath(); ctx.ellipse(bx, by, w, w * 0.62, 0, Math.PI * 1.05, Math.PI * 1.55); ctx.strokeStyle = "rgba(240,235,180,0.55)"; ctx.lineWidth = lw * 1.4; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(bx, by, w, w * 0.62, 0, Math.PI * 1.6, TAU); ctx.strokeStyle = "rgba(50,45,20,0.45)"; ctx.lineWidth = lw; ctx.stroke();
      }
      break;
    }
    case Terrain.Forest: {
      const n = detail ? 6 : 3;
      for (let k = 0; k < n; k++) { const j = JIT[(k + ((h * 8) | 0)) % 8]; conifer(ctx, x + j[0] * u * 1.05, y + j[1] * u + u * 0.25, u * (0.42 + hash2(c + k, r) * 0.15), lw, "#2f5a26", "#4f8a3a"); }
      break;
    }
    case Terrain.Jungle: {
      const n = detail ? 8 : 4;
      for (let k = 0; k < n; k++) { const j = JIT[(k + ((h * 8) | 0)) % 8]; blob(ctx, x + j[0] * u, y + j[1] * u, u * (0.2 + hash2(c, r + k) * 0.08), "#1f4f23", "#3f8a3c"); }
      if (detail) { // palm
        const px = x + (h2 - 0.5) * u * 0.5, py = y + u * 0.2;
        ctx.beginPath(); ctx.moveTo(px, py + u * 0.2); ctx.quadraticCurveTo(px + u * 0.08, py - u * 0.1, px + u * 0.02, py - u * 0.35); ctx.strokeStyle = "#6b4a2a"; ctx.lineWidth = lw * 1.5; ctx.stroke();
        ctx.beginPath();
        for (let a = 0; a < 5; a++) { const an = Math.PI * (1.0 + a * 0.25); ctx.moveTo(px + u * 0.02, py - u * 0.35); ctx.quadraticCurveTo(px + Math.cos(an) * u * 0.18, py - u * 0.45, px + Math.cos(an) * u * 0.28, py - u * 0.35 - Math.sin(an) * u * 0.1); }
        ctx.strokeStyle = "#5fae4a"; ctx.lineWidth = lw * 1.3; ctx.stroke();
      }
      break;
    }
    case Terrain.Farmland: {
      const ang = h < 0.5 ? 0.35 : -0.5, ca = Math.cos(ang), sa = Math.sin(ang), rad = u * 0.72;
      ctx.beginPath();
      for (let d = -rad + u * 0.12; d < rad; d += u * (detail ? 0.16 : 0.24)) {
        const hl = Math.sqrt(rad * rad - d * d);
        ctx.moveTo(x - sa * d - ca * hl, y + ca * d - sa * hl); ctx.lineTo(x - sa * d + ca * hl, y + ca * d + sa * hl);
      }
      ctx.strokeStyle = "rgba(70,85,25,0.45)"; ctx.lineWidth = lw * 1.1; ctx.stroke();
      if (detail) {
        const px = x + (h2 - 0.5) * u * 0.6, py = y + (h - 0.5) * u * 0.5;
        ctx.save(); ctx.translate(px, py); ctx.rotate(ang); ctx.fillStyle = h2 > 0.5 ? "rgba(220,200,90,0.55)" : "rgba(120,150,50,0.5)"; ctx.fillRect(-u * 0.22, -u * 0.16, u * 0.44, u * 0.32); ctx.restore();
      }
      break;
    }
    case Terrain.Desert: {
      for (let k = 0; k < (detail ? 3 : 2); k++) {
        const by = y + (k - 1) * u * 0.38 + (h - 0.5) * u * 0.1, bx = x + (h2 - 0.5) * u * 0.3 + (k % 2) * u * 0.15, w = u * 0.55;
        ctx.beginPath(); ctx.moveTo(bx - w, by + u * 0.08); ctx.quadraticCurveTo(bx - w * 0.2, by - u * 0.22, bx + w * 0.7, by + u * 0.05);
        ctx.strokeStyle = "rgba(255,240,200,0.8)"; ctx.lineWidth = lw * 1.3; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx - w * 0.1, by - u * 0.07); ctx.quadraticCurveTo(bx + w * 0.4, by + u * 0.02, bx + w * 0.7, by + u * 0.05);
        ctx.strokeStyle = "rgba(160,110,50,0.5)"; ctx.lineWidth = lw * 1.2; ctx.stroke();
      }
      break;
    }
    case Terrain.SaltFlat: {
      ctx.beginPath(); let px = x - u * 0.5, py = y + (h - 0.5) * u * 0.4; ctx.moveTo(px, py);
      for (let k = 0; k < 5; k++) { px += u * 0.22; py += (hash2(c + k, r) - 0.5) * u * 0.4; ctx.lineTo(px, py); if (k === 2) { ctx.moveTo(px, py); ctx.lineTo(px + u * 0.05, py - u * 0.35); ctx.moveTo(px, py); } }
      ctx.moveTo(x - u * 0.2, y - u * 0.5); ctx.lineTo(x - u * 0.1, y - u * 0.1); ctx.lineTo(x - u * 0.35, y + u * 0.3);
      ctx.strokeStyle = "rgba(140,130,115,0.6)"; ctx.lineWidth = lw; ctx.stroke();
      break;
    }
    case Terrain.Scrub: {
      for (let k = 0; k < (detail ? 6 : 3); k++) { const j = JIT[(k * 3 + ((h * 8) | 0)) % 8]; blob(ctx, x + j[0] * u, y + j[1] * u, u * 0.085, "#6b6a32", "#9b9a52"); }
      break;
    }
    case Terrain.Mangrove: {
      for (let k = 0; k < (detail ? 4 : 2); k++) {
        const j = JIT[(k * 2 + ((h * 8) | 0)) % 8], tx = x + j[0] * u, ty = y + j[1] * u;
        ctx.beginPath(); for (let a = -1; a <= 1; a++) { ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + a * u * 0.12, ty + u * 0.02, tx + a * u * 0.16, ty + u * 0.16); }
        ctx.strokeStyle = "#4a3a24"; ctx.lineWidth = lw; ctx.stroke();
        blob(ctx, tx, ty - u * 0.06, u * 0.14, "#25553a", "#3f8058");
      }
      break;
    }
    case Terrain.Marsh: {
      ctx.beginPath(); ctx.ellipse(x - u * 0.15, y + u * 0.15, u * 0.32, u * 0.12, 0, 0, TAU); ctx.ellipse(x + u * 0.3, y - u * 0.25, u * 0.2, u * 0.08, 0, 0, TAU);
      ctx.fillStyle = "rgba(70,120,140,0.6)"; ctx.fill();
      if (detail) {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) { const rx = x + (k - 2.5) * u * 0.14, ry = y + u * (0.05 + (k % 2) * 0.1); ctx.moveTo(rx, ry); ctx.lineTo(rx + u * 0.03, ry - u * 0.3); }
        ctx.strokeStyle = "#3d5a2a"; ctx.lineWidth = lw; ctx.stroke();
      }
      break;
    }
    case Terrain.Plains: case Terrain.Grassland: {
      if (!detail) break;
      ctx.beginPath();
      for (let k = 0; k < 3; k++) { const j = JIT[(k * 3 + ((h * 8) | 0)) % 8]; tuft(ctx, x + j[0] * u, y + j[1] * u, u * 0.16); }
      ctx.strokeStyle = t === Terrain.Plains ? "rgba(110,95,40,0.6)" : "rgba(50,90,30,0.6)"; ctx.lineWidth = lw; ctx.stroke();
      if (t === Terrain.Grassland && h2 > 0.6) { ctx.fillStyle = "#f2e27a"; ctx.beginPath(); ctx.arc(x + u * 0.3, y + u * 0.3, u * 0.04, 0, TAU); ctx.arc(x - u * 0.35, y - u * 0.05, u * 0.035, 0, TAU); ctx.fill(); }
      break;
    }
    case Terrain.ColdDesert: {
      ctx.beginPath(); ctx.moveTo(x - u * 0.55, y + u * 0.25); ctx.lineTo(x - u * 0.1, y - u * 0.25); ctx.lineTo(x + u * 0.15, y); ctx.lineTo(x + u * 0.35, y - u * 0.15); ctx.lineTo(x + u * 0.6, y + u * 0.25); ctx.closePath();
      ctx.fillStyle = "#a68c6e"; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - u * 0.1, y - u * 0.25); ctx.lineTo(x + u * 0.15, y); ctx.lineTo(x + u * 0.35, y - u * 0.15); ctx.lineTo(x + u * 0.6, y + u * 0.25); ctx.lineTo(x, y + u * 0.25); ctx.closePath(); ctx.fillStyle = "#8a7258"; ctx.fill();
      if (detail) { ctx.fillStyle = "#7c6a58"; ctx.beginPath(); ctx.ellipse(x - u * 0.3, y + u * 0.45, u * 0.06, u * 0.04, 0, 0, TAU); ctx.ellipse(x + u * 0.25, y + u * 0.5, u * 0.05, u * 0.03, 0, 0, TAU); ctx.fill(); }
      break;
    }
    case Terrain.Beach: {
      if (!detail) break;
      ctx.fillStyle = "rgba(170,140,80,0.55)"; ctx.beginPath();
      for (let k = 0; k < 6; k++) { const j = JIT[(k + ((h * 8) | 0)) % 8]; ctx.moveTo(x + j[0] * u + u * 0.03, y + j[1] * u); ctx.arc(x + j[0] * u, y + j[1] * u, u * 0.03, 0, TAU); }
      ctx.fill();
      break;
    }
    case Terrain.Ocean: case Terrain.Coast: case Terrain.Lake: {
      if (h > (t === Terrain.Ocean ? 0.22 : 0.4)) break;
      const wx = x + (h2 - 0.5) * u * 0.6, wy = y + (h - 0.2) * u, s = u * 0.18;
      ctx.beginPath(); ctx.moveTo(wx - 2 * s, wy); ctx.quadraticCurveTo(wx - s, wy - s, wx, wy); ctx.quadraticCurveTo(wx + s, wy - s, wx + 2 * s, wy);
      ctx.strokeStyle = t === Terrain.Ocean ? "rgba(170,210,235,0.28)" : "rgba(220,240,250,0.35)"; ctx.lineWidth = lw * 1.2; ctx.stroke();
      break;
    }
  }
}
