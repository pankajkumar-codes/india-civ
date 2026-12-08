// Visit and feature counts (#94), web build on the Cloudflare site only. Sends anonymous counts to the site's own
// /e endpoint (worker/index.js), which writes them to Workers Analytics Engine; nothing goes to another company.
// What is sent: which features a page load opened (lens names, panel kinds, 3D, history, share and so on), the
// referring site's host name (or "site-pages" when it was our own state and city pages), a utm_source tag, phone/tablet/desktop, the window size, the seconds until the
// visitor first left the tab, and the same random per-page-load visit ID the failure reporter uses. No cookies,
// no stored IDs, no IP address, nothing the visitor typed. See docs/ANALYTICS.md.
//
// Requests: one when the page opens (the page view), then one each time the tab is hidden with anything new.
// Each event and detail is counted once per page load, so counts mean "page loads that did this".
// The owner can stop their own browser being counted by opening the site with #count=off (#count=on undoes it).
import { visit, enabled as reportsOn } from "./report";
import { app, on } from "../state";

const MAX_EVENTS = 60; // per page load
const NO_COUNT = "indiaciv-nocount";

type Ev = [name: string, detail: string, value: number];

let off = !reportsOn;
try {
  const h = location.hash;
  if (/(^#|&)count=off\b/.test(h)) localStorage.setItem(NO_COUNT, "1");
  if (/(^#|&)count=on\b/.test(h)) localStorage.removeItem(NO_COUNT);
  if (localStorage.getItem(NO_COUNT) === "1") off = true;
} catch { /* storage blocked: count as usual */ }

const queue: Ev[] = [];
const seen = new Set<string>();
const clean = (s: unknown, n: number) => String(s ?? "").toLowerCase().replace(/[^a-z0-9:._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, n);

/** Count one event for this page load. Repeats of the same name and detail are ignored. Never throws. */
export function track(name: string, detail = "", value = 0): void {
  if (off) return;
  const n = clean(name, 24), d = clean(detail, 60), key = n + "|" + d;
  if (!n || seen.has(key) || seen.size >= MAX_EVENTS) return;
  seen.add(key);
  queue.push([n, d, Math.max(0, Math.round(value)) || 0]);
}

function device(): string {
  const coarse = matchMedia?.("(pointer: coarse)").matches;
  if (!coarse) return "desktop";
  return Math.min(screen.width, screen.height) < 600 ? "phone" : "tablet";
}

function refHost(): string {
  try {
    if (!document.referrer) return "";
    const r = new URL(document.referrer), h = r.hostname.replace(/^www\./, "");
    // from our own state and city pages (#101): name them, so those arrivals are not mistaken for direct visits
    if (r.hostname === location.hostname) return r.pathname.startsWith("/india/") ? "site-pages" : "";
    return clean(h, 60);
  } catch { return ""; }
}

/** Send whatever is queued, at most 20 events a request (the Worker's cap). */
export function flush(): void {
  if (off) return;
  try {
    const q = new URLSearchParams(location.search);
    const base = { visit, dev: device(), vw: innerWidth, vh: innerHeight, ref: refHost(), utm: clean(q.get("utm_source") ?? q.get("src") ?? "", 40), path: location.pathname };
    while (queue.length) {
      const body = JSON.stringify({ ...base, ev: queue.splice(0, 20) });
      let queued = false;
      try { queued = !!navigator.sendBeacon?.("/e", new Blob([body], { type: "text/plain" })); } catch { queued = false; }
      if (!queued) void fetch("/e", { method: "POST", body, headers: { "content-type": "text/plain" }, keepalive: true }).catch(() => {});
    }
  } catch { /* counting must never break the page */ }
}

/** The page view. Called by main.ts as the page starts, before the data loads, so a visit counts even if the map fails.
 *  The time-on-page clock and the hide listeners start here too, so a visitor who leaves while the map loads still sends `time`. */
export function trackView(): void {
  if (off) return;
  try {
    track("view", /[#&](sel|lens|adv|mode)=/.test(location.hash) ? "link" : location.hash.length > 1 ? "hash" : "home");
    flush();
    // performance.now() counts from the start of navigation, so a page visible from the start is timed from there
    let active = 0, since = document.visibilityState === "visible" ? 0 : -1, left = false;
    const hidden = () => {
      if (since >= 0) { active += performance.now() - since; since = -1; }
      if (!left) { left = true; track("time", document.querySelector("#loading:not(.gone)") ? "loading" : "", Math.min(3600, active / 1000)); }
      flush();
    };
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") hidden(); else since = performance.now(); });
    addEventListener("pagehide", hidden);
  } catch { /* counting must never break the page */ }
}

/** Feature counts. Called once the map is up. State a link applies (at boot or pasted into the open tab) is not counted:
 *  `applyingLink` (ui/hash.ts) says when that is happening. It is passed in so this module stays out of the app chunk. */
export function initTracking(applyingLink: () => boolean): void {
  if (off) return;
  try {
    const mine = (fn: () => void) => () => { if (!applyingLink()) fn(); };
    on("lens", mine(() => { if (app.mode === "map") track("lens", app.lens); }));
    on("mode", mine(() => { if (app.mode === "history") track("history"); }));
    on("select", mine(() => { if (app.selection) track("select", app.selection.kind); }));

    document.addEventListener("click", (e) => {
      const t = e.target as HTMLElement | null; if (!t?.closest) return;
      if (t.closest("#results .res[data-i]")) track("search");
      if (t.closest("#btnAdvisors")) track("open", "advisors");
      // trusted clicks only: the GDP Start-here tile clicks the Gold chip itself (keyboard use is counted in keydown below)
      const chip = e.isTrusted ? t.closest<HTMLElement>("#stats [data-stat]") : null; if (chip) track("chip", chip.dataset.stat);
      const tagged = t.closest<HTMLElement>("[data-track]"); if (tagged) track("click", tagged.dataset.track);
    }, true);
    document.addEventListener("keydown", (e) => {
      const t = e.target as HTMLElement;
      if (e.key === "Enter" && t.id === "search" && document.querySelector("#results.open .res[data-i]")) track("search");
      // a chip opened from the keyboard (hud.ts opens it in keydown, no click follows)
      if ((e.key === "Enter" || e.key === " ") && e.isTrusted) { const chip = t.closest?.<HTMLElement>("#stats [data-stat]"); if (chip) track("chip", chip.dataset.stat); }
      const typing = t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable;
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "a" || e.key === "A")) track("open", "advisors");
    }, true);

    // The intro card closing (Explore, Enter, Escape, a click outside it or a Start-here tile), each dialog and the
    // 3D view: counted the first time each opens. The Advisors drawer is counted from its button and the A key above,
    // because a shared link opens it too.
    const intro = document.getElementById("intro");
    const introOpen = !!intro && !intro.classList.contains("gone");
    new MutationObserver((ms) => {
      for (const m of ms) {
        const el = m.target as HTMLElement;
        if (el === intro) { if (introOpen && intro.classList.contains("gone")) track("explore"); continue; }
        if (m.attributeName !== "hidden" || el.hidden) continue;
        if (el.id === "view3d") track("3d");
        else if (el.classList.contains("modal")) track("open", el.id);
      }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
  } catch { /* counting must never break the page */ }
}
