"""Tests for refresh/base_year.py. Run: python3 -m unittest refresh/test_base_year.py  (standard library only, no network)"""
import io, os, sys, unittest
from contextlib import redirect_stdout
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base_year as B  # noqa: E402

REPO = "o/r"
TITLE = "MoSPI has GDP at a new base year: 2026-27"


def rows(*specs):
    return [{"base_year": b, "frequency": f, "series": s} for b, f, s in specs]


OURS = rows(("2022-23", "Annual", "Back"), ("2022-23", "Annual", "Current"), ("2022-23", "Quarterly", "Current"))
NEW = ["Annual Current", "Quarterly Current"]


class Find(unittest.TestCase):
    def test_our_base_and_older_ones_are_not_news(self):
        self.assertEqual(B.newer_bases(OURS + rows(("2011-12", "Annual", "Back"))), {})

    def test_newer_base_lists_each_series_once(self):
        r = OURS + rows(("2026-27", "Quarterly", "Current"), ("2026-27", "Annual", "Current"), ("2026-27", "Annual", "Current"))
        self.assertEqual(B.newer_bases(r), {"2026-27": NEW})

    def test_reads_every_page(self):
        pages = {1: OURS, 2: rows(("2026-27", "Annual", "Current"))}
        def get(url, timeout):
            n = int(url.split("page=")[1].split("&")[0])
            return {"statusCode": True, "data": pages[n], "meta_data": {"totalPages": 2}}
        with mock.patch.object(B, "get_json", get):
            self.assertEqual(B.newer_bases(B.fetch_rows()), {"2026-27": ["Annual Current"]})

    def test_empty_response_is_an_error_not_all_clear(self):
        with mock.patch.object(B, "get_json", lambda url, timeout: {"statusCode": True, "data": [], "msg": "No Data Found"}):
            with self.assertRaises(ValueError):
                B.fetch_rows()


class Sync(unittest.TestCase):
    def sync(self, found, issues=()):
        calls = []
        def gh(method, path, body=None):
            calls.append((method, path, body))
            return list(issues) if method == "GET" else {"number": 99}
        with mock.patch.object(B.schedule, "gh", gh), redirect_stdout(io.StringIO()):
            B.sync(REPO, found)
        return [c for c in calls if c[0] != "GET"]

    def issue(self, state="open", series=NEW):
        return {"number": 5, "title": TITLE, "state": state, "body": B.issue_body("2026-27", series)}

    def test_nothing_new_writes_nothing(self):
        self.assertEqual(self.sync({}), [])

    def test_opens_one_issue(self):
        writes = self.sync({"2026-27": NEW})
        issue = [b for m, p, b in writes if p.endswith("/issues")]
        self.assertEqual([(i["title"], i["labels"]) for i in issue], [(TITLE, [B.LABEL])])
        self.assertIn("back series is not out yet", issue[0]["body"])

    def test_does_not_repeat_itself(self):
        self.assertEqual(self.sync({"2026-27": NEW}, [self.issue()]), [])

    def test_leaves_an_issue_someone_closed(self):
        self.assertEqual(self.sync({"2026-27": ["Annual Back"] + NEW}, [self.issue("closed")]), [])

    def test_says_when_the_back_series_arrives(self):
        writes = self.sync({"2026-27": ["Annual Back"] + NEW}, [self.issue()])
        self.assertEqual([(m, p) for m, p, b in writes], [("POST", "/repos/o/r/issues/5/comments"), ("PATCH", "/repos/o/r/issues/5")])
        self.assertIn("Annual Back", writes[0][2]["body"])
        self.assertIn("The annual back series is out", writes[1][2]["body"])

    def test_closes_once_the_feed_has_switched(self):
        writes = self.sync({}, [self.issue()])
        self.assertEqual([(m, p, b["state"]) for m, p, b in writes], [("PATCH", "/repos/o/r/issues/5", "closed")])


if __name__ == "__main__":
    unittest.main()
