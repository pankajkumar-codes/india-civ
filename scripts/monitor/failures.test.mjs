// node --test scripts/monitor/*.test.mjs  (also run in CI's build job)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { datasetListed, rowsToEvents, group, plan, fingerprint, fingerprintKey, topFrame, browserOf, issueBody, issueTitle, mergeBody, MARKER, qualifyingVisits, isStaleFile, DEFAULTS } from "./failures.mjs";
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
  assert.equal(trafficSource("Mozilla/5.0 (compatible; Googlebot/2.1)", 15169), "bot");
  assert.equal(trafficSource("Mozilla/5.0 (Linux; Android 13; CUBOT_X30) Chrome/120 Mobile", 1), "visitor");
  assert.equal(trafficSource("Mozilla/5.0 (Linux; Android 13; CUBOT NOTE 30) Chrome/120 Mobile", 1), "visitor");
  assert.ok(!groups.some((g) => g.sample.ua.startsWith("claude-cli")), "bot asset miss filtered");
  assert.ok(!groups.some((g) => /test failure/.test(g.sample.message)), "owner test error filtered");
  assert.ok(!groups.some((g) => /reading 'x'/.test(g.sample.message)), "cloud-network error filtered");
});

test("the same failure groups across deploys (hashes, line numbers) but not across data files", () => {
  const data = groups.filter((g) => g.kind === "data");
  assert.equal(data.length, 2, "monsoon and elhist are separate failures");
  assert.equal(data.find((g) => g.count === 3)?.sample.extra, '{"file":"monsoon"}');
  const miss = groups.filter((g) => g.event === "not_found");
  assert.equal(miss.length, 1, "two hashes of the 3D chunk are one missing-file failure");
  assert.equal(miss[0].count, 2);
  assert.equal(topFrame("Error: x\n    at https://h.dev/assets/data-web-i_pkmnHX.js:1:1566"), "/assets/data-web-*.js");
  assert.equal(topFrame("f@https://h.dev/assets/app-Q1w2e3r4.js:3:9"), "/assets/app-*.js");
  // Rollup hashes can contain - and _
  assert.equal(topFrame("Error: x\n    at https://h.dev/assets/app-DpAY15-_.js:1:2"), topFrame("Error: x\n    at https://h.dev/assets/app-Ab-dEfGh.js:9:9"));
  assert.equal(fingerprintKey({ event: "not_found", path: "/assets/app-DpAY15-_.js" }), fingerprintKey({ event: "not_found", path: "/assets/app-Ab-dEfGh.js" }));
  // the message line is not a frame, even when it looks like one
  assert.equal(topFrame("Error: bad value at /x/y.js\n    at https://h.dev/assets/index-BYnyyLl2.js:1:7"), "/assets/index-*.js");
});

test("strict rule: 3+ different visits spread over 1+ hour; map failing to start needs 2", () => {
  const actions = plan(groups, [], NOW);
  const titles = actions.map((a) => a.title).sort();
  assert.deepEqual(titles, [
    "Site failure: Map data failed to load (monsoon): HTTP 404",
    "Site failure: Map failed to start: Map data could not be read",
  ]);
  for (const a of actions) { assert.equal(a.type, "create"); assert.ok(a.labels.includes("reported-by-monitoring")); }
  assert.ok(actions.find((a) => /Map failed/.test(a.title)).labels.includes("severity: high"));
  // why the others did not file
  const g = (re) => groups.find((x) => re.test(x.sample.message || x.sample.path));
  assert.equal(qualifyingVisits(g(/WebGL/), 0), 0, "one visit reporting 3 times is one visit");
  assert.equal(g(/WebGL/).visits.size, 1);
  assert.equal(qualifyingVisits(g(/ledger/), 0), 0, "4 visits inside 20 minutes is a burst");
  assert.equal(g(/ledger/).visits.size, 4);
  assert.ok(!groups.some((x) => x.event === "not_found" && qualifyingVisits(x, 0)), "missing-file lines carry no visit and never file");
  assert.ok(!groups.some((x) => x.kind === "elhist"), "sanity");
});

test("stale files in the hour after a deploy are ignored", () => {
  const stale = groups.find((x) => x.kind === "3d" && /dynamically imported/.test(x.sample.message));
  assert.equal(stale?.visits.size, 3, "without a deploy time they are counted");
  const withDeploy = group(events, NOW, DEFAULTS, [Date.parse("2026-11-30T14:55:00Z")]);
  const after = withDeploy.find((x) => x.kind === "3d" && /dynamically imported/.test(x.sample.message));
  assert.equal(after?.visits.size ?? 0, 1, "only the visit from before the deploy is left");
  assert.ok(isStaleFile({ event: "not_found" }) && isStaleFile({ kind: "resource" }) && !isStaleFile({ kind: "data", message: "HTTP 404" }));
});

test("issue body carries the evidence and a stable fingerprint marker", () => {
  const g = find((g) => g.kind === "data" && g.count === 3);
  const body = issueBody(g, NOW);
  assert.ok(body.startsWith(MARKER(g.fp)));
  for (const s of ["| Events, last 7 days | 3 |", "| Different visits, last 30 days | 3 |", "at least 3 different visits", "First seen", "Last seen", "Samsung Internet on Android (1)", "Safari on iOS (1)", "file=monsoon", "HTTP 404", "/assets/data-web-Zx81kQpa.js"]) assert.ok(body.includes(s), s);
  assert.match(body, /29 Nov 2026/);
  assert.ok(!/claude|generated/i.test(body), "no AI traces in issue text");
});

test("existing issues are updated, not duplicated; closed ones reopen only when the failure returns", () => {
  const g = find((g) => g.kind === "data" && g.count === 3);
  const body = issueBody(g, NOW);
  // open, unchanged except the timestamp: nothing to do
  let a = plan([g], [{ number: 50, state: "open", body: body.replace(/_Updated .*_$/, "_Updated earlier._") }], NOW);
  assert.deepEqual(a, []);
  // open, counts changed: update in place
  a = plan([g], [{ number: 50, state: "open", body: body.replace("| 3 |", "| 1 |") }], NOW);
  assert.equal(a.length, 1); assert.equal(a[0].type, "update"); assert.equal(a[0].number, 50);
  // closed with only 2 visits after it (09:00 and 12:30): stays closed
  a = plan([g], [{ number: 50, state: "closed", state_reason: "completed", closed_at: "2026-11-30T08:00:00Z", body }], NOW);
  assert.deepEqual(a, []);
  // closed before all 3 visits: reopens with a comment
  a = plan([g], [{ number: 50, state: "closed", state_reason: "completed", closed_at: "2026-11-28T00:00:00Z", body }], NOW);
  assert.equal(a[0].type, "reopen"); assert.match(a[0].comment, /3 different visits from real visitors hit it since this issue was closed/);
  // closed as not planned: muted
  a = plan([g], [{ number: 50, state: "closed", state_reason: "not_planned", closed_at: "2026-11-28T00:00:00Z", body }], NOW);
  assert.deepEqual(a, []);
});

test("report text cannot ping people, add links or flood the issue list", () => {
  const base = events.find((e) => e.kind === "boot" && /could not be read/.test(e.message));
  const evil = [];
  for (let k = 0; k < 6; k++) for (const [v, h] of [["a", 10], ["b", 12]]) {
    evil.push({ ...base, message: `@pankajkumar-codes [click](https://x.example) ![i](https://x.example/i.png) <b>${"abcdef"[k].repeat(3)}</b>`, path: "/@someone [x](https://y.example)", extra: '{"file":"@x |y"}', visit: `${v}${k}xxxxxxxx`, time: Date.parse(`2026-11-30T${h}:00:00Z`) });
  }
  const gs = group(evil, NOW);
  const a = plan(gs, [], NOW);
  const creates = a.filter((x) => x.type === "create");
  assert.equal(creates.length, DEFAULTS.maxCreates, "at most 3 new issues per run");
  assert.deepEqual(a.find((x) => x.type === "pending"), { type: "pending", count: 6 - DEFAULTS.maxCreates });
  // and nothing new while 10 monitor issues are open
  const openIssues = Array.from({ length: DEFAULTS.maxOpen }, (_, n) => ({ number: 100 + n, state: "open", body: "" }));
  const full = plan(gs, openIssues, NOW);
  assert.equal(full.filter((x) => x.type === "create").length, 0);
  assert.deepEqual(full.find((x) => x.type === "pending"), { type: "pending", count: 6 });
  for (const c of creates) {
    assert.ok(!/[@\[\]<>!`]/.test(c.title), c.title);
    const outsideCode = c.body.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
    assert.ok(!/@|x\.example|y\.example|<b>/.test(outsideCode), "untrusted text only inside code: " + outsideCode);
  }
});

test("owner edits outside the monitor's block are kept, Windows line endings do not cause rewrites", () => {
  const g = groups.find((x) => x.kind === "data" && x.count === 3);
  const body = issueBody(g, NOW);
  const edited = ("Owner note: fixed in #99?\n\n" + body + "\n\nMore notes.").replace(/\n/g, "\r\n");
  assert.deepEqual(plan([g], [{ number: 7, state: "open", body: edited }], NOW + 3600e3), [], "same counts, CRLF: no rewrite");
  const merged = mergeBody(edited, issueBody(g, NOW).replace("| 3 |", "| 4 |"));
  assert.ok(merged.startsWith("Owner note: fixed in #99?") && merged.endsWith("More notes.") && merged.includes("| 4 |"));
});

test("open issues with no events left show zero recent events", () => {
  const g = groups.find((x) => x.kind === "data" && x.count === 3);
  const a = plan([], [{ number: 8, state: "open", body: issueBody(g, NOW) }], NOW);
  assert.equal(a.length, 1); assert.equal(a[0].type, "update");
  assert.match(a[0].body, /\| Events, last 7 days \| 0 \|/); assert.ok(a[0].body.includes("_Updated 30 Nov 2026, 9:00 pm IST._")); assert.match(a[0].body, /\| Different visits, last 30 days \| 0 \|/);
  assert.deepEqual(plan([], [{ number: 8, state: "open", body: a[0].body }], NOW), [], "already zero: no change");
});

test("browser names", () => {
  assert.equal(browserOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Mobile/15E148 Safari/604.1"), "Safari on iOS");
  assert.equal(browserOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36 Edg/131.0"), "Edge on Windows");
  assert.equal(browserOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0"), "Firefox on Windows");
});

test("SHOW TABLES reply is read whatever its format", () => {
  assert.ok(datasetListed('{"meta":[{"name":"dataset"}],"data":[{"dataset":"indiaciv_failures","type":"x"}],"rows":1}', "indiaciv_failures"));
  assert.ok(datasetListed("other_table\tx\nindiaciv_failures\tAnalytics Engine\n", "indiaciv_failures"));
  assert.ok(datasetListed("indiaciv_failures", "indiaciv_failures"));
  assert.ok(!datasetListed('{"data":[{"dataset":"indiaciv_failures_old"}]}', "indiaciv_failures"));
  assert.ok(!datasetListed('{"data":[]}', "indiaciv_failures"));
});

test("fingerprints are short hex", () => { assert.match(fingerprint(events[2]), /^[0-9a-f]{12}$/); });
