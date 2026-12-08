// "Where are you from?" (#96): a small prompt that finds a visitor's city, district or state and flies there with its
// panel open. Shown once the intro card is closed with Explore, and from the intro's "Find your district" tile. It is
// not a dialog: ✕, Escape, or touching, clicking or focusing anything outside it puts it away for the rest of the visit
// (nothing is stored).
import { app, emit, on, showLayerFor } from "../state";
import { $, esc } from "./hud";
import { select } from "./panel";
import { findPlaces } from "./search";

/** a map pin, drawn rather than an emoji (which some fonts render as a thin stroke) */
export const PIN_SVG = `<svg class="pin" width="13" height="17" viewBox="0 0 14 18" aria-hidden="true"><path d="M7 1a6 6 0 0 0-6 6c0 4.6 6 10.2 6 10.2S13 11.6 13 7a6 6 0 0 0-6-6z" fill="currentColor"/><circle cx="7" cy="7" r="2.4" fill="#0d1626"/></svg>`;

let box: HTMLElement, inp: HTMLInputElement, list: HTMLElement;
let shown = false, done = false, active = 0;
let res: ReturnType<typeof findPlaces> = [];

export function initHometown() {
  box = document.createElement("div");
  box.id = "hometown"; box.hidden = true; box.setAttribute("role", "search"); box.setAttribute("aria-label", "Find your hometown");
  box.innerHTML = `<label for="htInput">${PIN_SVG} Where are you from?</label>
    <div class="ht-row"><input id="htInput" type="text" role="combobox" aria-controls="htList" aria-autocomplete="list" aria-expanded="false" placeholder="Your city or district" autocomplete="off" spellcheck="false" enterkeyhint="go" />
    <button type="button" class="btn round x" id="htClose" aria-label="Close" title="Close" data-track="hometown-close">✕</button></div>
    <div id="htList" role="listbox" aria-label="Places"></div>`;
  // right after the top bar in the DOM, where it shows on screen, so Tab and Shift+Tab move to the controls around it
  $("topbar").after(box);
  inp = $<HTMLInputElement>("htInput"); list = $("htList");
  const mark = () => {
    list.querySelectorAll(".res[data-i]").forEach((el, i) => { el.classList.toggle("active", i === active); el.setAttribute("aria-selected", String(i === active)); });
    if (res.length) inp.setAttribute("aria-activedescendant", `ht-${active}`); else inp.removeAttribute("aria-activedescendant");
  };
  const render = () => {
    res = findPlaces(inp.value); active = 0;
    const open = inp.value.trim() !== "";
    list.innerHTML = !open ? "" : res.length ? res.map((r, i) => `<div class="res" data-i="${i}" id="ht-${i}" role="option" data-track="hometown-pick"><img src="${r.icon()}" alt=""><span class="nm">${esc(r.name)}</span><span class="sub">${esc(r.sub)}</span></div>`).join("")
      : `<div class="res" role="option" aria-disabled="true"><span class="sub" style="margin:0">No city, district or state by that name</span></div>`;
    list.classList.toggle("open", open); inp.setAttribute("aria-expanded", String(open)); mark();
  };
  const go = (i: number) => {
    const r = res[i]; if (!r) return;
    closeHometown();
    if (app.mode !== "map") { app.mode = "map"; emit("mode"); }
    showLayerFor(r.sel); select(r.sel); // flies there and opens its panel
  };
  // closed by the visitor from the prompt itself: keyboard focus goes on to search, the next way to find a place
  const dismiss = () => { const had = box.contains(document.activeElement); closeHometown(); if (had) { const s = $("search"); (s.getClientRects().length ? s : $("btnSearch")).focus(); } };
  inp.addEventListener("input", render);
  inp.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (res.length) { active = (active + (e.key === "ArrowDown" ? 1 : res.length - 1)) % res.length; mark(); } }
    // Enter clicks the highlighted row, so a keyboard pick runs (and is counted, data-track) the same way as a click
    else if (e.key === "Enter") { e.preventDefault(); list.querySelector<HTMLElement>(`#ht-${active}`)?.click(); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); dismiss(); }
  });
  list.addEventListener("pointerdown", (e) => { if ((e.target as HTMLElement).closest(".res[data-i]")) e.preventDefault(); });
  list.addEventListener("click", (e) => { const el = (e.target as HTMLElement).closest<HTMLElement>(".res[data-i]"); if (el) go(+el.dataset.i!); });
  // a click or tap on ✕ also focuses it (mousedown), but only a key press on it means "carry on from the keyboard"
  $("htClose").addEventListener("click", (e) => (e.detail === 0 ? dismiss() : closeHometown()));
  // the visitor went elsewhere: anything touched, clicked or focused outside the prompt (the map, a drag on it, search, a
  // chip, a lens, a menu), or Escape wherever focus is, puts it away for the rest of the visit
  document.addEventListener("pointerdown", (e) => { if (!box.contains(e.target as Node)) closeHometown(); }, true);
  document.addEventListener("focusin", (e) => { if (e.target !== document.body && !box.contains(e.target as Node)) closeHometown(); });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeHometown(); });
  on("select", () => { if (app.selection) closeHometown(); });
  on("mode", () => closeHometown()); on("lens", () => closeHometown()); on("view3d", () => closeHometown());
}

/** a view already open on top of the map (a dialog, the Advisors drawer, or a place's panel), e.g. from a pasted link;
 * the panel only counts when asked, as the prompt moves beside it */
export function openView(panel = true): HTMLElement | null {
  return document.querySelector<HTMLElement>(".modal:not([hidden])") ?? document.querySelector<HTMLElement>("aside.adv:not([hidden])")
    ?? (panel && app.selection && !$("panel").hidden ? $("panel") : null);
}
/** move focus into such a view: its text field from the keyboard, else a button, so a tap does not pop up a phone's keyboard */
export function focusView(v: HTMLElement, kb: boolean) {
  ((kb && v.querySelector<HTMLElement>("input:not([type=hidden])")) || v.querySelector<HTMLElement>("button"))?.focus();
}

/** show the prompt (once per visit unless asked for by the "Find your district" tile); focus moves into it if asked.
 * Never over a view a pasted link opened (/#quiz, an advisor, a place's panel): it would cover it and take focus. The
 * tile may open it while a place's panel is open: the prompt then sits beside the panel (style.css), never over it.
 * Returns whether it was shown. */
export function openHometown(focus: boolean, again = false): boolean {
  if (!box || (done && !again) || app.view3d || openView(!again)) return false;
  done = false; shown = true; box.hidden = false; inp.value = ""; list.innerHTML = ""; list.classList.remove("open");
  if (focus) inp.focus({ preventScroll: true });
  return true;
}
export function closeHometown() {
  if (!shown) return;
  shown = false; done = true; box.hidden = true; list.classList.remove("open"); inp.setAttribute("aria-expanded", "false");
  if (box.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
}
