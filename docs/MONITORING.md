# Monitoring: finding and counting failures

Visit and feature counts (how many people came and what they used) are separate: see [ANALYTICS.md](ANALYTICS.md).

The live site on Cloudflare (https://indiaciv.3yp.workers.dev/) records failures in **Workers Logs**, with **Traces** on.
Settings live in `wrangler.jsonc`, so every release deploy keeps them on.

## What is recorded

| Event | When | Level |
|---|---|---|
| `client_failure` | A visitor's browser hit a failure and sent it to `POST /log` (`src/core/report.ts`) | error |
| `not_found` under `/assets/` | A page asked for a file this deploy does not have (usually an old cached page right after a deploy) | error |
| `not_found` elsewhere | Any other unknown path (often bots) | warn |
| `asset_error` | A request for an existing path failed in another way (for example a 405 or a 5xx) | error for 5xx or under `/assets/`, otherwise warn |
| Request logs and traces | Every request that runs the Worker (the home page `/`, `/log`, `/e` visit counts and unknown paths) | info |

Static files (scripts, data, icons, the state and city pages) are served by Cloudflare before the Worker runs, so they
are not logged and do not count as Worker requests. The one exception is the home page `/` itself: the Worker runs
first for it (`run_worker_first` in `wrangler.jsonc`) to give shared links their own preview cards (#99), so every load
of the map is one Worker request with its own invocation log.

`client_failure` kinds:

| `kind` | Meaning |
|---|---|
| `error` | Uncaught JavaScript error |
| `unhandledrejection` | A promise failed and nothing handled it |
| `resource` | A script, stylesheet or image failed to load |
| `data` | A map data file failed to load (`extra.file` names it) |
| `boot` | The map could not start ("Could not load the map data") |
| `3d` | The 3D view could not start (often no WebGL) |
| `3d-context-lost` | The phone or browser dropped the 3D graphics context |
| `advisors` | An Advisors ledger failed to open (`extra.ledger` names it) |

Each report holds the kind, error name, message, stack (up to 2,000 characters), page path (no query string or hash),
2D or 3D, window size, a random visit ID made fresh on every page load (never stored, not tied to a person or
device; it only lets the monitor count different visits), the browser's user-agent (cut to 200 characters) and the visitor's country. The reporter adds
**no IP address, cookies or stored IDs**, and nothing the visitor typed (an error message is sent as the code wrote it).
A page sends at most 10 reports and never the same failure twice. The Worker accepts reports only from the site's own
pages, and rejects bodies over 8 KB and unknown kinds.

Cloudflare's own **invocation logs** and **traces** (both on) also store details of each Worker request, such as the
URL, method, status and request headers. Treat them as request logs that may include data like the visitor's IP
address, and keep access to the Cloudflare account to the owner.

Only the hosts listed in `REPORT_HOSTS` in `src/core/report.ts` send reports: the Cloudflare site and localhost.
Other hosts and the offline single-file build send nothing (they have no `/log`). If the Cloudflare site gets a
custom domain, add it to that list.

## Where to see them

1. Open https://dash.cloudflare.com and sign in.
2. Left menu: **Workers & Pages** (under Compute), then click **indiaciv**.
3. Open the **Observability** tab.
   - **Events** lists every log line. Search `client_failure` to see browser failures.
   - **Traces** shows each Worker request with its timing.
   - **Query builder** counts them (below).
   - A live tail is under the **Logs** button at the top right (**Begin log stream**), handy while testing.

## Counting failures

In **Observability → Query builder** (or **Investigate**):

1. Visualization: **Count**.
2. Filter: `event` equals `client_failure`.
3. Group by: `kind` (then `message` to find the top individual failures).
4. Time range: Last 24 hours or Last 7 days.

Click **Save query** so it is one click next time. For data files, group by `extra.file`.
For "files missing after a deploy", filter `event` equals `not_found` and `path` starts with `/assets/`.

## Automatic GitHub issues

You do not need to read the logs to find real problems. Every hour (started by the Worker's cron trigger, with GitHub's own schedule as a backup, because GitHub drops many scheduled runs; see #79) the **Hourly site check** GitHub Action
(`.github/workflows/monitor-failures.yml`, code in `scripts/monitor/`) does it:

1. The Worker writes each browser failure report to **Workers Analytics Engine** (dataset `indiaciv_failures`), tagged with where it
   came from: `visitor`, `bot` (automated user-agent such as curl, crawlers, AI agents, headless browsers) or `cloud`
   (a cloud or hosting network such as AWS or Google Cloud).
2. The Action reads the last 30 days of `visitor` failures and drops test errors (messages containing
   "test failure", "indiaciv smoke" or "launch check") and stale-file failures (a missing file, or a script chunk
   that fails to load) in the hour after each deploy, because a page opened before a deploy asks for old files.
   Deploy times are taken from published releases, manual Deploy runs (rollbacks) and, to be safe, the commits on
   `main`; an extra time only makes that window more forgiving.
3. It groups the same failure together, even across deploys (file hashes, line numbers and other numbers are
   ignored; different data files stay separate).
4. **The rule for a real issue.** A failure gets a GitHub issue, labelled `reported-by-monitoring`, only when it hit
   **at least 3 different visits in 7 days** (2 if the map failed to start at all), and those visits are spread over
   **at least 1 hour**. One visit reporting the same error again, or a short burst, never files. A visit is one page
   load, counted by the random visit ID the page sends (below). Missing-file lines from the Worker are only
   logged; the browser's own report of the same problem (with its visit ID) is what counts.
5. The issue shows the counts, different visits, first and last seen, pages, browsers, countries and the latest
   message and stack. Text that came from a report is shown as code, so it cannot mention people or add links.
   Later runs update those counts instead of filing a new issue, rewriting only the block between the
   `monitor:start` and `monitor:end` markers, so notes you add above or below it (or as comments) are kept. If a
   failure has no events left in the last 30 days, its open issue shows zero. Close the issue when the fix is
   merged; it reopens with a comment only if the failure comes back by the same rule (counting visits after the
   close). Close it as **not planned** to stop tracking it.
6. At most **3 new issues** are opened per run, and none while **10** monitor issues are already open (the rest wait
   for later runs), so a flood of fake reports cannot flood the issue list.

The repository is public, so these issues are public too: they show visitors' error messages, stacks, page paths,
browser names and country counts (never IP addresses or visit IDs).

GitHub emails you about new and reopened issues, like any other issue in the repository. Bot and test failures are
still in the logs above, they just never become issues.

### One-time setup (owner)

The Action needs read access to Cloudflare's analytics. Until both secrets exist, each run ends with a warning and
changes nothing.

1. **Create a Cloudflare API token.** Sign in at https://dash.cloudflare.com, click the person icon (top right) →
   **My Profile** → **API Tokens** → **Create Token** → **Custom token: Get started**.
   - Token name: `indiaciv failure monitor`
   - Permissions: **Account** · **Account Analytics** · **Read** (nothing else)
   - Account Resources: **Include** · your account
   - **Continue to summary** → **Create Token**, then copy the token (it is shown once).
2. **Find the account ID.** Open **Workers & Pages**; the **Account ID** is on the right (also the long code after
   `dash.cloudflare.com/` in the address bar).
3. **Add two repository secrets.** On GitHub: the repository → **Settings** → **Secrets and variables** →
   **Actions** → **New repository secret**:
   - `CLOUDFLARE_API_TOKEN`: the token from step 1
   - `CLOUDFLARE_ACCOUNT_ID`: the ID from step 2
4. **Check it.** GitHub → **Actions** → **Hourly site check** → **Run workflow**, tick **Only print what would
   change**, run. The log lists how many failures it read and which issues it would open.

The dataset appears in Cloudflare after the first failure is recorded; until then the Action reports nothing to do.
Analytics Engine must be turned on once per Cloudflare account before the Worker can deploy with it (done on
30 Nov 2026 from **Storage & databases → Analytics Engine**; the example binding that page shows is not needed, the
Worker's own binding is in `wrangler.jsonc`). Until it is on, Workers Builds fails and the previous version stays live.
GitHub pauses scheduled workflows in a public repository after 60 days without commits; if **Actions** shows
**Hourly site check** as disabled, click **Enable workflow**.
Analytics Engine is included in the Workers Free plan (100,000 data points written and 10,000 queries a day; the
Action makes 24 to 48 queries a day, as both the Worker and GitHub's schedule may start it in an hour).

## Alerts

New `reported-by-monitoring` issues are the alert. The same hourly run also opens a `data-refresh-overdue` issue
from the 3rd of a month that still has no successful data refresh (see `refresh/README.md`); a failed start of a
workflow by the Worker's cron trigger is logged as `refresh_dispatch` with its HTTP status. Cloudflare's **Notifications** page (account home →
**Notifications** → **Add**) also lists the Workers alerts your plan offers.

## Limits (Workers Free plan)

Logs are kept for 3 days and capped at 200,000 events per day; on the Paid plan they are kept for 7 days.
The failure data points in Analytics Engine (the same fields as the failure log line, including user-agent, country
and visit ID) are kept for about 3 months.
Every Worker run (a home page load, a `/log` report, an `/e` visit-count send, about two per visit, or an unknown path, including bot probes like `/wp-admin`) writes an invocation log,
a trace and usually one log line, and all of these count toward that daily cap. Worker runs also count toward the
100,000 requests per day limit, about three per visit, so roughly 30,000 visits a day. If it is ever reached, the home
page `/` fails too (it runs the Worker) until the limit resets at midnight UTC, while scripts, data and the state and
city pages keep loading. Before traffic gets near that, move to Workers Paid (10 million requests a month), or remove
`run_worker_first` from `wrangler.jsonc` to serve `/` without the Worker (shared links then all show the site's own card).

If bot traffic or a crash loop starts eating the cap: lower `traces.head_sampling_rate` in `wrangler.jsonc` (for
example to `0.1`; failure logs stay at 100%), and add a rate-limiting rule for `/log` under the account's
**Security → WAF → Rate limiting rules** where the plan offers it.

## Trying it

Open the site, open the browser console and run `setTimeout(() => { throw new Error("test failure") })`.
The report shows in **Observability → Events** within a minute. Because the message says "test failure" it never
becomes a GitHub issue.
