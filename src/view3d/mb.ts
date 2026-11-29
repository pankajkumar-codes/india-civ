// Low-poly procedural model builder: three.js primitives, per-vertex colours, merged per material kind.
// Models are authored in METRES with north = -z, east = +x, y = 0 at the ground pad top.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type MK = "stone" | "metal" | "water" | "lamp";
export const KINDS: MK[] = ["stone", "metal", "water", "lamp"];
const UP = new THREE.Vector3(0, 1, 0);
const tc = new THREE.Color();
const V2 = (r: number, y: number) => new THREE.Vector2(r, y);

/** deterministic PRNG */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class MB {
  /** trimmed variant: builders skip grounds (pads, gardens, outbuildings) */
  compact = false;
  parts: Record<MK, THREE.BufferGeometry[]> = { stone: [], metal: [], water: [], lamp: [] };
  m = new THREE.Matrix4();
  private st: THREE.Matrix4[] = [];

  push(x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = sx, sz = sx) {
    this.st.push(this.m);
    const t = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(sx, sy, sz));
    this.m = this.m.clone().multiply(t);
    return this;
  }
  pop() { this.m = this.st.pop() ?? new THREE.Matrix4(); return this; }

  add(g: THREE.BufferGeometry, col: THREE.ColorRepresentation, k: MK = "stone") {
    const h = g.index ? g.toNonIndexed() : g;
    if (h !== g) g.dispose();
    for (const n of Object.keys(h.attributes)) if (n !== "position" && n !== "normal") h.deleteAttribute(n);
    if (!h.attributes.normal) h.computeVertexNormals();
    h.applyMatrix4(this.m);
    tc.set(col);
    const n = h.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = tc.r; c[i * 3 + 1] = tc.g; c[i * 3 + 2] = tc.b; }
    h.setAttribute("color", new THREE.BufferAttribute(c, 3));
    this.parts[k].push(h);
    return this;
  }
  /** box with its bottom at y */
  box(w: number, h: number, d: number, x: number, y: number, z: number, col: THREE.ColorRepresentation, k?: MK, ry = 0) {
    const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); return this.add(g, col, k);
  }
  /** cylinder / frustum with its bottom at y */
  cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, col: THREE.ColorRepresentation, seg = 12, k?: MK, open = false) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open); g.translate(x, y + h / 2, z); return this.add(g, col, k);
  }
  cone(r: number, h: number, x: number, y: number, z: number, col: THREE.ColorRepresentation, seg = 8, k?: MK) {
    const g = new THREE.ConeGeometry(r, h, seg); g.translate(x, y + h / 2, z); return this.add(g, col, k);
  }
  sphere(r: number, x: number, y: number, z: number, col: THREE.ColorRepresentation, seg = 10, k?: MK, sy = 1) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1)); g.scale(1, sy, 1); g.translate(x, y, z); return this.add(g, col, k);
  }
  /** hemisphere dome, base at y */
  dome(r: number, x: number, y: number, z: number, col: THREE.ColorRepresentation, seg = 14, k?: MK, sy = 1) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(3, seg >> 2), 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, sy, 1); g.translate(x, y, z); return this.add(g, col, k);
  }
  /** lathe from [radius, y] pairs, base at y */
  lathe(pts: [number, number][], x: number, y: number, z: number, col: THREE.ColorRepresentation, seg = 16, k?: MK, phiStart = 0, phiLen = Math.PI * 2) {
    const g = new THREE.LatheGeometry(pts.map(([r, yy]) => V2(Math.max(r, 0), yy)), seg, phiStart, phiLen); g.translate(x, y, z); return this.add(g, col, k);
  }
  /** Mughal onion dome: max radius r, height h, base at y */
  onion(r: number, h: number, x: number, y: number, z: number, col: THREE.ColorRepresentation, seg = 16, k?: MK) {
    const P: [number, number][] = [[0.8, 0], [0.94, 0.09], [1.0, 0.23], [0.98, 0.38], [0.88, 0.54], [0.7, 0.68], [0.47, 0.8], [0.25, 0.89], [0.11, 0.95], [0.05, 0.99], [0, 1]];
    return this.lathe(P.map(([a, b]) => [a * r, b * h]), x, y, z, col, seg, k);
  }
  torus(R: number, t: number, x: number, y: number, z: number, col: THREE.ColorRepresentation, seg = 16, k?: MK) {
    const g = new THREE.TorusGeometry(R, t, 4, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z); return this.add(g, col, k);
  }
  /** flat arch panel (pointed or round) facing direction ry (0 = +z), bottom at y */
  arch(w: number, h: number, x: number, y: number, z: number, ry: number, col: THREE.ColorRepresentation, round = false, k?: MK) {
    const g = new THREE.ShapeGeometry(archShape(w, h, round), 4); g.rotateY(ry); g.translate(x, y, z); return this.add(g, col, k);
  }
  /** square-ish extruded prism from a 2D outline (x, z) points; bottom at y */
  prism(pts: [number, number][], h: number, y: number, col: THREE.ColorRepresentation, k?: MK) {
    const s = new THREE.Shape(); pts.forEach(([a, b], i) => (i ? s.lineTo(a, -b) : s.moveTo(a, -b)));
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return this.add(g, col, k);
  }
  /** thin bar between two points */
  beam(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, t: number, col: THREE.ColorRepresentation, k?: MK) {
    const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2), d = b.clone().sub(a), L = d.length();
    if (L < 1e-6) return this;
    const g = new THREE.BoxGeometry(t, L, t);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    g.translate((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    return this.add(g, col, k);
  }
  ico(r: number, x: number, y: number, z: number, col: THREE.ColorRepresentation, sx = 1, sy = 1, sz = 1, k?: MK, rot = 0) {
    const g = new THREE.IcosahedronGeometry(r, 0); g.scale(sx, sy, sz); g.rotateY(rot); g.translate(x, y, z); return this.add(g, col, k);
  }
  /** run fn four times, rotated 90deg about (cx, cz): +z is the outward face inside fn */
  faces4(fn: (k: number) => void, cx = 0, cz = 0) {
    for (let k = 0; k < 4; k++) { this.push(cx, 0, cz, (k * Math.PI) / 2); fn(k); this.pop(); }
    return this;
  }
  /** merge per material kind; root scale (e.g. metres -> world units) baked in */
  /** merge per material; `scale` = world units per metre, `fix` = optional per-axis real-dimension correction */
  build(scale = 1, fix?: readonly [number, number, number]): Partial<Record<MK, THREE.BufferGeometry>> {
    const out: Partial<Record<MK, THREE.BufferGeometry>> = {};
    for (const k of KINDS) {
      const list = this.parts[k]; if (!list.length) continue;
      const g = mergeGeometries(list, false); list.forEach((x) => x.dispose());
      if (!g) continue;
      if (fix) g.scale(scale * fix[0], scale * fix[1], scale * fix[2]);
      else if (scale !== 1) g.scale(scale, scale, scale);
      g.computeBoundingBox(); g.computeBoundingSphere();
      out[k] = g;
    }
    this.parts = { stone: [], metal: [], water: [], lamp: [] };
    return out;
  }
}

export function archShape(w: number, h: number, round = false): THREE.Shape {
  const s = new THREE.Shape(), hw = w / 2;
  if (round) {
    const hs = Math.max(0, h - hw);
    s.moveTo(-hw, 0); s.lineTo(-hw, hs); s.absarc(0, hs, hw, Math.PI, 0, true); s.lineTo(hw, 0); s.closePath();
  } else {
    const hs = Math.max(0, h - w * 0.62);
    s.moveTo(-hw, 0); s.lineTo(-hw, hs);
    s.quadraticCurveTo(-hw, hs + (h - hs) * 0.62, 0, h);
    s.quadraticCurveTo(hw, hs + (h - hs) * 0.62, hw, hs);
    s.lineTo(hw, 0); s.closePath();
  }
  return s;
}

/** modulate a radially symmetric geometry's radius by f(theta) (flutes, square plans) */
export function radialMod(g: THREE.BufferGeometry, f: (th: number) => number) {
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < 1e-6) continue;
    const th = Math.atan2(z, x), k = f(th); p.setX(i, x * k); p.setZ(i, z * k);
  }
  p.needsUpdate = true; g.deleteAttribute("normal"); g.computeVertexNormals();
  return g;
}
/** rounded-square plan factor */
export const squarish = (e = 0.85) => (th: number) => 1 / Math.pow(Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th))), e);
