// Pure logic for the "Monitor failures" GitHub Action: turn failure data points from Workers Analytics
// Engine into grouped failures, decide which deserve a GitHub issue, and write the issue text.
// No network here; scripts/monitor/run.mjs does the fetching and the GitHub calls.
import { createHash } from "node:crypto";

// Blob order written by worker/index.js record(). Keep both in step.
export const BLOBS = ["event", "kind", "message", "stack", "path", "source", "ua", "country", "view", "extra", "status", "visit"];

export const DEFAULTS = {
  windowDays: 7, // threshold window
  historyDays: 30, // stats shown on the issue
  minVisits: 3, // different visits (page loads) in the window before an issue opens or reopens
  minVisitsBoot: 2, // the map failing to start at all is filed sooner
  minSpanMs: 3600e3, // those visits must spread over at least an hour: one burst is not enough
  deployGraceMs: 3600e3, // stale-file failures in the hour after a deploy are ignored
  maxCreates: 3, // new issues per run at most
  maxOpen: 10, // no new issues while this many monitor issues are open: fake reports cannot grow the list without end
  label: "reported-by-monitoring",
};

// Owner and CI test errors: kept in the logs, never filed. docs/MONITORING.md tells the owner to use "test failure".
const IGNORE_MESSAGES = [/\btest failure\b/i, /indiaciv smoke/i, /launch check/i];
// A page opened before a deploy asks for files the deploy removed; that clears up by itself.
const STALE_FILE = /dynamically imported module|importing a module script failed|loading (css )?chunk|failed to load module script|error loading dynamically/i;
export const isStaleFile = (e) => e.event === "not_found" || e.kind === "resource" || STALE_FILE.test(e.message || "");

/** Is `name` in a SHOW TABLES reply? Works for JSON and for tab-separated text, whatever the columns. */
export const datasetListed = (reply, name) => new RegExp(`(^|[^A-Za-z0-9_])${name}([^A-Za-z0-9_]|$)`, "m").test(String(reply || ""));

/** Rows from the Analytics Engine SQL API (FORMAT JSON) to plain events. */
export function rowsToEvents(rows) {
  return rows.map((r) => {
    const e = { time: Date.parse(String(r.timestamp).replace(" ", "T") + (String(r.timestamp).endsWith("Z") ? "" : "Z")), weight: Number(r._sample_interval) || 1 };
    BLOBS.forEach((name, i) => { e[name] = r[`blob${i + 1}`] ?? ""; });
    e.vw = Number(r.double1) || 0; e.vh = Number(r.double2) || 0;
    return e;
  });
}

const norm = (s) => String(s || "")
  .replace(/[?#].*$/gm, "")
  .replace(/-[A-Za-z0-9_-]{8}(\.(js|css|json|png|jpg|svg|webp))/g, "-*$1") // content hashes in file names (Rollup: 8 chars, may hold - and _)
  .replace(/\d+/g, "N")
  .replace(/\s+/g, " ")
  .trim()
  .slice(0, 200);

/** The first stack frame's file, without hash, line or column: groups the same bug across deploys. */
export function topFrame(stack) {
  const lines = String(stack || "").split("\n");
  // Chrome/Firefox stacks start with the message line ("TypeError: ..."), which is not a frame.
  for (const line of /^\s*at |@/.test(lines[0]) ? lines : lines.slice(1)) {
    const m = /(?:at .*?\(?|@)((?:https?:\/\/[^/\s]+)?\/[^\s:)]+)/.exec(line);
    if (m) return norm(m[1].replace(/^https?:\/\/[^/]+/, ""));
  }
  return "";
}

/** Same failure, same fingerprint: kind + normalised message + first stack file (or the missing path). */
export function fingerprintKey(e) {
  if (e.event !== "client_failure") return `${e.event}|${norm(e.path)}`;
  let file = "";
  try { file = JSON.parse(e.extra || "{}").file || ""; } catch { /* not JSON */ }
  return `${e.kind}|${norm(e.message)}|${topFrame(e.stack)}|${file}`;
}
export const fingerprint = (e) => createHash("sha1").update(fingerprintKey(e)).digest("hex").slice(0, 12);

/** deploys: times (ms) the site was deployed. */
export function isNoise(e, deploys = [], opts = DEFAULTS) {
  if (e.source !== "visitor") return true;
  if (IGNORE_MESSAGES.some((r) => r.test(e.message || ""))) return true;
  return isStaleFile(e) && deploys.some((d) => e.time >= d && e.time < d + opts.deployGraceMs);
}

export function browserOf(ua) {
  ua = String(ua || "");
  const b = /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera"
    : /Firefox\//.test(ua) ? "Firefox" : /(Chrome|CriOS)\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Other";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /Linux|CrOS/.test(ua) ? "Linux" : "other";
  return `${b} on ${os}`;
}

const tally = (m, k, w) => { if (k) m.set(k, (m.get(k) || 0) + w); };
const top = (m, n = 5) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);

/** Group real-visitor failures by fingerprint, with counts and evidence. */
export function group(events, now = Date.now(), opts = DEFAULTS, deploys = []) {
  const since = now - opts.windowDays * 864e5;
  const groups = new Map();
  for (const e of events) {
    if (isNoise(e, deploys, opts)) continue;
    const fp = fingerprint(e);
    let g = groups.get(fp);
    if (!g) {
      g = { fp, key: fingerprintKey(e), event: e.event, kind: e.kind, count: 0, recent: 0, visits: new Set(), first: e.time, last: e.time, sample: e,
        pages: new Map(), browsers: new Map(), countries: new Map(), views: new Map(), times: [] };
      groups.set(fp, g);
    }
    g.count += e.weight;
    if (e.time >= since) g.recent += e.weight;
    if (e.visit) g.visits.add(e.visit);
    if (e.time < g.first) g.first = e.time;
    if (e.time >= g.last) { g.last = e.time; g.sample = e; }
    tally(g.pages, e.path, e.weight);
    tally(g.browsers, browserOf(e.ua), e.weight);
    tally(g.countries, e.country, e.weight);
    if (e.event === "client_failure") tally(g.views, e.view, e.weight);
    g.times.push([e.time, e.visit]);
  }
  return [...groups.values()];
}

/**
 * The rule for a real issue, over the events after `from`: enough different visits (page loads), spread over
 * at least an hour. Events without a visit ID (missing-file lines from the Worker) never count; the browser's
 * own report of the same problem does. Returns the number of qualifying visits, or 0.
 */
export function qualifyingVisits(g, from, opts = DEFAULTS) {
  const firstByVisit = new Map();
  for (const [time, visit] of g.times) if (visit && time > from && !(firstByVisit.get(visit) <= time)) firstByVisit.set(visit, time);
  const times = [...firstByVisit.values()];
  const need = g.kind === "boot" ? opts.minVisitsBoot : opts.minVisits;
  if (times.length < need || Math.max(...times) - Math.min(...times) < opts.minSpanMs) return 0;
  return times.length;
}
export const meetsThreshold = (g, now = Date.now(), opts = DEFAULTS) => qualifyingVisits(g, now - opts.windowDays * 864e5, opts) > 0;

const KIND_TEXT = {
  error: "JavaScript error", unhandledrejection: "Unhandled promise rejection", resource: "File failed to load",
  data: "Map data failed to load", boot: "Map failed to start", "3d": "3D view failed to start",
  "3d-context-lost": "3D graphics context lost", advisors: "Advisors panel failed",
};

// Titles are plain text on GitHub, but keep report text from looking like mentions, links or HTML.
const plain = (t) => String(t).replace(/[@<>\[\]!`]/g, " ").replace(/\s+/g, " ").trim();

export function issueTitle(g) {
  return plain(rawTitle(g)).slice(0, 120);
}
function rawTitle(g) {
  // Only browser reports (client_failure) carry a visit ID, so only they can ever file an issue.
  const s = g.sample;
  let what = KIND_TEXT[g.kind] || g.kind;
  try { const file = JSON.parse(s.extra || "{}").file; if (file) what += ` (${file})`; } catch { /* not JSON */ }
  const msg = String(s.message || "").replace(/\s+/g, " ").slice(0, 80);
  return `Site failure: ${what}${msg ? `: ${msg}` : ""}`.slice(0, 120);
}

export const severityOf = (g) => (g.kind === "boot" || g.kind === "data" ? "high" : "medium");

const ist = (t) => new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) + " IST";
// Report text comes from the open internet: never let it render as Markdown (mentions, links, images, HTML).
const code = (v) => "`" + String(v).replace(/[`\r\n|]/g, "'").slice(0, 200) + "`";
const list = (m, asCode = false) => top(m).map(([k, n]) => `${asCode ? code(k) : k} (${n})`).join(", ") || "-";
const fence = (s) => "```\n" + String(s).replace(/```/g, "'''") + "\n```";

export const MARKER = (fp) => `<!-- monitor-fingerprint: ${fp} -->`;
// The monitor only rewrites what is between these; anything the owner adds outside them is kept.
const START = "<!-- monitor:start -->", END = "<!-- monitor:end -->";
export const fingerprintFromBody = (body) => /<!-- monitor-fingerprint: ([0-9a-f]{12}) -->/.exec(body || "")?.[1] || null;

export function issueBody(g, now = Date.now(), opts = DEFAULTS) {
  const s = g.sample;
  let extra = "";
  try { const x = JSON.parse(s.extra || "null"); if (x && typeof x === "object") extra = Object.entries(x).map(([k, v]) => `${k}=${v}`).join(", "); } catch { /* not JSON */ }
  const rows = [
    ["Failure", g.event === "client_failure" ? `${KIND_TEXT[g.kind] || g.kind} (\`${g.kind}\`)` : `\`${g.event}\`${s.status ? ` (HTTP ${s.status})` : ""}`],
    [`Events, last ${opts.windowDays} days`, String(g.recent)],
    [`Different visits, last ${opts.historyDays} days`, String(g.visits.size)],
    [`Events, last ${opts.historyDays} days`, String(g.count)],
    ["First seen", ist(g.first)],
    ["Last seen", ist(g.last)],
    ["Pages", list(g.pages, true)],
    ["Browsers", list(g.browsers)],
    ["Countries", list(g.countries)],
  ];
  if (g.views.size) rows.push(["2D / 3D", list(g.views)]);
  if (extra) rows.push(["Details", code(extra)]);
  const parts = [
    MARKER(g.fp),
    START,
    `Filed automatically by the hourly **Monitor failures** check from real visitors' failure reports on https://indiaciv.3yp.workers.dev/: it hit at least ${g.kind === "boot" ? opts.minVisitsBoot : opts.minVisits} different visits spread over at least an hour (bots, automated clients, cloud networks, test errors and stale files in the hour after a deploy are left out). Counts are updated on each run; see [docs/MONITORING.md](https://github.com/pankajkumar-codes/india-civ/blob/main/docs/MONITORING.md).`,
    "",
    "| | |",
    "|---|---|",
    ...rows.map(([k, v]) => `| ${k} | ${String(v).replace(/\n/g, " ")} |`),
    "",
    "### Latest sample",
  ];
  if (s.message) parts.push("Message:", fence(String(s.message).slice(0, 500)));
  if (s.stack) parts.push("Stack:", fence(String(s.stack).slice(0, 1500)));
  if (!s.message && !s.stack) parts.push(`Path: ${code(s.path)}`);
  parts.push("", `Browser: ${browserOf(s.ua)}${s.vw ? `, window ${s.vw}x${s.vh}` : ""}`);
  parts.push("", `Grouping key: ${code(g.key)}`);
  parts.push("", `**Severity:** ${severityOf(g)}. Close this issue when a fix is merged; it reopens if the failure comes back by the same rule. Close it as "not planned" to stop tracking it.`);
  parts.push("", `_Updated ${ist(now)}._`, END);
  return parts.join("\n");
}

/** The monitor's own part of a body, without the "Updated" line: tells whether anything real changed. */
const generated = (body) => {
  const b = String(body || "").replace(/\r\n/g, "\n");
  const i = b.indexOf(START), j = b.indexOf(END);
  return (i >= 0 && j > i ? b.slice(i, j) : b).replace(/\n_Updated .*_\s*$/, "").trim();
};
/** Put a new generated part into an existing body, keeping whatever the owner wrote around it. */
export function mergeBody(existing, fresh) {
  const b = String(existing || "").replace(/\r\n/g, "\n");
  const i = b.indexOf(START), j = b.indexOf(END);
  if (i < 0 || j < i) return fresh;
  const k = fresh.indexOf(START), l = fresh.indexOf(END);
  return b.slice(0, i) + fresh.slice(k, l + END.length) + b.slice(j + END.length);
}

/**
 * Decide what to do on GitHub. `issues`: existing issues with the monitor label
 * ({ number, state, state_reason, closed_at, body }). Returns a list of actions.
 */
export function plan(groups, issues, now = Date.now(), opts = DEFAULTS) {
  const byFp = new Map();
  let open = issues.filter((i) => i.state === "open").length;
  for (const i of issues) { const fp = fingerprintFromBody(i.body); if (fp && !byFp.has(fp)) byFp.set(fp, i); }
  const actions = [];
  let creates = 0, pending = 0;
  const seen = new Set();
  for (const g of groups.sort((a, b) => b.recent - a.recent)) {
    seen.add(g.fp);
    const issue = byFp.get(g.fp);
    const body = issueBody(g, now, opts);
    if (!issue) {
      if (!meetsThreshold(g, now, opts)) continue;
      if (creates >= opts.maxCreates || open >= opts.maxOpen) { pending++; continue; }
      creates++; open++;
      actions.push({ type: "create", fp: g.fp, title: issueTitle(g), body, labels: [opts.label, "bug", `severity: ${severityOf(g)}`] });
      continue;
    }
    if (issue.state === "open") {
      if (generated(issue.body) !== generated(body)) actions.push({ type: "update", fp: g.fp, number: issue.number, body: mergeBody(issue.body, body) });
      continue;
    }
    if (issue.state_reason === "not_planned") continue; // muted by the owner
    const closedAt = Date.parse(issue.closed_at);
    const again = qualifyingVisits(g, closedAt, opts);
    if (again > 0) {
      actions.push({ type: "reopen", fp: g.fp, number: issue.number, body: mergeBody(issue.body, body),
        comment: `This failure came back: ${again} different visits from real visitors hit it since this issue was closed (${ist(closedAt)}), the latest at ${ist(g.last)}. Reopened by the hourly failure monitor.` });
    }
  }
  // Open issues with no events left in the history window: show zero recent events instead of stale counts.
  for (const [fp, issue] of byFp) {
    if (seen.has(fp) || issue.state !== "open") continue;
    const b = String(issue.body || "").replace(/\r\n/g, "\n");
    const zeroed = b.replace(/(\| (?:Events|Different visits), last \d+ days \| )\d+( \|)/g, "$10$2");
    if (zeroed !== b) actions.push({ type: "update", fp, number: issue.number, body: zeroed.replace(/_Updated .*_/, `_Updated ${ist(now)}._`) });
  }
  if (pending) actions.push({ type: "pending", count: pending });
  return actions;
}
