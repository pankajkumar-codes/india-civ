# Visitor numbers: how visits and features are counted

Added in #94 so we can see how many people open the site, where they come from and what they use, without cookies
or any third-party service. Counting runs only on the Cloudflare site (and localhost); the offline single-file build sends nothing.

## What is sent

`src/core/track.ts` sends small JSON bodies to the site's own `POST /e` (handled by `worker/index.js`):

- **When the page opens:** one `view` event, before any map data loads, so a visit counts even if the map fails.
- **Each time the tab is hidden** (switching apps or tabs, closing the page): the features opened since the last send,
  at most 20 events a request. This starts with the page itself, so a visitor who leaves while the map is still
  loading is counted too. Each event and detail is counted **once per page load**, so every count means
  "page loads that did this".

What a link opens (a place, lens, history year or advisor, whether the page was opened from the link or the link
was pasted into an open tab) is not counted as the visitor's own choice; only what they do afterwards is.

| Event | Detail | Meaning |
|---|---|---|
| `view` | `home`, `link` (a shared link to a place, lens, mode or advisor), `hash` (a link to a map position) | The page was opened |
| `explore` | | The intro card was closed (Explore, Enter, Escape, a click outside it or a Start-here tile) |
| `lens` | lens id, for example `population` | A lens was chosen (the lens a shared link opens is not counted) |
| `history` | | History mode was opened |
| `select` | kind: `city`, `state`, `district`, `wonder`, … | A panel was opened by clicking or searching |
| `search` | | A search result was picked (click, tap or Enter) |
| `3d` | | The 3D view was opened |
| `open` | `share`, `pedia`, `rankings`, `compare`, `almanac`, `gdp`, `chiphist`, `lenspicker`, `quiz` | A dialog was opened |
| `open` | `advisors` | The Advisors button was clicked or the A key pressed |
| `chip` | `gold`, `pop`, … | A top-bar chip was clicked, tapped or opened with Enter or Space (the GDP Start-here tile counts as `click` `start-gdp`, not as a chip) |
| `click` | the element's `data-track` value | Any element with a `data-track="name"` attribute was clicked: the Start-here tiles (`start-history`, `start-ls2024`, `start-taj3d`, `start-gdp`, `start-find`) and the "Where are you from?" prompt's results (`hometown-pick`, by click, tap or Enter; such a pick is not counted as `search`) and its ✕ button (`hometown-close`; Escape or moving on puts the prompt away without a count) |
| `time` | empty, or `loading` if the map had not finished loading | Seconds the page was visible, counted from opening it, before the visitor first left the tab (the value; capped at an hour) |

Each send also carries: the referring site's host name when the visitor came from another site (for example
`linkedin.com` or `com.linkedin.android`), or `site-pages` when they came from our own state and city pages (below), a `utm_source` (or `src`) tag from the address if there is one, `phone`,
`tablet` or `desktop`, the window size, the page path (no query string or hash), and the same random per-page-load
visit ID the failure reporter uses. The Worker keeps the path only as `/` or `other`, adds the country and tags the
traffic `visitor`, `bot` or `cloud` (worker/source.js).

**Not sent or stored by the site:** IP addresses, cookies, stored IDs, anything the visitor typed (search text,
names), the full referring address, or the hash. The Worker's code writes the counts only to Workers Analytics Engine
(dataset `indiaciv_events`, binding `EVENTS`), which keeps data for 3 months, and logs nothing for `/e`. The rate
limiter (below) uses the visitor's address as its key in memory only. Cloudflare's own invocation logs still record
each `/e` request like every other Worker request, which may include the IP address and request headers: see
[MONITORING.md](MONITORING.md#what-is-recorded).

The state and city pages (under `/india/`, #101) are plain HTML without the map's code and send nothing.
A visit that reaches the map from one of them shows the referring site `site-pages`, with detail `link` for a place
link (the "Open … on the map" button, districts, wonders, smaller cities, similar cities) or `home` for the links to
the map's home page (the header, the breadcrumb's first "indiaciv", the footer and "Open the map of India").

To add a count for a new button, give it `data-track="short-name"` (letters, digits, `-`); nothing else is needed.

## Reading the numbers

- **Every Monday morning (09:11 IST)** the **Visitor numbers** GitHub Action (`.github/workflows/visitor-summary.yml`,
  code in `scripts/analytics/`) posts the last 7 whole days (Monday to Sunday, UTC days, that is 05:30 to 05:30 IST)
  as a comment on the GitHub issue titled **Visitor numbers** (label `visitor-stats`; it opens that issue the first
  time). The Worker's cron trigger starts it, with GitHub's own schedule as the backup (see #79); each week is posted
  once (a hidden marker in the comment), whichever starts first.
- **Any time:** Actions → **Visitor numbers** → **Run workflow**, with the number of days (whole days up to yesterday).
  Tick "Only show the numbers" to see them on the run page without a comment, or "Post even if…" to post again.
- The summary shows page loads per day, how people arrived (home page or a shared link), referring sites, campaign
  tags, phone vs desktop, countries, the share who closed the intro card, the share who left within 10 seconds,
  stayed a minute or more, or left before the map finished loading, and every feature with how many page loads used
  it. Bots and cloud networks are left out.

It uses the failure monitor's read-only secrets `CLOUDFLARE_API_TOKEN` (Account Analytics: Read) and `CLOUDFLARE_ACCOUNT_ID`.

## Tagging links you post

The Share dialog's WhatsApp, X, LinkedIn and **Share…** buttons tag their links for you (`utm_source=whatsapp`, `x`,
`linkedin`, `share`), and the buttons themselves are counted (`click` `share-whatsapp` and so on). The copied link is not
tagged.

For your own posts, add a tag those buttons don't use, so your posts and visitors' shares stay apart under "Campaign
tags": for example `https://indiaciv.3yp.workers.dev/?utm_source=linkedin-post`. Apps often hide the referring site, so tags are the reliable way to tell posts apart.

## Not counting your own visits

Open the site once with `#count=off` at the end of the address (for example `https://indiaciv.3yp.workers.dev/#count=off`).
That browser then sends no counts (a flag in its local storage, not an ID). `#count=on` turns counting back on.
Failure reports are not affected.

## Limits

- Cloudflare's free plan allows 100,000 Worker requests a day; each visit makes about two (the page view and one send
  when the tab is hidden), and static files do not count.
- It also allows 100,000 Analytics Engine data points written a day, **shared by the counts (`EVENTS`) and the failure
  reports (`FAILURES`)**. A visit writes about 5 to 15. To stop a script using them up, the Worker writes at most 20
  points a request (one `view` and one `time` at most, repeats dropped) and each address may send 30 requests a minute
  (Workers Rate Limiting binding `EVENTS_LIMIT` in `wrangler.jsonc`); requests over that get 429.
- Each send also writes a Cloudflare invocation log and a trace, which count toward the shared Workers Logs cap of
  200,000 events a day (see [MONITORING.md](MONITORING.md)). Heavy traffic could crowd out failure logs; lowering
  `traces.head_sampling_rate` in `wrangler.jsonc` is the lever for that.
- A visitor whose browser blocks `sendBeacon` and `fetch` to the site, or who closes the page within a split second,
  is not counted. `time` is measured only until the first time the tab is hidden.
