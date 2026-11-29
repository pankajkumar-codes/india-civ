// Map-style touch gestures for the 3D view (phones and tablets), replacing OrbitControls' touch handling:
//  - one finger drags the ground: the point under the finger stays under the finger (no jumps), with a short glide
//  - two fingers: pinch zooms toward the fingers, twist rotates, both fingers sliding up/down tilt, and the pair pans
//  - a quick tap is passed to onTap for picking
// Mouse and pen input are left to OrbitControls.
import * as THREE from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export interface TouchOpts {
  onTap?: (clientX: number, clientY: number) => void;
  /** called when a gesture starts (cancel fly-to animations etc.) */
  onStart?: () => void;
}

export function attachTouch(dom: HTMLElement, camera: THREE.PerspectiveCamera, controls: OrbitControls, opts: TouchOpts = {}) {
  const pts = new Map<number, { x: number; y: number }>();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3(), tmp = new THREE.Vector3(), off = new THREE.Vector3(), sph = new THREE.Spherical();
  let planeY = 0, tap: { x: number; y: number; t: number } | null = null, moved = false;
  let prev: { cx: number; cy: number; d: number; a: number } | null = null; // two-finger state
  let grab: THREE.Vector3 | null = null; // one-finger: ground point held under the finger
  let vel = new THREE.Vector2(), lastT = 0, glide = 0;

  const ground = (cx: number, cy: number, out: THREE.Vector3): boolean => {
    const r = dom.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    plane.constant = -planeY;
    if (!ray.ray.intersectPlane(plane, out)) return false;
    // ignore points absurdly far away (finger near the horizon)
    return out.distanceTo(camera.position) < camera.far * 0.8;
  };
  const shift = (dx: number, dz: number) => { controls.target.x += dx; controls.target.z += dz; camera.position.x += dx; camera.position.z += dz; };
  const sync = () => { camera.lookAt(controls.target); controls.update(); };

  function startOne(p: { x: number; y: number }) {
    prev = null; grab = null;
    planeY = controls.target.y;
    const g = new THREE.Vector3(); if (ground(p.x, p.y, g)) grab = g;
  }
  function startTwo() {
    const [a, b] = [...pts.values()];
    planeY = controls.target.y; grab = null;
    prev = { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y), a: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  const down = (e: PointerEvent) => {
    if (e.pointerType !== "touch") return;
    e.stopImmediatePropagation(); e.preventDefault();
    dom.setPointerCapture?.(e.pointerId);
    glide = 0; opts.onStart?.();
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { tap = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = false; startOne(pts.get(e.pointerId)!); vel.set(0, 0); lastT = performance.now(); }
    else { tap = null; if (pts.size === 2) startTwo(); }
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "touch" || !pts.has(e.pointerId)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) moved = true;
    if (pts.size === 1 && grab) {
      if (!moved) return;
      if (!ground(e.clientX, e.clientY, hit)) return;
      const dx = grab.x - hit.x, dz = grab.z - hit.z;
      shift(dx, dz); sync();
      const now = performance.now(), dt = Math.max(1, now - lastT); lastT = now;
      vel.set(dx / dt, dz / dt).multiplyScalar(0.6).add(vel.clone().multiplyScalar(0.4));
    } else if (pts.size >= 2 && prev) {
      const [a, b] = [...pts.values()];
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, d = Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)), ang = Math.atan2(b.y - a.y, b.x - a.x);
      // 1) pan with the midpoint
      const g0 = new THREE.Vector3(), g1 = new THREE.Vector3();
      if (ground(prev.cx, prev.cy, g0) && ground(cx, cy, g1)) shift(g0.x - g1.x, g0.z - g1.z);
      // 2) pinch zoom toward the midpoint's ground point
      const pivot = new THREE.Vector3();
      const hasPivot = ground(cx, cy, pivot);
      const ratio = prev.d / d;
      if (Math.abs(ratio - 1) > 0.002) {
        const dist = camera.position.distanceTo(controls.target);
        const nd = THREE.MathUtils.clamp(dist * ratio, controls.minDistance, controls.maxDistance), k = nd / dist;
        const c = hasPivot ? pivot : controls.target;
        camera.position.sub(c).multiplyScalar(k).add(c);
        controls.target.sub(c).multiplyScalar(k).add(c);
        controls.target.y = planeY; // keep the orbit centre on the ground
      }
      // 3) twist rotates around the vertical axis through the fingers
      let da = ang - prev.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      if (Math.abs(da) > 0.003) {
        const c = hasPivot ? pivot : controls.target, rot = new THREE.Matrix4().makeRotationY(da);
        camera.position.sub(c).applyMatrix4(rot).add(c);
        controls.target.sub(c).applyMatrix4(rot).add(c);
      }
      // 4) both fingers sliding up/down (little pinch) tilts
      const dy = cy - prev.cy;
      if (Math.abs(dy) > 0.5 && Math.abs(ratio - 1) < 0.02) {
        off.copy(camera.position).sub(controls.target); sph.setFromVector3(off);
        sph.phi = THREE.MathUtils.clamp(sph.phi - dy * 0.006, controls.minPolarAngle, controls.maxPolarAngle);
        off.setFromSpherical(sph); camera.position.copy(controls.target).add(off);
      }
      prev = { cx, cy, d, a: ang };
      sync();
    }
  };
  const up = (e: PointerEvent) => {
    if (e.pointerType !== "touch" || !pts.has(e.pointerId)) return;
    e.stopImmediatePropagation();
    pts.delete(e.pointerId);
    if (pts.size === 0) {
      if (tap && !moved && performance.now() - tap.t < 600) opts.onTap?.(e.clientX, e.clientY);
      else if (grab && performance.now() - lastT < 80 && vel.length() > 0.0005) glide = performance.now();
      tap = null; grab = null; prev = null;
    } else if (pts.size === 1) startOne([...pts.values()][0]); // lifted one of two fingers: continue as a drag
    else if (pts.size === 2) startTwo();
  };
  dom.addEventListener("pointerdown", down, { capture: true });
  dom.addEventListener("pointermove", move, { capture: true });
  dom.addEventListener("pointerup", up, { capture: true });
  dom.addEventListener("pointercancel", up, { capture: true });

  /** call once per frame: short glide after a flick */
  function update() {
    if (!glide) return;
    const t = performance.now() - glide;
    if (t > 700) { glide = 0; return; }
    const f = Math.exp(-t / 220) * 16; // ~16 ms frame
    shift(vel.x * f, vel.y * f); sync();
  }
  function dispose() {
    dom.removeEventListener("pointerdown", down, { capture: true });
    dom.removeEventListener("pointermove", move, { capture: true });
    dom.removeEventListener("pointerup", up, { capture: true });
    dom.removeEventListener("pointercancel", up, { capture: true });
  }
  return { update, dispose, active: () => pts.size > 0 || glide > 0 };
}
