// Failure reporter (web build on the Cloudflare site only). Sends browser-side failures to the site's own
// /log endpoint (worker/index.js), which writes them to Workers Logs. It sends what failed, where in the code,
// the page path, 2D or 3D, the window size and a random per-page-load visit ID; it adds no cookies, stored IDs or anything
// the visitor typed.
// The Worker adds the user-agent and country. The single-file build sends nothing.
//
// Imported first in main.ts so it is listening before any other module runs.

// Hosts that have the /log Worker. localhost is for `npm run preview:web` and the smoke test.
// Add a custom domain here when the Cloudflare site gets one.
const REPORT_HOSTS = ["indiaciv.3yp.workers.dev", "localhost", "127.0.0.1"];
const MAX_PER_PAGE = 10; // a crash loop must not flood the logs
const sent = new Set<string>();
// A random ID for this page load only (never stored, not tied to a person or device), so the failure monitor can
// tell "3 different visits" from "one visit reporting 3 times". Visit counts (core/track.ts) use the same ID.
export const visit = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join("") + Date.now().toString(36).slice(-4);
let count = 0;

export const enabled = import.meta.env.MODE === "web" && typeof window !== "undefined" && REPORT_HOSTS.includes(location.hostname);

const cut = (s: unknown, n: number) => (s == null ? undefined : String(s).slice(0, n));

export type FailureKind = "error" | "unhandledrejection" | "resource" | "data" | "boot" | "3d" | "3d-context-lost" | "advisors";
type Extra = Record<string, string | number | boolean | undefined>;

/** Report one failure. Never throws; drops exact repeats and anything past the per-page cap. */
export function report(kind: FailureKind, err?: unknown, extra?: Extra): void {
  if (!enabled) return;
  try {
    const e = err as { name?: string; message?: string; stack?: string } | undefined;
    const message = cut(e?.message ?? (typeof err === "string" ? err : err == null ? "" : String(err)), 500) ?? "";
    const key = kind + "|" + message + "|" + JSON.stringify(extra ?? null);
    if (sent.has(key) || count >= MAX_PER_PAGE) return;
    sent.add(key); count++;
    const body = JSON.stringify({
      kind,
      name: cut(e?.name, 80),
      message,
      stack: cut(e?.stack, 2000),
      path: location.pathname, // no query string or hash
      view: document.body?.classList.contains("v3d") ? "3d" : "2d",
      vw: window.innerWidth, vh: window.innerHeight,
      extra,
      visit,
    });
    // text/plain is a CORS-safelisted type, so no browser refuses the beacon over it
    let queued = false;
    try { queued = !!navigator.sendBeacon?.("/log", new Blob([body], { type: "text/plain" })); } catch { queued = false; }
    if (!queued) void fetch("/log", { method: "POST", body, headers: { "content-type": "text/plain" }, keepalive: true }).catch(() => {});
  } catch { /* reporting must never break the page */ }
}

// Catch everything nobody else caught: script errors, failed script/style/image loads, rejected promises.
if (enabled) {
  window.addEventListener("error", (ev) => {
    const t = ev.target;
    if (t instanceof HTMLElement) {
      // a <script>, <link> or <img> failed to load (capture phase: these events do not bubble)
      const url = (t as HTMLElement & { src?: string }).src || (t as HTMLLinkElement).href || "";
      report("resource", `${t.tagName.toLowerCase()} failed to load`, { url: cut(url.replace(/[?#].*$/, ""), 300) });
      return;
    }
    // A script from another origin gives only "Script error." with no error object, file or stack.
    report("error", ev.error ?? ev.message, { src: cut(ev.filename?.replace(/[?#].*$/, ""), 300), line: ev.lineno, col: ev.colno });
  }, true);
  window.addEventListener("unhandledrejection", (ev) => report("unhandledrejection", ev.reason));
}
