// Device / layout class detection, shared by CSS (classes on <html>) and JS. No imports: loaded first by main.ts.
//   html.phone  — compact phone layout (portrait phones, and landscape phones with a short screen)
//   html.land   — phone in landscape (side panel instead of bottom sheet)
//   html.touch  — primary pointer is coarse (bigger hit targets)
const mm = (q: string) => (typeof matchMedia === "function" ? matchMedia(q) : null);
const mqPhone = mm("(max-width: 640px), (pointer: coarse) and (max-height: 500px)");
const mqCoarse = mm("(pointer: coarse)");
export const isPhone = () => !!mqPhone?.matches;
/** landscape phone: wide enough for a side panel next to the map */
export const isLand = () => isPhone() && window.innerWidth > 640 && window.innerWidth > window.innerHeight;
export const isTouch = () => !!mqCoarse?.matches;
/** small screen: fewer animated sprites */
export const isSmall = () => window.innerWidth * window.innerHeight < 700_000;
export function applyDeviceClasses() {
  const r = document.documentElement;
  r.classList.toggle("phone", isPhone()); r.classList.toggle("land", isLand()); r.classList.toggle("touch", isTouch());
}
applyDeviceClasses();
window.addEventListener("resize", applyDeviceClasses);
mqPhone?.addEventListener?.("change", applyDeviceClasses);
