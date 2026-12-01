// Worker cron triggers start the scheduled GitHub workflows (#79). Run: node --test scripts/monitor/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker, { dispatch, DISPATCH } from "../../worker/index.js";

const quiet = () => { const o = { log: console.log, warn: console.warn, error: console.error }; console.log = console.warn = console.error = () => {}; return () => Object.assign(console, o); };

test("every cron in wrangler.jsonc maps to a workflow file that exists", () => {
  const cfg = JSON.parse(readFileSync("wrangler.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, ""));
  assert.deepEqual([...cfg.triggers.crons].sort(), Object.keys(DISPATCH).sort());
  for (const wf of Object.values(DISPATCH)) assert.ok(readFileSync(`.github/workflows/${wf}`, "utf8").includes("workflow_dispatch"), wf);
});

test("daily cron starts the refresh on main with the token", async () => {
  let call;
  const r = await dispatch("17 3 * * *", { GH_DISPATCH_TOKEN: "t0k" }, async (url, init) => { call = { url, init }; return new Response(null, { status: 204 }); });
  assert.equal(r, "started");
  assert.equal(call.url, "https://api.github.com/repos/pankajkumar-codes/india-civ/actions/workflows/refresh-data.yml/dispatches");
  assert.equal(call.init.method, "POST");
  assert.equal(call.init.headers.authorization, "Bearer t0k");
  assert.deepEqual(JSON.parse(call.init.body), { ref: "main" });
});

test("hourly cron starts the monitor", async () => {
  let url;
  await dispatch("23 * * * *", { GH_DISPATCH_TOKEN: "x" }, async (u) => { url = u; return new Response(null, { status: 204 }); });
  assert.match(url, /monitor-failures\.yml\/dispatches$/);
});

test("no token: warns, calls nothing", async () => {
  const restore = quiet();
  try {
    const r = await dispatch("17 3 * * *", {}, async () => assert.fail("must not call GitHub"));
    assert.equal(r, "no-token");
  } finally { restore(); }
});

test("GitHub refuses: throws so the cron run shows as failed", async () => {
  const restore = quiet();
  try {
    await assert.rejects(dispatch("17 3 * * *", { GH_DISPATCH_TOKEN: "x" }, async () => new Response("Bad credentials", { status: 401 })), /HTTP 401/);
  } finally { restore(); }
});

test("scheduled() hands the dispatch to waitUntil", async () => {
  const restore = quiet();
  try {
    let p;
    await worker.scheduled({ cron: "17 3 * * *" }, {}, { waitUntil: (x) => { p = x; } });
    assert.equal(await p, "no-token");
  } finally { restore(); }
});
