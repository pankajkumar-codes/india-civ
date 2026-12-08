// The Worker's /e endpoint for visit and feature counts (#94). Run: node --test scripts/analytics/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { EVENT_BLOBS } from "../../worker/index.js";

const ORIGIN = "https://indiaciv.3yp.workers.dev";
const UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
function env(limitOk = true) { const points = [], keys = []; return { points, keys, EVENTS: { writeDataPoint: (p) => points.push(p) }, EVENTS_LIMIT: { limit: async ({ key }) => { keys.push(key); return { success: limitOk }; } }, ASSETS: { fetch: async () => new Response("x") } }; }
function post(body, headers = {}) {
  const h = { "user-agent": UA, "sec-fetch-site": "same-origin", origin: ORIGIN, "cf-connecting-ip": "203.0.113.7", ...headers };
  for (const k of Object.keys(h)) if (h[k] === null) delete h[k];
  const r = new Request(`${ORIGIN}/e`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: h });
  Object.defineProperty(r, "cf", { value: { country: "IN", asn: 55836 } });
  return r;
}
const good = { visit: "abcd1234efgh", dev: "phone", vw: 390, vh: 844, ref: "LinkedIn.com", utm: "linkedin", path: "/", ev: [["view", "home", 0], ["time", "", 42.4]] };
const blob = (p, k) => p.blobs[EVENT_BLOBS.indexOf(k)];

test("writes one data point per event with the visit details", async () => {
  const e = env();
  const res = await worker.fetch(post(good), e);
  assert.equal(res.status, 204);
  assert.equal(e.points.length, 2);
  const [v, t] = e.points;
  assert.deepEqual(v.indexes, ["view"]);
  assert.equal(blob(v, "detail"), "home");
  assert.equal(blob(v, "ref"), "linkedin.com");
  assert.equal(blob(v, "utm"), "linkedin");
  assert.equal(blob(v, "device"), "phone");
  assert.equal(blob(v, "country"), "IN");
  assert.equal(blob(v, "source"), "visitor");
  assert.equal(blob(v, "visit"), "abcd1234efgh");
  assert.deepEqual(v.doubles, [390, 844, 0]);
  assert.equal(t.doubles[2], 42.4);
});

test("other sites cannot post", async () => {
  const e = env();
  assert.equal((await worker.fetch(post(good, { "sec-fetch-site": "cross-site", origin: "https://evil.example" }), e)).status, 403);
  assert.equal(e.points.length, 0);
});

test("only POST, size cap and bad bodies are refused", async () => {
  const e = env();
  assert.equal((await worker.fetch(new Request(`${ORIGIN}/e`), e)).status, 405);
  assert.equal((await worker.fetch(post("x".repeat(9000)), e)).status, 413);
  assert.equal((await worker.fetch(post("{not json"), e)).status, 400);
  assert.equal((await worker.fetch(post({ ev: [["Bad Name!", "", 0]] }), e)).status, 400);
  assert.equal(e.points.length, 0);
});

test("details are cleaned, unknown devices, visit IDs and paths dropped, at most 20 events", async () => {
  const e = env();
  const ev = Array.from({ length: 80 }, (_, i) => ["lens", `l${i} <script>`, 0]);
  await worker.fetch(post({ ...good, dev: "fridge", visit: "../../x", path: "/admin?x=1", ev }), e);
  assert.equal(e.points.length, 20);
  assert.equal(blob(e.points[0], "detail"), "l0-script-");
  assert.equal(blob(e.points[0], "device"), "");
  assert.equal(blob(e.points[0], "visit"), "");
  assert.equal(blob(e.points[0], "path"), "other");
});

test("repeats in one request are written once, with at most one view and one time", async () => {
  const e = env();
  const ev = [...Array(30).fill(["view", "home", 0]), ["view", "link", 0], ["time", "", 3], ["time", "loading", 9], ["lens", "gdp", 0], ["lens", "gdp", 0], ["lens", "literacy", 0]];
  await worker.fetch(post({ ...good, ev }), e);
  assert.deepEqual(e.points.map((p) => p.indexes[0] + ":" + blob(p, "detail")), ["view:home", "time:", "lens:gdp", "lens:literacy"]);
});

test("a script without Origin or Sec-Fetch-Site is rate limited by address, which is never stored", async () => {
  const ok = env();
  assert.equal((await worker.fetch(post(good, { origin: null, "sec-fetch-site": null }), ok)).status, 204);
  assert.deepEqual(ok.keys, ["203.0.113.7"]);
  assert.ok(!JSON.stringify(ok.points).includes("203.0.113.7"));
  const over = env(false);
  assert.equal((await worker.fetch(post(good, { origin: null, "sec-fetch-site": null }), over)).status, 429);
  assert.equal(over.points.length, 0);
});

test("a limiter failure does not stop counting", async () => {
  const e = env(); e.EVENTS_LIMIT.limit = async () => { throw new Error("down"); };
  assert.equal((await worker.fetch(post(good), e)).status, 204);
});

test("bots are tagged, not dropped", async () => {
  const e = env();
  await worker.fetch(post(good, { "user-agent": "curl/8.4" }), e);
  assert.equal(blob(e.points[0], "source"), "bot");
});

test("time is capped at an hour, as the page caps it", async () => {
  const e = env();
  await worker.fetch(post({ ...good, ev: [["time", "", 99999]] }), e);
  assert.equal(e.points[0].doubles[2], 3600);
});
