// Visitor numbers (#94). Run: node --test scripts/analytics/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { queries, summarize, BLOBS, windowDays, marker, shouldPost, commentsSince } from "./summary.mjs";
import { EVENT_BLOBS } from "../../worker/index.js";

const fx = JSON.parse(readFileSync(new URL("./fixture.json", import.meta.url), "utf8"));

test("blob order matches what the Worker writes", () => assert.deepEqual(BLOBS, EVENT_BLOBS));

test("queries read only real visitors in the window", () => {
  const q = queries(7);
  for (const [name, sql] of Object.entries(q)) {
    assert.match(sql, /timestamp >= toStartOfInterval\(NOW\(\), INTERVAL '1' DAY\) - INTERVAL '7' DAY AND timestamp < toStartOfInterval\(NOW\(\), INTERVAL '1' DAY\)/, name);
    assert.match(sql, /blob7 = 'visitor'/, name);
    assert.match(sql, /FROM indiaciv_events/, name);
  }
  assert.match(q.daily, /blob1 = 'view'/);
  assert.match(q.features, /NOT IN \('view', 'time'\)/);
});

test("summary shows the headline numbers", () => {
  const md = summarize(fx, 7, new Date("2026-12-08T00:00:00Z"));
  assert.match(md, /2026-12-01 to 2026-12-07 \(7 whole days, UTC\)/);
  assert.ok(md.startsWith("<!-- visitor-numbers 2026-12-01..2026-12-07 -->"));
  assert.match(md, /Left before the map finished loading \| 9 \(10%\)/);
  assert.match(md, /\| Page loads \| 100 \|/);
  assert.match(md, /Closed the intro card \| 55 \(55%\)/);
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

test("window is the whole days before today", () => {
  assert.deepEqual(windowDays(7, new Date("2026-12-14T03:41:00Z")), ["2026-12-07", "2026-12-13"]);
  assert.deepEqual(windowDays(1, new Date("2026-12-14T23:59:00Z")), ["2026-12-13", "2026-12-13"]);
});

test("a window is posted once unless forced", () => {
  const now = new Date("2026-12-14T03:41:00Z"), m = marker(7, now);
  const posted = [{ body: "older" }, { body: `${m}\n## numbers` }];
  assert.equal(shouldPost([{ body: "older" }], m), true);
  assert.equal(shouldPost(posted, m), false);
  assert.equal(shouldPost(posted, m, true), true);
  assert.equal(shouldPost(posted, marker(7, new Date("2026-12-21T03:41:00Z"))), true);
});

test("comments are read from 2 days before the window, so this week's post is always included", () => {
  assert.equal(commentsSince(7, new Date("2026-12-14T03:41:00Z")), "2026-12-05T00:00:00.000Z");
  assert.ok(Date.parse(commentsSince(30, new Date("2026-12-14T03:41:00Z"))) < Date.parse("2026-11-14T00:00:00Z"));
});
