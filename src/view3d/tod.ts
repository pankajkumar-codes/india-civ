// Time-of-day keyframes: t in [0,3] = dawn -> noon -> dusk -> night.
import * as THREE from "three";

export interface Tod {
  elev: number; az: number; // sun elevation / azimuth in degrees (az 0 = from south (+z), 90 = from east (+x))
  sun: string; sunI: number; sky: string; ground: string; hemiI: number;
  top: string; horizon: string; deep: string; shallow: string; night: number;
}
const K: Tod[] = [
  { elev: 13, az: 105, sun: "#ffbf86", sunI: 2.1, sky: "#9fb4d8", ground: "#5a4a3c", hemiI: 0.95, top: "#5d7fb5", horizon: "#f2b48a", deep: "#1d4466", shallow: "#4d97a8", night: 0.15 },
  { elev: 58, az: 25, sun: "#fff6e6", sunI: 2.6, sky: "#cfe2f5", ground: "#6b6450", hemiI: 1.15, top: "#3f74b8", horizon: "#cfe0ee", deep: "#174a74", shallow: "#2f8aa0", night: 0 },
  { elev: 10, az: -100, sun: "#ff9a5c", sunI: 2.0, sky: "#b49ac2", ground: "#4f3b33", hemiI: 0.85, top: "#4a5d9a", horizon: "#f59a6a", deep: "#213e5e", shallow: "#527f94", night: 0.3 },
  { elev: 42, az: -35, sun: "#9db4e8", sunI: 0.8, sky: "#3a4c80", ground: "#1a1e2a", hemiI: 0.7, top: "#040916", horizon: "#16223f", deep: "#0a1a2e", shallow: "#14344a", night: 1 },
];
const ca = new THREE.Color(), cb = new THREE.Color();
export function lerpColor(out: THREE.Color, a: string, b: string, f: number) { return out.copy(ca.set(a)).lerp(cb.set(b), f); }
export interface TodState { sunDir: THREE.Vector3; sun: THREE.Color; sunI: number; sky: THREE.Color; ground: THREE.Color; hemiI: number; top: THREE.Color; horizon: THREE.Color; deep: THREE.Color; shallow: THREE.Color; night: number }
export function sampleTod(t: number, o?: TodState): TodState {
  const s: TodState = o ?? { sunDir: new THREE.Vector3(), sun: new THREE.Color(), sunI: 0, sky: new THREE.Color(), ground: new THREE.Color(), hemiI: 0, top: new THREE.Color(), horizon: new THREE.Color(), deep: new THREE.Color(), shallow: new THREE.Color(), night: 0 };
  t = Math.max(0, Math.min(3, t));
  const i = Math.min(2, Math.floor(t)), f = t - i, a = K[i], b = K[i + 1];
  const L = (x: number, y: number) => x + (y - x) * f;
  const el = THREE.MathUtils.degToRad(L(a.elev, b.elev)), az = THREE.MathUtils.degToRad(L(a.az, b.az));
  s.sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).normalize();
  lerpColor(s.sun, a.sun, b.sun, f); s.sunI = L(a.sunI, b.sunI);
  lerpColor(s.sky, a.sky, b.sky, f); lerpColor(s.ground, a.ground, b.ground, f); s.hemiI = L(a.hemiI, b.hemiI);
  lerpColor(s.top, a.top, b.top, f); lerpColor(s.horizon, a.horizon, b.horizon, f);
  lerpColor(s.deep, a.deep, b.deep, f); lerpColor(s.shallow, a.shallow, b.shallow, f);
  s.night = L(a.night, b.night);
  return s;
}
export const TOD_LABEL = (t: number) => ["Dawn", "Noon", "Dusk", "Night"][Math.round(Math.max(0, Math.min(3, t)))];
