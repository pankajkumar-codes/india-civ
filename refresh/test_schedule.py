"""Tests for refresh/schedule.py (#79). Run: python3 -m unittest refresh/test_schedule.py  (standard library only)"""
import datetime, io, os, sys, unittest
from contextlib import redirect_stdout
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import schedule  # noqa: E402

UTC = datetime.timezone.utc
REPO = "o/r"


class FakeGitHub:
    """Answers the few API paths schedule.py uses."""
    def __init__(self, runs=(), jobs=None, issues=()):
        self.runs, self.jobs, self.issues, self.calls = list(runs), jobs or {}, list(issues), []

    def __call__(self, method, path, body=None):
        self.calls.append((method, path, body))
        if method == "GET" and "/actions/workflows/refresh-data.yml/runs?" in path:
            assert "status=success" in path and "created=%3E%3D" in path
            return {"workflow_runs": self.runs}
        if method == "GET" and path.endswith("/jobs?per_page=100"):
            rid = path.split("/runs/")[1].split("/")[0]
            return {"jobs": self.jobs.get(rid, [])}
        if method == "GET" and "/issues?" in path:
            return self.issues
        if method == "POST" and path.endswith("/issues"):
            return {"number": 99}
        return {}


def run(i, created, job_conclusion, title="Refresh data"):
    return ({"id": i, "created_at": created, "html_url": f"https://x/{i}", "display_title": title},
            {str(i): [{"name": "refresh", "conclusion": job_conclusion}]})


class Due(unittest.TestCase):
    def due(self, fake, env=None):
        out = io.StringIO()
        with mock.patch.object(schedule, "gh", fake), mock.patch.dict(os.environ, env or {}, clear=False), redirect_stdout(out):
            os.environ.pop("GITHUB_OUTPUT", None)
            schedule.cmd_due(REPO, datetime.datetime(2026, 12, 2, 3, 17, tzinfo=UTC))
        return out.getvalue()

    def test_no_runs_this_month_is_due(self):
        self.assertIn("due=true", self.due(FakeGitHub()))

    def test_successful_refresh_job_makes_it_not_due(self):
        r, j = run(1, "2026-12-02T03:20:00Z", "success")
        self.assertIn("due=false", self.due(FakeGitHub([r], j)))

    def test_skipped_refresh_job_does_not_count(self):
        r, j = run(1, "2026-12-01T03:20:00Z", "skipped")
        self.assertIn("due=true", self.due(FakeGitHub([r], j)))

    def test_run_limited_to_some_feeds_does_not_count(self):
        r, j = run(1, "2026-12-01T05:00:00Z", "success", "Refresh data (worldbank-national)")
        self.assertIn("due=true", self.due(FakeGitHub([r], j)))

    def test_current_run_is_ignored(self):
        r, j = run(7, "2026-12-02T03:20:00Z", "success")
        self.assertIn("due=true", self.due(FakeGitHub([r], j), {"GITHUB_RUN_ID": "7"}))

    def test_force_runs_without_asking_github(self):
        fake = FakeGitHub()
        self.assertIn("due=true", self.due(fake, {"FORCE": "true"}))
        self.assertEqual(fake.calls, [])

    def test_query_starts_at_first_of_month_utc(self):
        fake = FakeGitHub()
        self.due(fake, {"FORCE": "false"})
        self.assertIn("created=%3E%3D2026-12-01T00%3A00%3A00Z", fake.calls[0][1])


class Overdue(unittest.TestCase):
    def overdue(self, fake, day):
        with mock.patch.object(schedule, "gh", fake), redirect_stdout(io.StringIO()):
            schedule.cmd_overdue(REPO, datetime.datetime(2026, 12, day, 5, 23, tzinfo=UTC))
        return [(m, p, b) for m, p, b in fake.calls if m != "GET"]

    def test_quiet_before_the_third(self):
        self.assertEqual(self.overdue(FakeGitHub(), 2), [])

    def test_opens_one_issue_from_the_third(self):
        writes = self.overdue(FakeGitHub(), 3)
        issue = [b for m, p, b in writes if p.endswith("/issues")]
        self.assertEqual(len(issue), 1)
        self.assertEqual(issue[0]["title"], "Monthly data refresh overdue: 2026-12")
        self.assertEqual(issue[0]["labels"], ["data-refresh-overdue"])

    def test_does_not_duplicate(self):
        fake = FakeGitHub(issues=[{"number": 5, "title": "Monthly data refresh overdue: 2026-12"}])
        self.assertEqual(self.overdue(fake, 4), [])

    def test_closes_when_done_and_closes_last_months(self):
        r, j = run(1, "2026-12-03T03:20:00Z", "success")
        fake = FakeGitHub([r], j, issues=[{"number": 5, "title": "Monthly data refresh overdue: 2026-12"},
                                          {"number": 4, "title": "Monthly data refresh overdue: 2026-11"}])
        writes = self.overdue(fake, 4)
        self.assertEqual(sorted(p for m, p, b in writes), ["/repos/o/r/issues/4", "/repos/o/r/issues/5"])
        self.assertTrue(all(b["state"] == "closed" for m, p, b in writes))


if __name__ == "__main__":
    unittest.main()
