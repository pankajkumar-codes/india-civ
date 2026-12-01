#!/usr/bin/env python3
"""Decide whether the monthly data refresh is due, and raise an issue when it is overdue (#79).

GitHub creates scheduled runs on a best-effort basis and can drop them under load; on 1 Dec 2026 it dropped
the refresh's only scheduled run of the month. So the refresh is started every day (by the Worker's cron
trigger in worker/index.js and, as a backup, by the workflow's own schedule), and this script makes every
start after the month's first successful refresh a no-op:

  python3 refresh/schedule.py due       prints due=true|false to $GITHUB_OUTPUT (and stdout)
  python3 refresh/schedule.py overdue   from the 3rd of a month with no successful refresh, opens (or keeps
                                        open) one issue for that month; once the month has one, closes it

"Successful refresh" = a run of refresh-data.yml created this month (UTC), titled exactly "Refresh data" (a run
limited to some feeds is titled "Refresh data (<feeds>)" and does not count), whose `refresh` job ran and
succeeded. A skipped run (refresh job skipped) and a run where any enabled feed failed (the job fails on
purpose, see the workflow) do not count, so the next day's start tries again.

Needs GITHUB_TOKEN (actions: read; issues: write for `overdue`) and GITHUB_REPOSITORY. Standard library only.
"""
import datetime, json, os, sys, urllib.error, urllib.parse, urllib.request

API = "https://api.github.com"
WORKFLOW = "refresh-data.yml"
JOB = "refresh"
FULL_RUN_TITLE = "Refresh data"  # run-name in refresh-data.yml when no feeds are picked
LABEL = "data-refresh-overdue"
OVERDUE_FROM_DAY = 3


def gh(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header("Authorization", "Bearer " + os.environ["GITHUB_TOKEN"])
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    if body is not None:
        req.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"null")


def month_start(now):
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def succeeded_this_month(repo, now, exclude_run=None):
    """URL of this month's first successful refresh, or None."""
    since = month_start(now).strftime("%Y-%m-%dT%H:%M:%SZ")
    q = urllib.parse.urlencode({"status": "success", "created": ">=" + since, "per_page": 100})
    runs = gh("GET", f"/repos/{repo}/actions/workflows/{WORKFLOW}/runs?{q}").get("workflow_runs", [])
    for run in sorted(runs, key=lambda r: r["created_at"]):
        if exclude_run and str(run["id"]) == str(exclude_run):
            continue
        if run.get("display_title") != FULL_RUN_TITLE:  # partial run (some feeds only)
            continue
        jobs = gh("GET", f"/repos/{repo}/actions/runs/{run['id']}/jobs?per_page=100").get("jobs", [])
        if any(j["name"] == JOB and j.get("conclusion") == "success" for j in jobs):
            return run["html_url"]
    return None


def output(key, value):
    print(f"{key}={value}")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write(f"{key}={value}\n")


def cmd_due(repo, now):
    if os.environ.get("FORCE") == "true":
        print("Started by hand with force: running.")
        return output("due", "true")
    done = succeeded_this_month(repo, now, os.environ.get("GITHUB_RUN_ID"))
    if done:
        print(f"This month already has a successful refresh: {done}. Nothing to do until next month.")
        return output("due", "false")
    print(f"No successful refresh yet in {now:%B %Y}: running.")
    output("due", "true")


def cmd_overdue(repo, now):
    month = f"{now:%Y-%m}"
    title = f"Monthly data refresh overdue: {month}"
    q = urllib.parse.urlencode({"state": "open", "labels": LABEL, "per_page": 100})
    open_issues = [i for i in gh("GET", f"/repos/{repo}/issues?{q}") if "pull_request" not in i]
    done = succeeded_this_month(repo, now)
    for issue in open_issues:  # close last month's alert, and this month's once the refresh succeeded
        if done or issue["title"] != title:
            gh("PATCH", f"/repos/{repo}/issues/{issue['number']}", {"state": "closed", "state_reason": "completed"})
            print(f"Closed #{issue['number']} ({issue['title']})")
    if done or now.day < OVERDUE_FROM_DAY:
        print("Refresh not overdue." if not done else f"Refresh done this month: {done}")
        return
    if any(i["title"] == title for i in open_issues):
        print(f"Already raised: {title}")
        return
    body = (f"No successful run of the **Refresh data** workflow yet in {now:%B %Y} (checked {now:%d %b %H:%M} UTC).\n\n"
            "The refresh is started every morning (Cloudflare Worker cron trigger, with GitHub's own schedule as a "
            "backup) until it succeeds, so this means either every start was lost or every run failed.\n\n"
            f"- Runs: https://github.com/{repo}/actions/workflows/{WORKFLOW}\n"
            "- A failed run names the failing feed in its log and in `data/refresh-status.json` on the `data-refresh` branch.\n"
            "- If there are no runs at all, check the Worker's `GH_DISPATCH_TOKEN` secret (Cloudflare → Workers → indiaciv → "
            "Settings → Variables and Secrets) and the Worker logs for `refresh_dispatch`.\n\n"
            "This issue closes itself once the month has a successful refresh. See refresh/README.md.")
    try:  # make sure the label exists, so the next run finds this issue by it
        gh("POST", f"/repos/{repo}/labels", {"name": LABEL, "color": "d93f0b", "description": "The monthly data refresh has not succeeded yet this month"})
    except urllib.error.HTTPError as e:
        if e.code != 422:  # 422 = already exists
            raise
    new = gh("POST", f"/repos/{repo}/issues", {"title": title, "body": body, "labels": [LABEL]})
    print(f"Opened #{new['number']}: {title}")


def main(argv):
    if len(argv) != 1 or argv[0] not in ("due", "overdue"):
        sys.exit(__doc__)
    repo = os.environ["GITHUB_REPOSITORY"]
    now = datetime.datetime.now(datetime.timezone.utc)
    (cmd_due if argv[0] == "due" else cmd_overdue)(repo, now)


if __name__ == "__main__":
    main(sys.argv[1:])
