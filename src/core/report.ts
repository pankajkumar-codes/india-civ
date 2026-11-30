// Failure reporter (web build on Cloudflare only). Sends browser-side failures to the site's own /log
// endpoint (worker/index.js), which writes them to Workers Logs. Sends no cookies, IDs or typed text:
// only what failed, where in the code, the page path and the screen size.
// The single-file build and the Vercel copy send nothing (no /log endpoint there).

const MAX_PER_PAGE = 10; // a crash loop must not flood the logs
const sent = new Set<string>();
let count = 0;

const enabled = (() => {
  if (import.meta.env.MODE !== "web" || typeof window === "undefined") return false;
  const h = location.hostname;
  return !h.endsWith(".vercel.app");
})();

const cut = (s: unknown, n: number) => (s == null ? undefined : String(s).slice(0, n));

export type FailureKind = "error" | "unhandledrejection" | "resource" | "data" | "boot" | "3d" | "3d-context-lost" | "advisors" | "handled";

/** Report one failure. Never throws; drops repeats of the same message and anything past the per-page cap. */
export function report(kind: FailureKind, err?: unknown, extra?: Record<string, string | number | boolean | undefined>): void {
  if (!enabled) return;
  try {
    const e = err as { name?: string; message?: string; stack?: string } | undefined;
    const message = cut(e?.message ?? (typeof err === "string" ? err : err == null ? "" : String(err)), 500) ?? "";
    const key = kind + "|" + message;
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
    });
    const blob = new Blob([body], { type: "application/json" });
    if (!(navigator.sendBeacon && navigator.sendBeacon("/log", blob))) {
      void fetch("/log", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
    }
  } catch { /* reporting must never break the page */ }
}

/** Catch everything nobody else caught: script errors, failed script/style/image loads, rejected promises. */
export function installFailureReporter(): void {
  if (!enabled) return;
  window.addEventListener("error", (ev) => {
    const t = ev.target;
    if (t instanceof HTMLElement) {
      // a <script>, <link> or <img> failed to load (capture phase: these events do not bubble)
      const url = (t as HTMLElement & { src?: string; href?: string }).src || (t as HTMLAnchorElement).href || "";
      report("resource", `${t.tagName.toLowerCase()} failed to load`, { url: cut(url.replace(/[?#].*$/, ""), 300) });
      return;
    }
    report("error", ev.error ?? ev.message, { src: cut(ev.filename?.replace(/[?#].*$/, ""), 300), line: ev.lineno, col: ev.colno });
  }, true);
  window.addEventListener("unhandledrejection", (ev) => report("unhandledrejection", ev.reason));
}
