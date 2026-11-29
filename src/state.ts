// Global app state + tiny event bus.

export type Mode = "map" | "history";
export interface Layers {
  cities: boolean; districts: boolean; wonders: boolean; resources: boolean; infra: boolean;
  rail: boolean; expressway: boolean; air: boolean; sea: boolean; rivers: boolean; grid: boolean;
  nature: boolean; peaks: boolean; sites: boolean; empires: boolean; labels: boolean;
  territory: boolean; yields: boolean; units: boolean; weather: boolean;
  admin: boolean; defence: boolean; hazards: boolean;
}
export type Selection =
  | { kind: "city"; id: string } | { kind: "state"; id: string } | { kind: "wonder"; id: string }
  | { kind: "site"; id: string } | { kind: "park"; id: string } | { kind: "infra"; id: string }
  | { kind: "resource"; id: string } | { kind: "empire"; id: string } | { kind: "peak"; id: string }
  | { kind: "district"; id: string } | { kind: "military"; id: string } | { kind: "hazard"; id: string } | null;
export type HighlightKind = "state" | "district" | "city";

export const app = {
  cx: 0, cy: 0, s: 0.3, // camera centre km, css px per km
  W: 800, H: 600, dpr: 1,
  lens: "terrain" as string,
  /** legend range filter: only places whose value falls in [lo, hi] (0..1 along the legend ramp) keep their colour */
  legendRange: null as null | [number, number],
  /** live hover / drag preview of the legend filter (not saved) */
  previewRange: null as null | [number, number],
  view3d: false,
  /** open advisor ("" = council list, null = drawer closed); mirrored into the URL hash */
  advisor: null as string | null,
  highlight: null as null | { kind: HighlightKind; ids: Set<string>; v: number },
  mode: "map" as Mode,
  year: 1600,
  /** election lenses: show the latest election held on or before this year (9999 = latest) */
  elYear: 9999,
  playing: false,
  layers: {
    cities: true, districts: true, wonders: true, resources: true, infra: true, rail: true, expressway: true, air: false, sea: true,
    rivers: true, grid: false, nature: true, peaks: true, sites: true, empires: true, labels: true,
    territory: true, yields: false, units: true, weather: true,
    admin: true, defence: false, hazards: false,
  } as Layers,
  yearTouched: false,
  reducedMotion: typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  debug: /[?&]debug\b/.test(location.search),
  selection: null as Selection,
  hoverCell: -1,
  dirty: true,
};
type Fn = () => void;
const subs = new Map<string, Fn[]>();
export function on(ev: string, fn: Fn) { (subs.get(ev) ?? subs.set(ev, []).get(ev)!).push(fn); }
export function emit(ev: string) { app.dirty = true; for (const f of subs.get(ev) ?? []) f(); }
