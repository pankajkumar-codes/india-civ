# Monitoring: finding and counting failures

The live site on Cloudflare (https://indiaciv.3yp.workers.dev/) records failures in **Workers Logs**, with **Traces** on.
Settings live in `wrangler.jsonc`, so every deploy from `main` keeps them on.

## What is recorded

| Event | When | Level |
|---|---|---|
| `client_failure` | A visitor's browser hit a failure and sent it to `POST /log` (`src/core/report.ts`) | error |
| `not_found` under `/assets/` | A page asked for a file this deploy does not have (usually an old cached page right after a deploy) | error |
| `not_found` elsewhere | Any other unknown path (often bots) | warn |
| `asset_error` | A request for an existing path failed in another way (for example a 405 or a 5xx) | error for 5xx or under `/assets/`, otherwise warn |
| Request logs and traces | Every request that runs the Worker (`/log` and unknown paths) | info |

Static files (the page, scripts, data, icons) are served by Cloudflare before the Worker runs, so ordinary page loads
are not logged and do not count as Worker requests.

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
2D or 3D, window size, the browser's user-agent (cut to 200 characters) and the visitor's country. The reporter adds
**no IP address, cookies or IDs**, and nothing the visitor typed (an error message is sent as the code wrote it).
A page sends at most 10 reports and never the same failure twice. The Worker accepts reports only from the site's own
pages, and rejects bodies over 8 KB and unknown kinds.

Cloudflare's own **invocation logs** and **traces** (both on) also store details of each Worker request, such as the
URL, method, status and request headers. Treat them as request logs that may include data like the visitor's IP
address, and keep access to the Cloudflare account to the owner.

Only the hosts listed in `REPORT_HOSTS` in `src/core/report.ts` send reports: the Cloudflare site and localhost.
The Vercel copy and the offline single-file build send nothing (they have no `/log`). If the Cloudflare site gets a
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

## Alerts

Cloudflare's **Notifications** page (account home → **Notifications** → **Add**) lists the Workers alerts your plan
offers. If an error-rate alert for Workers is not offered on the plan, check the saved query above after each deploy
and once a day around launch.

## Limits (Workers Free plan)

Logs are kept for 3 days and capped at 200,000 events per day; on the Paid plan they are kept for 7 days.
Every Worker run (a `/log` report or an unknown path, including bot probes like `/wp-admin`) writes an invocation log,
a trace and usually one log line, and all of these count toward that daily cap. Worker runs also count toward the
100,000 requests per day limit; if it is ever reached only `/log` and unknown paths fail, the site itself keeps loading.

If bot traffic or a crash loop starts eating the cap: lower `traces.head_sampling_rate` in `wrangler.jsonc` (for
example to `0.1`; failure logs stay at 100%), and add a rate-limiting rule for `/log` under the account's
**Security → WAF → Rate limiting rules** where the plan offers it.

## Trying it

Open the site, open the browser console and run `setTimeout(() => { throw new Error("test failure") })`.
The report shows in **Observability → Events** within a minute.
