// The Worker's home page for shared links (#99): a link that names a view gets that view's preview tags; anything else
// gets the file as it is. Workers' HTMLRewriter does not exist in Node, so a small stand-in handles the page's head.
// Run: node --test scripts/og/*.test.mjs
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../../worker/index.js";
import { resetViewsCache } from "../../worker/preview.js";

globalThis.HTMLRewriter = class {
  constructor() { this.rules = []; }
  on(sel, h) { this.rules.push([sel, h]); return this; }
  transform(res) {
    const rules = this.rules;
    const body = res.text().then((html) => {
      for (const [sel, h] of rules) {
        if (sel === "title") { let t = ""; h.element({ setInnerContent: (v) => { t = v; } }); html = html.replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`); continue; }
        const [, attr, val] = sel.match(/^meta\[(name|property)="([^"]+)"\]$/);
        let c = null; h.element({ setAttribute: (_k, v) => { c = v; } });
        const re = new RegExp(`(<meta ${attr}="${val.replace(/[:]/g, "\\:")}" content=")[^"]*(")`);
        html = html.replace(re, (_m, a, b) => a + c.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + b);
      }
      return html;
    });
    return new Response(new ReadableStream({ async start(ctl) { ctl.enqueue(new TextEncoder().encode(await body)); ctl.close(); } }), { status: res.status, headers: res.headers });
  }
};

const ORIGIN = "https://indiaciv.3yp.workers.dev";
const PAGE = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const VIEWS = { "state:KL": { t: "Kerala on the map", d: "The state of Kerala & more.", img: "/og/state-KL.jpg", alt: "Kerala" } };
function env({ views = VIEWS, page = PAGE, type = "text/html; charset=utf-8" } = {}) {
  const calls = [];
  return { calls, ASSETS: { fetch: async (req) => {
    const u = new URL(req.url); calls.push(u.pathname);
    if (u.pathname === "/og/views.json") return views ? new Response(JSON.stringify(views), { headers: { "content-type": "application/json" } }) : new Response("", { status: 404 });
    return new Response(page, { headers: { "content-type": type, etag: '"abc"', "cache-control": "public, max-age=0, must-revalidate" } });
  } } };
}
const get = (q, method = "GET") => new Request(ORIGIN + "/" + q, { method });
const meta = (html, k) => html.match(new RegExp(`<meta (?:name|property)="${k}" content="([^"]*)"`))?.[1];
beforeEach(() => resetViewsCache());

test("a link to a state gets that state's title, text, picture and address", async () => {
  const res = await worker.fetch(get("?sel=state%3AKL&utm_source=whatsapp"), env());
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.equal(meta(html, "og:title"), "Kerala on the map");
  assert.equal(meta(html, "og:description"), "The state of Kerala &amp; more.");
  assert.equal(meta(html, "og:image"), `${ORIGIN}/og/state-KL.jpg`);
  assert.equal(meta(html, "twitter:image"), `${ORIGIN}/og/state-KL.jpg`);
  assert.equal(meta(html, "og:url"), `${ORIGIN}/?sel=state%3AKL`);
  assert.match(html, /<title>Kerala on the map \| indiaciv<\/title>/);
  assert.equal(res.headers.get("etag"), null); // the body is not the file's, so its validator must not be reused
  assert.equal(res.headers.get("cache-control"), "public, max-age=0, must-revalidate");
});
test("the home page and links without a known view are the file as it is", async () => {
  for (const q of ["", "?utm_source=linkedin", "?sel=state:ZZ", "?lens=terrain"]) {
    const e = env(), res = await worker.fetch(get(q), e);
    assert.equal(await res.text(), PAGE, q);
    assert.equal(res.headers.get("etag"), '"abc"', q);
    if (!q) assert.deepEqual(e.calls, ["/"]); // the plain home page never reads the manifest
  }
});
test("HEAD gets the new headers and no body; a missing manifest leaves the page alone", async () => {
  const h = await worker.fetch(get("?sel=state:KL", "HEAD"), env());
  assert.equal(h.status, 200); assert.equal(await h.text(), "");
  resetViewsCache();
  const res = await worker.fetch(get("?sel=state:KL"), env({ views: null }));
  assert.equal(await res.text(), PAGE);
});
test("the manifest is read once per Worker instance", async () => {
  const e = env();
  await (await worker.fetch(get("?sel=state:KL"), e)).text();
  await (await worker.fetch(get("?sel=state:KL"), e)).text();
  assert.equal(e.calls.filter((p) => p === "/og/views.json").length, 1);
});
test("the page's head has every tag the Worker rewrites", () => {
  for (const k of ["og:title", "og:description", "og:url", "og:image", "og:image:alt", "twitter:title", "twitter:description", "twitter:image", "description"]) assert.ok(meta(PAGE, k) !== undefined, k);
});
test("Google Search Console's verification tag stays on the home page and on shared-link pages (#115)", async () => {
  const TAG = '<meta name="google-site-verification" content="O0Ei1MHet_o8S1Gl4rabXEzDc3lvMuCSwSaEw1W9JoA" />';
  assert.ok(PAGE.includes(TAG));
  for (const q of ["", "?sel=state:KL"]) {
    resetViewsCache();
    assert.ok((await (await worker.fetch(get(q), env())).text()).includes(TAG), q || "/");
  }
});
