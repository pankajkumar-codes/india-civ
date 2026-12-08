// The Worker's /e endpoint for visit and feature counts (#94). Run: node --test scripts/analytics/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { EVENT_BLOBS } from "../../worker/index.js";

const ORIGIN = "https://indiaciv.3yp.workers.dev";
const UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
function env() { const points = []; return { points, EVENTS: { writeDataPoint: (p) => points.push(p) }, ASSETS: { fetch: async () => new Response("x") } }; }
function post(body, headers = {}) {
  const r = new Request(`${ORIGIN}/e`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { "user-agent": UA, "sec-fetch-site": "same-origin", origin: ORIGIN, ...headers } });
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

test("details are cleaned, unknown devices and visit IDs dropped, at most 60 events", async () => {
  const e = env();
  const ev = Array.from({ length: 80 }, (_, i) => ["lens", `l${i} <script>`, 0]);
  await worker.fetch(post({ ...good, dev: "fridge", visit: "../../x", ev }), e);
  assert.equal(e.points.length, 60);
  assert.equal(blob(e.points[0], "detail"), "l0-script-");
  assert.equal(blob(e.points[0], "device"), "");
  assert.equal(blob(e.points[0], "visit"), "");
});

test("bots are tagged, not dropped", async () => {
  const e = env();
  await worker.fetch(post(good, { "user-agent": "curl/8.4" }), e);
  assert.equal(blob(e.points[0], "source"), "bot");
});
