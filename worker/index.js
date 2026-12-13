// indiaciv Worker. Static files are served by Workers Static Assets before this code runs, so it only
// runs for (1) POST /log, failure reports from visitors' browsers (src/core/report.ts), and
// (2) paths that match no file (a person gets public/404.html). Both are written to Workers Logs as structured objects (each field is
// searchable); see docs/MONITORING.md for where to read and count them.
// Each browser failure report is also written to Workers Analytics Engine (binding FAILURES), which the hourly
// "Hourly site check" GitHub Action reads to open or update GitHub issues (scripts/monitor/).
// (2b) POST /e, anonymous visit and feature counts (src/core/track.ts, #94), written only to Workers Analytics
// Engine (binding EVENTS, dataset indiaciv_events) and read by the weekly "Visitor numbers" Action (scripts/analytics/).
// (3) Cron triggers (wrangler.jsonc "triggers"): start the repository's scheduled GitHub workflows, because
// GitHub drops many of its own scheduled runs under load (#79). See scheduled() below.
// (4) The home page "/" (wrangler.jsonc run_worker_first): a shared view's link (`/?sel=state:KL#…`) gets its own
// title, description and picture in the page's preview tags; any other request for "/" gets the file as it is (#99).

import { trafficSource } from "./source.js";
import { servePage } from "./preview.js";

const MAX_BODY = 8192; // bytes
const KINDS = new Set(["error", "unhandledrejection", "resource", "data", "boot", "3d", "3d-context-lost", "advisors"]);

// One data point per failure. Field order is the contract with scripts/monitor/failures.mjs (BLOBS there).
function record(env, f) {
  try {
    env.FAILURES?.writeDataPoint({
      indexes: [f.event],
      blobs: [f.event, f.kind || "", f.message || "", f.stack || "", f.path || "", f.source, f.ua || "", f.country || "",
        f.view || "", f.extra ? JSON.stringify(f.extra).slice(0, 300) : "", f.status ? String(f.status) : "", f.visit || ""],
      doubles: [f.vw || 0, f.vh || 0],
    });
  } catch { /* counting must never break the response */ }
}

const cut = (s, n) => (typeof s === "string" ? s.slice(0, n) : undefined);
const num = (v) => (Number.isFinite(v) ? Math.round(v) : undefined);

function flatExtra(x) {
  if (!x || typeof x !== "object") return undefined;
  const out = {};
  for (const k of Object.keys(x).slice(0, 10)) {
    const v = x[k];
    if (typeof v === "string") out[cut(k, 40)] = cut(v, 300);
    else if (typeof v === "number" || typeof v === "boolean") out[cut(k, 40)] = v;
  }
  return out;
}

// Reads at most MAX_BODY bytes; returns null as soon as the body is larger (chunked bodies have no length).
async function readCapped(request) {
  if (Number(request.headers.get("content-length") || 0) > MAX_BODY) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const parts = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY) { await reader.cancel(); return null; }
    parts.push(value);
  }
  const buf = new Uint8Array(total);
  let at = 0;
  for (const p of parts) { buf.set(p, at); at += p.byteLength; }
  return new TextDecoder().decode(buf);
}

// Visit and feature counts (#94). One data point per event. Field order is the contract with
// scripts/analytics/summary.mjs (BLOBS there). This code logs nothing for /e (Cloudflare's own invocation logs
// still record each request, as for every Worker request; see docs/MONITORING.md).
export const EVENT_BLOBS = ["event", "detail", "ref", "utm", "device", "country", "source", "visit", "path"];
const EVENT_NAME = /^[a-z0-9-]{1,24}$/;
const tag = (s, n) => (typeof s === "string" ? s.toLowerCase().replace(/[^a-z0-9:._-]+/g, "-").slice(0, n) : "");
const DEVICES = new Set(["phone", "tablet", "desktop"]);

const MAX_EVENTS = 20; // per request: a real send holds a handful (the page view, or what one visit opened before hiding the tab)
const ONCE = new Set(["view", "time"]); // at most one of each per request

export async function handleEvents(request, url, env) {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  if ((site && site !== "same-origin") || (origin && origin !== url.origin)) return new Response(null, { status: 403 });
  // Scripts that leave out Origin and Sec-Fetch-Site pass the check above, so each address may send only a few
  // requests a minute. The address is the limiter's key in memory only; it is never written anywhere.
  if (env.EVENTS_LIMIT) {
    try {
      const { success } = await env.EVENTS_LIMIT.limit({ key: request.headers.get("cf-connecting-ip") || "unknown" });
      if (!success) return new Response(null, { status: 429 });
    } catch { /* a limiter outage must not stop counting */ }
  }
  const text = await readCapped(request);
  if (text === null) return new Response(null, { status: 413 });
  let r;
  try { r = JSON.parse(text); } catch { return new Response(null, { status: 400 }); }
  if (!r || typeof r !== "object" || !Array.isArray(r.ev)) return new Response(null, { status: 400 });
  const ua = cut(request.headers.get("user-agent") || "", 200);
  const common = {
    ref: tag(r.ref, 60), utm: tag(r.utm, 40), device: DEVICES.has(r.dev) ? r.dev : "",
    country: cut((request.cf || {}).country, 2) || "", source: trafficSource(ua, request.cf?.asn),
    visit: typeof r.visit === "string" && /^[a-z0-9]{8,32}$/.test(r.visit) ? r.visit : "",
    path: r.path === "/" ? "/" : "other", // only the map page sends counts; anything else is noise
  };
  const seen = new Set();
  let n = 0;
  for (const e of r.ev) {
    if (n >= MAX_EVENTS) break;
    if (!Array.isArray(e) || typeof e[0] !== "string" || !EVENT_NAME.test(e[0])) continue;
    const f = { event: e[0], detail: tag(e[1], 60), ...common };
    const key = ONCE.has(f.event) ? f.event : f.event + "|" + f.detail;
    if (seen.has(key)) continue;
    seen.add(key);
    try {
      env.EVENTS?.writeDataPoint({
        // doubles: window width, height, and the event's value (time: seconds, capped at an hour as the page does)
        indexes: [f.event],
        blobs: EVENT_BLOBS.map((k) => f[k] || ""),
        doubles: [num(r.vw) || 0, num(r.vh) || 0, Number.isFinite(e[2]) ? Math.max(0, Math.min(3600, e[2])) : 0],
      });
      n++;
    } catch { /* counting must never break the response */ }
  }
  return new Response(null, { status: n ? 204 : 400 });
}

async function handleLog(request, url, env) {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  // Only this site's own pages may report (stops other sites filling the request and log quotas).
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  if ((site && site !== "same-origin") || (origin && origin !== url.origin)) return new Response(null, { status: 403 });
  const text = await readCapped(request);
  if (text === null) return new Response(null, { status: 413 });
  let r;
  try { r = JSON.parse(text); } catch { return new Response(null, { status: 400 }); }
  if (!r || typeof r !== "object" || !KINDS.has(r.kind)) return new Response(null, { status: 400 });
  const cf = request.cf || {};
  // Adds the user-agent (cut to 200 characters), country and traffic source; no IP address or cookies.
  const ua = cut(request.headers.get("user-agent") || "", 200);
  const f = {
    event: "client_failure",
    kind: r.kind,
    name: cut(r.name, 80),
    message: cut(r.message, 500),
    stack: cut(r.stack, 2000),
    path: cut(r.path, 200),
    view: r.view === "3d" ? "3d" : "2d",
    vw: num(r.vw), vh: num(r.vh),
    extra: flatExtra(r.extra),
    // random ID of one page load (src/core/report.ts): counts different visits, identifies nobody
    visit: typeof r.visit === "string" && /^[a-z0-9]{8,32}$/.test(r.visit) ? r.visit : undefined,
    ua,
    country: cut(cf.country, 2),
    source: trafficSource(ua, cf.asn),
  };
  console.error(f);
  record(env, f);
  return new Response(null, { status: 204 });
}

// Cron trigger -> GitHub workflow it starts (workflow_dispatch on main). Each workflow keeps its own GitHub
// schedule as a backup. The refresh workflow checks for itself whether the month is already done
// (refresh/schedule.py), so starting it every day is safe.
const REPO = "pankajkumar-codes/india-civ";
export const DISPATCH = {
  "17 3 * * *": "refresh-data.yml",     // daily 08:47 IST: monthly data refresh (a no-op once the month is done)
  "23 * * * *": "monitor-failures.yml", // hourly: failure monitor, which also flags an overdue refresh
  "41 3 * * 1": "visitor-summary.yml",  // Mondays 09:11 IST: last week's visitor numbers (#94)
};

// Needs the Worker secret GH_DISPATCH_TOKEN: a fine-grained GitHub token for this repository only, with
// "Actions: Read and write" (nothing else). Without it the trigger only logs a warning.
export async function dispatch(cron, env, fetchImpl = fetch) {
  const workflow = DISPATCH[cron];
  if (!workflow) { console.warn({ event: "refresh_dispatch", cron, outcome: "unknown cron" }); return "unknown"; }
  if (!env.GH_DISPATCH_TOKEN) { console.warn({ event: "refresh_dispatch", workflow, outcome: "no GH_DISPATCH_TOKEN secret" }); return "no-token"; }
  const res = await fetchImpl(`https://api.github.com/repos/${REPO}/actions/workflows/${workflow}/dispatches`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.GH_DISPATCH_TOKEN}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "indiaciv-worker",
      "content-type": "application/json",
    },
    body: JSON.stringify({ ref: "main" }),
  });
  // 204 = started. Anything else is logged as an error (searchable as event refresh_dispatch in Workers Logs).
  const line = { event: "refresh_dispatch", workflow, status: res.status };
  if (res.status === 204) { console.log(line); return "started"; }
  console.error({ ...line, body: (await res.text()).slice(0, 300) });
  throw new Error(`dispatch ${workflow} failed: HTTP ${res.status}`); // marks the cron invocation as failed in the dashboard
}

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(dispatch(controller.cron, env));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/log") return handleLog(request, url, env);
    if (url.pathname === "/e") return handleEvents(request, url, env);
    if (url.pathname === "/") return servePage(request, url, env); // a shared view's own preview card (#99)
    // No file matched. A miss under /assets/ means a page is asking for a file this deploy does not
    // have (usually an old cached page after a deploy): log it as an error so it can be counted.
    let res = await env.ASSETS.fetch(request);
    if (res.status >= 400) {
      const ua = cut(request.headers.get("user-agent") || "", 200);
      const line = { event: res.status === 404 ? "not_found" : "asset_error", status: res.status, path: cut(url.pathname, 200), source: trafficSource(ua, request.cf?.asn) };
      // Logs only: the browser's own report of a missing file (with its visit ID) is what the monitor counts.
      if (url.pathname.startsWith("/assets/") || res.status >= 500) console.error(line); else console.warn(line);
      // A person who mistyped or pasted a broken address gets a page with a way back to the map, not a blank 404 (#66).
      // Missing files under /assets/ stay plain 404s: a script or data request needs the status, not a page.
      if (res.status === 404 && (request.method === "GET" || request.method === "HEAD") && !url.pathname.startsWith("/assets/")) {
        // no conditional headers: a 304 for /404 would hand back the empty 404 again
        const h = new Headers(request.headers); h.delete("if-none-match"); h.delete("if-modified-since");
        const page = await env.ASSETS.fetch(new Request(new URL("/404", url), { method: request.method, headers: h }));
        if (page.ok) {
          const out = new Headers(page.headers); out.delete("etag"); out.delete("last-modified");
          res = new Response(request.method === "HEAD" ? null : page.body, { status: 404, headers: out });
        }
      }
    }
    return res;
  },
};
