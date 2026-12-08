// Visitor numbers (#94). Run: node --test scripts/analytics/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { queries, summarize, BLOBS } from "./summary.mjs";
import { EVENT_BLOBS } from "../../worker/index.js";

const fx = JSON.parse(readFileSync(new URL("./fixture.json", import.meta.url), "utf8"));

test("blob order matches what the Worker writes", () => assert.deepEqual(BLOBS, EVENT_BLOBS));

test("queries read only real visitors in the window", () => {
  const q = queries(7);
  for (const [name, sql] of Object.entries(q)) {
    assert.match(sql, /INTERVAL '7' DAY/, name);
    assert.match(sql, /blob7 = 'visitor'/, name);
    assert.match(sql, /FROM indiaciv_events/, name);
  }
  assert.match(q.daily, /blob1 = 'view'/);
  assert.match(q.features, /NOT IN \('view', 'time'\)/);
});

test("summary shows the headline numbers", () => {
  const md = summarize(fx, 7, new Date("2026-12-08T00:00:00Z"));
  assert.match(md, /last 7 days \(to 2026-12-08\)/);
  assert.match(md, /\| Page loads \| 100 \|/);
  assert.match(md, /Closed the intro with Explore \| 55 \(55%\)/);
  assert.match(md, /Left within 10 seconds \| 30 \(33%\)/);
  assert.match(md, /Average time before first leaving the tab \| 45 s/);
  assert.match(md, /\| linkedin\.com \| 50 \|/);
  assert.match(md, /\| direct, app or hidden \| 40 \|/);
  assert.match(md, /\| phone \| 70 \(70%\) \|/);
  assert.match(md, /\| Opened \| Share \| 4 \|/);
  assert.match(md, /\| Clicked \| start-history \| 7 \|/);
});

test("empty dataset still gives a readable summary", () => {
  const md = summarize({}, 7);
  assert.match(md, /\| Page loads \| 0 \|/);
  assert.match(md, /_None yet\._/);
});
