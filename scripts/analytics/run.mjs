// Weekly "Visitor numbers" Action (.github/workflows/visitor-summary.yml, #94). Reads the visit and feature counts
// from Workers Analytics Engine, writes the summary to the run page and adds it as a comment on the standing
// GitHub issue "Visitor numbers" (label visitor-stats), opening that issue the first time.
// Env: CLOUDFLARE_API_TOKEN (Account Analytics: Read), CLOUDFLARE_ACCOUNT_ID, GITHUB_TOKEN, GITHUB_REPOSITORY,
// DAYS (default 7), DRY_RUN=1 prints only, FORCE=1 posts even if this window was already posted. FIXTURE=path.json reads { name: rows[] } from a file instead of Cloudflare.
import { readFile, appendFile } from "node:fs/promises";
import { queries, summarize, marker, shouldPost, commentsSince, DATASET } from "./summary.mjs";
import { datasetListed } from "../monitor/failures.mjs";

const env = process.env;
const days = Math.max(1, Math.min(90, Number(env.DAYS) || 7));
const dry = env.DRY_RUN === "1" || env.DRY_RUN === "true";
const force = env.FORCE === "1" || env.FORCE === "true";
const TITLE = "Visitor numbers";
const LABEL = "visitor-stats";

async function load() {
  if (env.FIXTURE) return JSON.parse(await readFile(env.FIXTURE, "utf8"));
  if (!env.CLOUDFLARE_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) {
    console.log("::warning::CLOUDFLARE_API_TOKEN or CLOUDFLARE_ACCOUNT_ID secret is not set, so visitor numbers cannot be read.");
    return null;
  }
  const api = `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/analytics_engine/sql`;
  const sql = async (q) => {
    const r = await fetch(api, { method: "POST", headers: { authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` }, body: q });
    const text = await r.text();
    if (!r.ok) throw new Error(`Analytics Engine query failed: HTTP ${r.status} ${text.slice(0, 300)}`);
    return text;
  };
  // The dataset appears with the Worker's first write; until then there is nothing to read.
  if (!datasetListed(await sql("SHOW TABLES"), DATASET)) return {};
  const out = {};
  for (const [name, q] of Object.entries(queries(days))) out[name] = JSON.parse(await sql(q)).data ?? [];
  return out;
}

async function gh(path, init = {}) {
  const r = await fetch(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "content-type": "application/json", "x-github-api-version": "2022-11-28" },
  });
  if (!r.ok) throw new Error(`GitHub ${init.method || "GET"} ${path}: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

const res = await load();
if (res === null) process.exit(0);
const md = summarize(res, days);
console.log(md);
if (env.GITHUB_STEP_SUMMARY) await appendFile(env.GITHUB_STEP_SUMMARY, md);
if (dry || !env.GITHUB_TOKEN || !env.GITHUB_REPOSITORY) process.exit(0);

const open = await gh(`/issues?state=open&labels=${LABEL}&per_page=10`);
let issue = open.find((i) => i.title === TITLE && !i.pull_request);
if (!issue) {
  issue = await gh("/issues", { method: "POST", body: JSON.stringify({
    title: TITLE, labels: [LABEL],
    body: "Weekly visitor numbers for the live site, added as a comment every Monday morning (IST). How they are counted: docs/ANALYTICS.md.",
  }) });
}
// the Worker cron and GitHub's schedule both start this run on Mondays: post each window once. This endpoint lists
// comments oldest first and ignores sort, so read only those since shortly before the window (a handful).
const recent = await gh(`/issues/${issue.number}/comments?since=${encodeURIComponent(commentsSince(days))}&per_page=100`);
if (!shouldPost(recent, marker(days), force)) { console.log(`#${issue.number} already has this window; not posting again.`); process.exit(0); }
await gh(`/issues/${issue.number}/comments`, { method: "POST", body: JSON.stringify({ body: md }) });
console.log(`Posted to #${issue.number}.`);
