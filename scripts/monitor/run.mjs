// Hourly failure monitor (.github/workflows/monitor-failures.yml).
// Reads real-visitor failures from Workers Analytics Engine, groups them, and opens, updates or reopens
// GitHub issues labelled reported-by-monitoring. Logic lives in failures.mjs; this file only does I/O.
//
// Env: CLOUDFLARE_API_TOKEN (Account Analytics: Read), CLOUDFLARE_ACCOUNT_ID, GITHUB_TOKEN, GITHUB_REPOSITORY.
// DRY_RUN=1 prints the plan without touching GitHub. FIXTURE=path.json reads rows from a file instead of Cloudflare;
// FIXTURE_DEPLOYS='["2026-11-30T14:55:00Z"]' gives deploy times instead of reading main's commits.
import { readFile } from "node:fs/promises";
import { DEFAULTS, rowsToEvents, group, plan, BLOBS } from "./failures.mjs";

const DATASET = "indiaciv_failures";
const env = process.env;
const dry = env.DRY_RUN === "1" || env.DRY_RUN === "true";
const warn = (m) => console.log(`::warning::${m}`);

async function loadRows() {
  if (env.FIXTURE) return JSON.parse(await readFile(env.FIXTURE, "utf8")).data;
  if (!env.CLOUDFLARE_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) {
    warn("CLOUDFLARE_API_TOKEN or CLOUDFLARE_ACCOUNT_ID secret is not set, so the failure monitor cannot read failures yet. See docs/MONITORING.md, 'Automatic GitHub issues'.");
    return null;
  }
  const api = `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/analytics_engine/sql`;
  const query = async (sql) => {
    const r = await fetch(api, { method: "POST", headers: { authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` }, body: sql });
    const text = await r.text();
    if (!r.ok) throw new Error(`Analytics Engine query failed: HTTP ${r.status} ${text.slice(0, 300)}`);
    try { return JSON.parse(text).data ?? []; } catch { return text.split("\n").filter(Boolean).map((name) => ({ name: name.trim() })); }
  };
  // The dataset is created by the Worker's first failure write; until then there is nothing to read.
  const tables = await query("SHOW TABLES");
  if (!tables.some((t) => Object.values(t).includes(DATASET))) { console.log("No failures recorded yet."); return []; }
  const cols = BLOBS.map((_, i) => `blob${i + 1}`).join(", ");
  const sql = `SELECT timestamp, _sample_interval, ${cols}, double1, double2 FROM ${DATASET} ` +
    `WHERE timestamp > NOW() - INTERVAL '${DEFAULTS.historyDays}' DAY AND blob6 = 'visitor' ORDER BY timestamp DESC LIMIT 10000 FORMAT JSON`;
  const rows = await query(sql);
  if (rows.length >= 10000) warn("10,000 failure events read (the query limit): older events were left out, so counts may be low.");
  return rows;
}

async function gh(path, init = {}) {
  const r = await fetch(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "content-type": "application/json", "x-github-api-version": "2022-11-28" },
  });
  if (!r.ok) throw new Error(`GitHub ${init.method || "GET"} ${path}: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.status === 204 ? null : r.json();
}

// Deploy times: Workers Builds deploys every push to main within a few minutes, so main's commit times are used.
async function deployTimes() {
  if (env.FIXTURE_DEPLOYS) return JSON.parse(env.FIXTURE_DEPLOYS).map(Date.parse);
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPOSITORY) return [];
  const since = new Date(Date.now() - DEFAULTS.historyDays * 864e5).toISOString();
  const out = [];
  for (let page = 1; ; page++) {
    const batch = await gh(`/commits?sha=main&since=${since}&per_page=100&page=${page}`);
    out.push(...batch.map((c) => Date.parse(c.commit.committer.date)));
    if (batch.length < 100) return out;
  }
}

async function existingIssues() {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPOSITORY) return [];
  const out = [];
  for (let page = 1; ; page++) {
    const batch = await gh(`/issues?labels=${encodeURIComponent(DEFAULTS.label)}&state=all&per_page=100&page=${page}`);
    out.push(...batch.filter((i) => !i.pull_request));
    if (batch.length < 100) return out;
  }
}

const rows = await loadRows();
if (rows === null) process.exit(0);
const groups = group(rowsToEvents(rows), Date.now(), DEFAULTS, await deployTimes());
const actions = plan(groups, await existingIssues());
console.log(`${rows.length} failure events read, ${groups.length} distinct real-visitor failures, ${actions.filter((a) => a.type !== "pending").length} GitHub change(s).`);
for (const a of actions) {
  if (a.type === "pending") { warn(`${a.count} more failure(s) meet the rule; at most ${DEFAULTS.maxCreates} new issues are opened per run, the rest follow next hour.`); continue; }
  console.log(`- ${a.type}${a.number ? ` #${a.number}` : ""}: ${a.title || a.fp}`);
  if (dry) continue;
  if (a.type === "create") {
    const i = await gh("/issues", { method: "POST", body: JSON.stringify({ title: a.title, body: a.body, labels: a.labels }) });
    console.log(`  opened #${i.number}`);
  } else if (a.type === "update") {
    await gh(`/issues/${a.number}`, { method: "PATCH", body: JSON.stringify({ body: a.body }) });
  } else if (a.type === "reopen") {
    await gh(`/issues/${a.number}`, { method: "PATCH", body: JSON.stringify({ state: "open", body: a.body }) });
    await gh(`/issues/${a.number}/comments`, { method: "POST", body: JSON.stringify({ body: a.comment }) });
  }
}
if (dry && actions[0]?.body) console.log("\nDry run: nothing was changed on GitHub. First planned issue body:\n\n" + (actions[0].body || ""));
