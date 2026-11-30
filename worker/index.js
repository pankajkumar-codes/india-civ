// indiaciv Worker. Static files are served by Workers Static Assets before this code runs, so it only
// runs for (1) POST /log, failure reports from visitors' browsers (src/core/report.ts), and
// (2) paths that match no file. Both are written to Workers Logs as structured objects (each field is searchable); see
// docs/MONITORING.md for where to read and count them.

const MAX_BODY = 8192;
const KINDS = new Set(["error", "unhandledrejection", "resource", "data", "boot", "3d", "3d-context-lost", "advisors", "handled"]);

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

async function handleLog(request) {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  const len = Number(request.headers.get("content-length") || 0);
  if (len > MAX_BODY) return new Response(null, { status: 413 });
  let r;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return new Response(null, { status: 413 });
    r = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!r || typeof r !== "object" || !KINDS.has(r.kind)) return new Response(null, { status: 400 });
  const cf = request.cf || {};
  // No IP address, cookies or full user-agent string: only what failed and a coarse picture of the device.
  console.error({
    event: "client_failure",
    kind: r.kind,
    name: cut(r.name, 80),
    message: cut(r.message, 500),
    stack: cut(r.stack, 2000),
    path: cut(r.path, 200),
    view: r.view === "3d" ? "3d" : "2d",
    vw: num(r.vw), vh: num(r.vh),
    extra: flatExtra(r.extra),
    ua: cut(request.headers.get("user-agent") || "", 200),
    country: cut(cf.country, 2),
  });
  return new Response(null, { status: 204 });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/log") return handleLog(request);
    // No file matched. A miss under /assets/ means a page is asking for a file this deploy does not
    // have (usually an old cached page after a deploy): log it as an error so it can be counted.
    const res = env.ASSETS ? await env.ASSETS.fetch(request) : new Response("Not found", { status: 404 });
    if (res.status >= 400) {
      const line = { event: "not_found", status: res.status, path: cut(url.pathname, 200) };
      if (url.pathname.startsWith("/assets/") || res.status >= 500) console.error(line); else console.warn(line);
    }
    return res;
  },
};
