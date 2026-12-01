"""Tests for the top bar history feeds (refresh/fetchers/worldbank_history.py, unesco_whs.py; #87). No network."""
import datetime, os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fetchers import worldbank_history as WB, unesco_whs as WH  # noqa: E402

LAST = datetime.date.today().year - 1


def wb(code, start=1960, end=LAST, base=4.4e8, step=1.02, drop=()):
    rows = [{"indicator": {"id": code}, "country": {"id": "IN"}, "date": str(y), "value": None if y in drop else base * step ** (y - start)}
            for y in range(end, start - 1, -1)]
    return [{"page": 1, "pages": 1, "per_page": 100, "total": len(rows), "lastupdated": "2026-11-11"}, rows]


def wb_raw(**kw):
    return {k: wb(c, **kw) for k, (c, _, _) in WB.SERIES.items()}


def whs(n=45, total=None, **over):
    res = [{"id_no": str(200 + i), "name_en": f"Site {i}", "date_inscribed": str(1983 + i % 40), "secondary_dates": str(1983 + i % 40),
            "category": "Cultural", "transboundary": "false", "danger": "false", "states_names": ["India"]} for i in range(n)]
    res[0].update(over)
    return {"total_count": len(res) if total is None else total, "results": res}


class WorldBankHistory(unittest.TestCase):
    def test_builds_ascending_and_validates(self):
        d = WB.build(wb_raw())
        p = d["series"]["population"]["points"]
        self.assertEqual(p[0][0], 1960); self.assertEqual(p[-1][0], LAST)
        self.assertEqual(WB.validate(d, None), [])
        self.assertIn("1960 to", WB.summary(d)); self.assertIn("refreshed monthly", WB.vintage(d))

    def test_more_than_one_page_fails(self):
        r = wb_raw(); r["agri"][0]["pages"] = 2
        with self.assertRaises(ValueError): WB.build(r)

    def test_error_message_response_fails(self):
        r = wb_raw(); r["ind"] = [{"message": [{"id": "120", "value": "Invalid value"}]}]
        with self.assertRaises(ValueError): WB.build(r)

    def test_row_for_another_country_fails(self):
        r = wb_raw(); r["population"][1][0]["country"]["id"] = "PK"
        with self.assertRaises(ValueError): WB.build(r)

    def test_gap_and_late_start_and_old_data_are_caught(self):
        self.assertTrue(any("gaps" in e for e in WB.validate(WB.build(wb_raw(drop=(1990,))), None)))
        self.assertTrue(any("starts in 1961" in e for e in WB.validate(WB.build(wb_raw(start=1961)), None)))
        self.assertTrue(any("too old" in e for e in WB.validate(WB.build(wb_raw(end=LAST - 4)), None)))

    def test_latest_year_going_backwards_is_caught(self):
        old = WB.build(wb_raw()); new = WB.build(wb_raw(end=LAST - 1))
        self.assertTrue(any("backwards" in e for e in WB.validate(new, old)))

    def test_population_must_rise_and_be_plausible(self):
        r = wb_raw(); r["population"] = wb("SP.POP.TOTL", base=4.4e8, step=0.99)
        errs = WB.validate(WB.build(r), None)
        self.assertTrue(any("plausible" in e for e in errs)); self.assertTrue(any("fell" in e for e in errs))


class UnescoWhs(unittest.TestCase):
    def test_builds_sorted_and_validates(self):
        d = WH.build(whs())
        self.assertEqual(d["total"], 45); self.assertEqual(d["sites"][0]["year"], 1983)
        self.assertEqual([s["year"] for s in d["sites"]], sorted(s["year"] for s in d["sites"]))
        self.assertEqual(WH.validate(d, None), [])
        self.assertIn("45 properties", WH.summary(d))

    def test_short_list_fails(self):
        with self.assertRaises(ValueError): WH.build(whs(total=46))

    def test_incomplete_record_and_foreign_property_fail(self):
        with self.assertRaises(ValueError): WH.build(whs(date_inscribed=None))
        with self.assertRaises(ValueError): WH.build(whs(category="Other"))
        with self.assertRaises(ValueError): WH.build(whs(states_names=["Nepal"]))

    def test_extension_years_and_flags_kept(self):
        d = WH.build(whs(secondary_dates="1983, 2005", transboundary="true"))
        s = next(x for x in d["sites"] if x["id"] == 200)
        self.assertEqual(s["extended"], [2005]); self.assertTrue(s["transboundary"])

    def test_too_few_duplicates_and_drops_are_caught(self):
        self.assertTrue(any("only" in e for e in WH.validate(WH.build(whs(n=30)), None)))
        d = WH.build(whs()); d["sites"][1]["id"] = d["sites"][0]["id"]
        self.assertTrue(any("duplicate" in e for e in WH.validate(d, None)))
        self.assertTrue(any("dropped" in e for e in WH.validate(WH.build(whs(n=42)), WH.build(whs()))))

    def test_states_behind_flags_a_site_newer_than_the_state_values(self):
        d = WH.build(whs())  # latest inscription 2022 (1983 + 39)
        self.assertFalse(WH.states_behind(d, {"latestRelease": {"released": "2026-07-25"}}))
        self.assertTrue(WH.states_behind(d, {"latestRelease": {"released": "2021-07-25"}}))
        self.assertFalse(WH.states_behind(d, {}))


if __name__ == "__main__":
    unittest.main()
