// node --test scripts/monitor/*.test.mjs  (also run in CI's build job)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rowsToEvents, group, plan, fingerprint, topFrame, browserOf, issueTitle, issueBody, MARKER } from "./failures.mjs";
import { trafficSource } from "../../worker/source.js";

const rows = JSON.parse(readFileSync(new URL("./fixture.json", import.meta.url), "utf8")).data;
const NOW = Date.parse("2026-11-30T15:30:00Z");
const events = rowsToEvents(rows);
const groups = group(events, NOW);
const find = (pred) => groups.find(pred);

test("bots, agents, cloud networks and test errors never become issues", () => {
  assert.equal(trafficSource("claude-cli/2.1 (external, cli)", 16509), "bot");
  assert.equal(trafficSource("curl/8.5.0", 1), "bot");
  assert.equal(trafficSource("", 1), "bot");
  assert.equal(trafficSource("Mozilla/5.0 (Windows NT 10.0) Chrome/131.0", 16509), "cloud");
  assert.equal(trafficSource("Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile", 55836), "visitor");
  assert.ok(!groups.some((g) => g.sample.ua.startsWith("claude-cli")), "bot asset miss filtered");
  assert.ok(!groups.some((g) => /test failure/.test(g.sample.message)), "owner test error filtered");
  assert.ok(!groups.some((g) => /reading 'x'/.test(g.sample.message)), "cloud-network error filtered");
});

test("the same failure groups across deploys (hashes, line numbers) but not across data files", () => {
  const data = groups.filter((g) => g.kind === "data");
  assert.equal(data.length, 2, "monsoon and elhist are separate failures");
  assert.equal(data.find((g) => g.count === 2)?.sample.extra, '{"file":"monsoon"}');
  const miss = groups.filter((g) => g.event === "not_found");
  assert.equal(miss.length, 1, "two hashes of the 3D chunk are one missing-file failure");
  assert.equal(miss[0].count, 2);
  assert.equal(topFrame("Error: x\n    at https://h.dev/assets/data-web-i_pkmnHX.js:1:1566"), "/assets/data-web-*.js");
  assert.equal(topFrame("f@https://h.dev/assets/app-Q1w2e3r4.js:3:9"), "/assets/app-*.js");
});

test("threshold: 2+ events in 7 days, or any time the map fails to start", () => {
  const actions = plan(groups, [], NOW);
  const titles = actions.map((a) => a.title).sort();
  assert.equal(titles.length, 3);
  assert.equal(titles[0], "Site failure: Map data failed to load (monsoon): HTTP 404");
  assert.match(titles[1], /^Site failure: Map failed to start: Failed to fetch dynamically imported module/);
  assert.equal(titles[2], "Site failure: missing file /assets/three-*.js");
  assert.ok(titles.every((t) => t.length <= 120));
  assert.ok(!titles.some((t) => /WebGL/.test(t)), "a single 3D failure waits for a second one");
  for (const a of actions) assert.equal(a.type, "create");
  assert.ok(actions.every((a) => a.labels.includes("reported-by-monitoring")));
  assert.ok(actions.find((a) => /Map failed/.test(a.title)).labels.includes("severity: high"));
});

test("issue body carries the evidence and a stable fingerprint marker", () => {
  const g = find((g) => g.kind === "data" && g.count === 2);
  const body = issueBody(g, NOW);
  assert.ok(body.startsWith(MARKER(g.fp)));
  for (const s of ["| Events, last 7 days | 2 |", "First seen", "Last seen", "Samsung Internet on Android (1)", "Safari on iOS (1)", "file=monsoon", "HTTP 404", "/assets/data-web-Zx81kQpa.js"]) assert.ok(body.includes(s), s);
  assert.match(body, /29 Nov 2026/);
  assert.ok(!/claude|generated/i.test(body), "no AI traces in issue text");
});

test("existing issues are updated, not duplicated; closed ones reopen only when the failure returns", () => {
  const g = find((g) => g.kind === "data" && g.count === 2);
  const body = issueBody(g, NOW);
  // open, unchanged except the timestamp: nothing to do
  let a = plan([g], [{ number: 50, state: "open", body: body.replace(/_Updated .*_$/, "_Updated earlier._") }], NOW);
  assert.deepEqual(a, []);
  // open, counts changed: update in place
  a = plan([g], [{ number: 50, state: "open", body: body.replace("| 2 |", "| 1 |") }], NOW);
  assert.equal(a.length, 1); assert.equal(a[0].type, "update"); assert.equal(a[0].number, 50);
  // closed after both events: stays closed
  a = plan([g], [{ number: 50, state: "closed", state_reason: "completed", closed_at: "2026-11-30T10:00:00Z", body }], NOW);
  assert.deepEqual(a, []);
  // closed before both events: reopens with a comment
  a = plan([g], [{ number: 50, state: "closed", state_reason: "completed", closed_at: "2026-11-28T00:00:00Z", body }], NOW);
  assert.equal(a[0].type, "reopen"); assert.match(a[0].comment, /2 events from real visitors since this issue was closed/);
  // closed as not planned: muted
  a = plan([g], [{ number: 50, state: "closed", state_reason: "not_planned", closed_at: "2026-11-28T00:00:00Z", body }], NOW);
  assert.deepEqual(a, []);
});

test("browser names", () => {
  assert.equal(browserOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Mobile/15E148 Safari/604.1"), "Safari on iOS");
  assert.equal(browserOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36 Edg/131.0"), "Edge on Windows");
  assert.equal(browserOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0"), "Firefox on Windows");
});

test("fingerprints are short hex", () => { assert.match(fingerprint(events[2]), /^[0-9a-f]{12}$/); });
