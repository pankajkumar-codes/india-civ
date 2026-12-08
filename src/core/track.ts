// Visit and feature counts (#94), web build on the Cloudflare site only. Sends anonymous counts to the site's own
// /e endpoint (worker/index.js), which writes them to Workers Analytics Engine; nothing goes to another company.
// What is sent: which features a page load opened (lens names, panel kinds, 3D, history, share and so on), the
// referring site's host name, a utm_source tag, phone/tablet/desktop, the window size, the seconds until the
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
    const h = new URL(document.referrer).hostname.replace(/^www\./, "");
    return h === location.hostname ? "" : clean(h, 60);
  } catch { return ""; }
}

/** Send whatever is queued. */
export function flush(): void {
  if (off || !queue.length) return;
  try {
    const q = new URLSearchParams(location.search);
    const body = JSON.stringify({
      visit, ev: queue.splice(0, queue.length),
      dev: device(), vw: innerWidth, vh: innerHeight,
      ref: refHost(), utm: clean(q.get("utm_source") ?? q.get("src") ?? "", 40),
      path: location.pathname,
    });
    let queued = false;
    try { queued = !!navigator.sendBeacon?.("/e", new Blob([body], { type: "text/plain" })); } catch { queued = false; }
    if (!queued) void fetch("/e", { method: "POST", body, headers: { "content-type": "text/plain" }, keepalive: true }).catch(() => {});
  } catch { /* counting must never break the page */ }
}

/** The page view. Called by main.ts as the page starts, before the data loads, so a visit counts even if the map fails. */
export function trackView(): void {
  track("view", /[#&](sel|lens|adv|mode)=/.test(location.hash) ? "link" : location.hash.length > 1 ? "hash" : "home");
  flush();
}

/** Feature counts. Called once the map is up (after a shared link's own state is applied, so that is not counted). */
export function initTracking(): void {
  if (off) return;
  let active = 0, since = document.visibilityState === "visible" ? performance.now() : -1, left = false;
  const hidden = () => {
    if (since >= 0) { active += performance.now() - since; since = -1; }
    if (!left) { left = true; track("time", "", Math.min(3600, active / 1000)); }
    flush();
  };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") hidden(); else since = performance.now(); });
  addEventListener("pagehide", hidden);

  on("lens", () => { if (app.mode === "map") track("lens", app.lens); });
  on("mode", () => { if (app.mode === "history") track("history"); });
  on("select", () => { if (app.selection) track("select", app.selection.kind); });

  document.addEventListener("click", (e) => {
    const t = e.target as HTMLElement | null; if (!t?.closest) return;
    if (t.closest("#btnExplore")) track("explore");
    else if (t.closest("#results")) track("search");
    const chip = t.closest<HTMLElement>("#stats [data-stat]"); if (chip) track("chip", chip.dataset.stat);
    const tagged = t.closest<HTMLElement>("[data-track]"); if (tagged) track("click", tagged.dataset.track);
  }, true);

  // Dialogs, the Advisors panel and the 3D view: count each one the first time it opens.
  const opened = (el: Element) => {
    if (el.id === "view3d" || el.classList.contains("modal")) return el.id === "view3d" ? "3d" : el.id;
    return el.classList.contains("adv") ? "advisors" : "";
  };
  new MutationObserver((ms) => {
    for (const m of ms) {
      const el = m.target as HTMLElement;
      if (m.type === "attributes" && !el.hidden) { const k = opened(el); if (k) track(k === "3d" ? "3d" : "open", k === "3d" ? "" : k); }
      for (const n of Array.from(m.addedNodes)) if (n instanceof HTMLElement && !n.hidden) { const k = opened(n); if (k) track("open", k); }
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });
}
