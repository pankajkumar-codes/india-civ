// Global app state + tiny event bus.
import { isPhone } from "./ui/device";

const prefersReducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Mode = "map" | "history";
export interface Layers {
  cities: boolean; districts: boolean; wonders: boolean; resources: boolean; infra: boolean;
  rail: boolean; roads: boolean; expressway: boolean; air: boolean; sea: boolean; rivers: boolean; grid: boolean;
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
  // Default layers: a calm first view (terrain, cities, borders, rail, rivers). Everything else is one tick away.
  // Animated units start off on phones (smooth scrolling) and when the OS asks for reduced motion; ticking the
  // layer always animates them, because that is an explicit request.
  layers: {
    cities: true, districts: false, wonders: true, resources: false, infra: false, rail: true, roads: false, expressway: false, air: false, sea: false,
    rivers: true, grid: false, nature: false, peaks: true, sites: true, empires: true, labels: true,
    territory: false, yields: false, units: !prefersReducedMotion && !isPhone(), weather: true,
    admin: true, defence: false, hazards: false,
  } as Layers,
  yearTouched: false,
  reducedMotion: prefersReducedMotion,
  debug: /[?&]debug\b/.test(location.search),
  selection: null as Selection,
  hoverCell: -1,
  dirty: true,
};
/** the layers a first visit starts with (Layers panel → Reset to default) */
export const DEFAULT_LAYERS: Readonly<Layers> = { ...app.layers };
/** the layer that draws each selectable kind's marker, for kinds whose layer can be off */
const SEL_LAYER: Partial<Record<NonNullable<Selection>["kind"], keyof Layers>> = {
  park: "nature", infra: "infra", resource: "resources", peak: "peaks", military: "defence", hazard: "hazards", district: "admin",
};
/** turn on the layer a selection's marker lives on, so a search pick, Pedia row or shared link never shows a bare ring */
export function showLayerFor(sel: Selection) {
  const k = sel ? SEL_LAYER[sel.kind] : undefined;
  if (k && !app.layers[k]) { app.layers[k] = true; emit("layers"); }
}
type Fn = () => void;
const subs = new Map<string, Fn[]>();
export function on(ev: string, fn: Fn) { (subs.get(ev) ?? subs.set(ev, []).get(ev)!).push(fn); }
export function emit(ev: string) { app.dirty = true; for (const f of subs.get(ev) ?? []) f(); }
