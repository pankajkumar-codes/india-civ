// Preview cards for shared links (#99). Link previews (WhatsApp, LinkedIn, X, Slack…) read only the page's <meta> tags
// and never run its script or see the "#…" part of a link, so every link used to show the same card. Share links now
// carry the place, lens or mode in the query (`/?sel=state:KL#…`, src/ui/share.ts). The Worker runs first for "/"
// (wrangler.jsonc run_worker_first) and, for such a link, rewrites the title, description, picture and address in the
// page's head from og/views.json, which `npm run build:web` writes (scripts/og/views.mjs). Everything else about the
// page is the same file; a link without those keys, or with an unknown one, gets the page unchanged.
export const SITE_NAME = "indiaciv";

/** the manifest key for a link, most specific first: the place, else the mode (a lens left set behind the history map
 *  is not what it shows), else the lens, else the quiz */
export function previewKeys(params) {
  const keys = [];
  const sel = params.get("sel"); if (sel) keys.push(sel.slice(0, 80));
  const mode = params.get("mode"); if (mode && mode !== "map") keys.push("mode:" + mode.slice(0, 20));
  const lens = params.get("lens"); if (lens && lens !== "terrain") keys.push("lens:" + lens.slice(0, 60));
  if (params.has("quiz")) keys.push("quiz");
  return keys;
}
/** the preview for a link, or null: { title, desc, image (absolute), alt, url (the canonical link for this card) } */
export function previewFor(url, views) {
  if (!views) return null;
  for (const key of previewKeys(url.searchParams)) {
    const v = views[key]; if (!v || !v.t) continue;
    const canon = new URL("/", url);
    const [k] = key.split(":");
    if (key === "quiz") canon.search = "?quiz";
    else if (k === "lens" || k === "mode") canon.searchParams.set(k, key.slice(k.length + 1));
    else canon.searchParams.set("sel", key);
    return { title: v.t, desc: v.d || "", image: new URL(v.img || "/og.jpg", url).toString(), alt: v.alt || v.t, url: canon.toString() };
  }
  return null;
}

let viewsCache = null; // per isolate; a new deploy starts new isolates
async function loadViews(env, url) {
  if (viewsCache) return viewsCache;
  try {
    const r = await env.ASSETS.fetch(new Request(new URL("/og/views.json", url)));
    if (!r.ok) return null;
    viewsCache = await r.json();
    return viewsCache;
  } catch { return null; }
}
export function resetViewsCache() { viewsCache = null; }

/** the home page for a request to "/": rewritten for a shared view's link, else as it is */
export async function servePage(request, url, env) {
  const res = await env.ASSETS.fetch(request);
  if (!res.ok || (request.method !== "GET" && request.method !== "HEAD") || !url.search) return res;
  if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
  const p = previewFor(url, await loadViews(env, url));
  if (!p) return res;
  const content = (v) => ({ element(e) { e.setAttribute("content", v); } });
  const pageTitle = `${p.title} | ${SITE_NAME}`;
  const out = new HTMLRewriter()
    .on("title", { element(e) { e.setInnerContent(pageTitle); } })
    .on('meta[name="description"]', content(p.desc))
    .on('meta[property="og:title"]', content(p.title))
    .on('meta[property="og:description"]', content(p.desc))
    .on('meta[property="og:url"]', content(p.url))
    .on('meta[property="og:image"]', content(p.image))
    .on('meta[property="og:image:alt"]', content(p.alt))
    .on('meta[name="twitter:title"]', content(p.title))
    .on('meta[name="twitter:description"]', content(p.desc))
    .on('meta[name="twitter:image"]', content(p.image))
    .transform(res);
  // the body differs from the file, so its validators no longer apply
  const h = new Headers(out.headers); h.delete("etag"); h.delete("last-modified"); h.delete("content-length");
  return new Response(request.method === "HEAD" ? null : out.body, { status: out.status, headers: h });
}
