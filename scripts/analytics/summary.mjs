// Pure logic for the weekly "Visitor numbers" Action (#94): the Analytics Engine queries and the Markdown summary.
// No network here; scripts/analytics/run.mjs does the fetching and the GitHub calls.

// Blob order written by worker/index.js (EVENT_BLOBS). Keep both in step.
export const BLOBS = ["event", "detail", "ref", "utm", "device", "country", "source", "visit", "path"];
export const DATASET = "indiaciv_events";
const col = (name) => `blob${BLOBS.indexOf(name) + 1}`;

/** The SQL queries for one window of `days`. Only real browsers (source "visitor"); each row is weighted by its sample interval. */
// Whole UTC days: the `days` days before today (today's partial day is left out).
export function queries(days) {
  const today = "toStartOfInterval(NOW(), INTERVAL '1' DAY)";
  const where = `timestamp >= ${today} - INTERVAL '${Number(days)}' DAY AND timestamp < ${today} AND ${col("source")} = 'visitor'`;
  const n = "SUM(_sample_interval) AS n";
  const views = `${where} AND ${col("event")} = 'view'`;
  return {
    daily: `SELECT toStartOfInterval(timestamp, INTERVAL '1' DAY) AS day, ${n} FROM ${DATASET} WHERE ${views} GROUP BY day ORDER BY day FORMAT JSON`,
    entry: `SELECT ${col("detail")} AS k, ${n} FROM ${DATASET} WHERE ${views} GROUP BY k ORDER BY n DESC FORMAT JSON`,
    device: `SELECT ${col("device")} AS k, ${n} FROM ${DATASET} WHERE ${views} GROUP BY k ORDER BY n DESC FORMAT JSON`,
    ref: `SELECT ${col("ref")} AS k, ${n} FROM ${DATASET} WHERE ${views} GROUP BY k ORDER BY n DESC LIMIT 15 FORMAT JSON`,
    utm: `SELECT ${col("utm")} AS k, ${n} FROM ${DATASET} WHERE ${views} AND ${col("utm")} != '' GROUP BY k ORDER BY n DESC LIMIT 15 FORMAT JSON`,
    country: `SELECT ${col("country")} AS k, ${n} FROM ${DATASET} WHERE ${views} GROUP BY k ORDER BY n DESC LIMIT 10 FORMAT JSON`,
    features: `SELECT ${col("event")} AS e, ${col("detail")} AS k, ${n} FROM ${DATASET} WHERE ${where} AND ${col("event")} NOT IN ('view', 'time') GROUP BY e, k ORDER BY n DESC LIMIT 60 FORMAT JSON`,
    time: `SELECT ${n}, SUM(_sample_interval * if(double3 < 10, 1, 0)) AS short, SUM(_sample_interval * if(double3 >= 60, 1, 0)) AS long, SUM(_sample_interval * double3) AS secs, SUM(_sample_interval * if(${col("detail")} = 'loading', 1, 0)) AS loading FROM ${DATASET} WHERE ${where} AND ${col("event")} = 'time' FORMAT JSON`,
  };
}

const int = (v) => Math.round(Number(v) || 0);
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "–");
const fmt = (x) => int(x).toLocaleString("en-IN");

// Names people read in the summary, for event (and detail) keys from src/core/track.ts.
const FEATURE = {
  explore: "Closed the intro card", search: "Picked a search result", history: "Opened History mode",
  "3d": "Opened the 3D view", lens: "Lens", select: "Opened a panel", open: "Opened", chip: "Top-bar chip", click: "Clicked",
};
const OPEN = { share: "Share", pedia: "Gazetteer", rankings: "Rankings", compare: "Compare", almanac: "Almanac", advisors: "Advisors", gdp: "GDP history", chiphist: "Top-bar history", lenspicker: "All lenses", quiz: "Daily quiz" };

function table(head, rows) {
  if (!rows.length) return "_None yet._\n";
  return `| ${head.join(" | ")} |\n|${head.map(() => "---").join("|")}|\n` + rows.map((r) => `| ${r.join(" | ")} |`).join("\n") + "\n";
}

/** First and last day (YYYY-MM-DD, UTC) of the window that ends before `now`'s day. */
export function windowDays(days, now = new Date()) {
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 864e5;
  return [new Date(end - (days - 1) * 864e5).toISOString().slice(0, 10), new Date(end).toISOString().slice(0, 10)];
}

/** Hidden marker that names one window, so the same week is never posted twice (the Worker cron and GitHub's schedule both start the run). */
export const marker = (days, now = new Date()) => `<!-- visitor-numbers ${windowDays(days, now).join("..")} -->`;

/** `since` for reading the issue's comments: from 2 days before the window's first day, so this week's earlier post is
 *  always in the reply (that endpoint lists oldest first and ignores sort, so without it a long issue would hide it). */
export function commentsSince(days, now = new Date()) {
  return new Date(Date.parse(windowDays(days, now)[0] + "T00:00:00Z") - 2 * 864e5).toISOString();
}

/** Post unless a recent comment already carries this window's marker (a manual run with force posts anyway). */
export const shouldPost = (comments, mark, force = false) => force || !comments.some((c) => String(c.body || "").includes(mark));

/** Markdown summary from the query results ({ name: rows[] }). `days` is the window, `now` a Date. */
export function summarize(res, days, now = new Date()) {
  const views = (res.entry ?? []).reduce((a, r) => a + int(r.n), 0);
  const f = (res.features ?? []).map((r) => ({ e: r.e, k: r.k, n: int(r.n) }));
  const one = (e) => f.filter((x) => x.e === e).reduce((a, x) => a + x.n, 0);
  const t = (res.time ?? [])[0] ?? {};
  const tn = int(t.n);
  const [first, last] = windowDays(days, now);
  let md = `${marker(days, now)}\n## indiaciv visitor numbers, ${first} to ${last} (${days} whole days, UTC)\n\n`;
  md += `Real browsers only (bots and cloud networks left out). Each feature count is the number of page loads that used it at least once. Days run midnight to midnight UTC (05:30 to 05:30 IST).\n\n`;
  md += table(["Measure", "Value"], [
    ["Page loads", fmt(views)],
    ["Closed the intro card", `${fmt(one("explore"))} (${pct(one("explore"), views)})`],
    ["Opened Share", fmt(f.filter((x) => x.e === "open" && x.k === "share").reduce((a, x) => a + x.n, 0))],
    ["Left within 10 seconds", tn ? `${fmt(t.short)} (${pct(int(t.short), tn)})` : "–"],
    ["Stayed a minute or more", tn ? `${fmt(t.long)} (${pct(int(t.long), tn)})` : "–"],
    ["Average time before first leaving the tab", tn ? `${Math.round(Number(t.secs) / tn)} s` : "–"],
    ["Left before the map finished loading", tn ? `${fmt(t.loading)} (${pct(int(t.loading), tn)})` : "–"],
  ]);
  md += `\n### Page loads per day\n\n` + table(["Day", "Page loads"], (res.daily ?? []).map((r) => [String(r.day).slice(0, 10), fmt(r.n)]));
  md += `\n### How they arrived\n\n` + table(["Opened", "Page loads"], (res.entry ?? []).map((r) => [{ home: "Home page", link: "A shared link to a place, lens or advisor", hash: "A link to a map position" }[r.k] ?? (r.k || "unknown"), fmt(r.n)]));
  md += `\n### Where from (referring site)\n\n` + table(["Site", "Page loads"], (res.ref ?? []).map((r) => [r.k || "direct, app or hidden", fmt(r.n)]));
  if ((res.utm ?? []).length) md += `\n### Campaign tags (utm_source)\n\n` + table(["Tag", "Page loads"], res.utm.map((r) => [r.k, fmt(r.n)]));
  md += `\n### Device\n\n` + table(["Device", "Page loads"], (res.device ?? []).map((r) => [r.k || "unknown", `${fmt(r.n)} (${pct(int(r.n), views)})`]));
  md += `\n### Country\n\n` + table(["Country", "Page loads"], (res.country ?? []).map((r) => [r.k || "unknown", fmt(r.n)]));
  md += `\n### Features used\n\n` + table(["Feature", "Detail", "Page loads"], f.map((x) => [FEATURE[x.e] ?? x.e, x.e === "open" ? OPEN[x.k] ?? x.k : x.k || "", fmt(x.n)]));
  return md;
}
