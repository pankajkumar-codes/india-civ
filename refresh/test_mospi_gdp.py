"""Tests for the MoSPI GDP fetcher's build and validate (refresh/fetchers/mospi_gdp.py, #80). No network."""
import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fetchers import mospi_gdp as M  # noqa: E402


def fy(start):
    end = start + 1
    return f"{start}-{end}" if end % 100 == 0 else f"{start}-{str(end)[2:]}"  # MoSPI writes 1999-2000, not 1999-00


def row(year, v, rev="Final Estimates", quarter=None):
    d = {"indicator": "Gross Domestic Product", "year": year, "constant_price": str(v), "revision": rev}
    if quarter:
        d["quarter"] = quarter
    return d


def resp(rows):
    return {"data": rows, "meta_data": {"page": 1, "totalRecords": len(rows), "totalPages": 1}, "msg": "Data fetched successfully", "statusCode": True}


def raw():
    """1950-51 to 2025-26, growing 5% a year, then a quarterly 2022-23 series growing 8% a year"""
    back = [row(fy(y), 100 * 1.05 ** (y - 1950)) for y in range(1950, 2012)]
    s11 = [row(fy(y), 100 * 1.05 ** (y - 1950), "First Revised Estimates") for y in range(2011, 2023)]
    s11.append(row(fy(2015), 999, "First Advance Estimates"))  # a less final revision listed after a more final one: ignored
    s11.append(row(fy(2016), 100 * 1.05 ** 66 * 1.02, "Third Revised Estimates"))  # a more final one listed after: wins
    s22 = [row(fy(y), 200 * 1.07 ** (y - 2022)) for y in range(2022, 2026)]
    q = [row(fy(y), 50 * 1.08 ** (y - 2022), quarter=qq) for y in range(2022, 2027) for qq in ("Q1", "Q2", "Q3", "Q4")
         if not (y == 2026 and qq in ("Q3", "Q4"))]
    return {"back_2011_12": resp(back), "a_2011_12": resp(s11), "a_2022_23": resp(s22), "q_2022_23": resp(q)}


class Build(unittest.TestCase):
    def test_every_year_has_growth_including_1999_2000(self):
        d = M.build(raw())
        a = {r["fy"]: r for r in d["annual"]}
        self.assertIsNone(d["annual"][0]["growth"])
        self.assertEqual(a["2000-01"]["growth"], 5.0)  # previous year is labelled 1999-2000
        self.assertEqual(a["1999-2000"]["growth"], 5.0)
        self.assertEqual(M.validate(d, None), [])

    def test_bases_and_latest(self):
        d = M.build(raw())
        a = {r["fy"]: r for r in d["annual"]}
        self.assertEqual(a["2022-23"]["base"], "2011-12")
        self.assertEqual((a["2023-24"]["base"], a["2023-24"]["growth"]), ("2022-23", 7.0))
        self.assertEqual(a["2015-16"]["growth"], 5.0)  # the most final revision wins, wherever it is listed
        self.assertEqual((a["2016-17"]["growth"], a["2016-17"]["est"]), (7.1, "third revised estimate"))
        self.assertEqual(d["bases"]["2022-23"][:16], "2023-24 onwards:")
        self.assertIn("2011-12 prices before 2023-24", M.vintage(d))
        self.assertEqual(M.summary(d), "76 years, 18 quarters; latest Q2 2026-27 8.0%")
        self.assertIn(M.vintage(d), M.source_entry(d)["vintage"])
        self.assertEqual(d["latestYear"], {"fy": "2025-26", "growth": 7.0, "est": "final estimate"})
        self.assertEqual(d["latestQuarter"], {"fy": "2026-27", "q": "Q2", "months": "Jul–Sep", "growth": 8.0})

    def test_switch_year_captions_use_mospi_labels(self):
        r = raw()  # a 2022-23-price series from 1999-2000, so growth at 2022-23 prices starts in 2000-01
        r["a_2022_23"] = resp([row(fy(y), 200 * 1.07 ** (y - 2022)) for y in range(1999, 2026)])
        d = M.build(r)
        self.assertTrue(d["bases"]["2011-12"].endswith("to 1999-2000: 2011-12 prices (MoSPI back series)"))
        self.assertTrue(d["bases"]["2022-23"].startswith("2000-01 onwards"))
        r = raw()  # from 2011-12: the year before the switch is 2011-12, which comes from the 2011-12 series
        r["a_2022_23"] = resp([row(fy(y), 200 * 1.07 ** (y - 2022)) for y in range(2011, 2026)])
        d = M.build(r)
        self.assertTrue(d["bases"]["2011-12"].endswith("to 2011-12: 2011-12 prices (MoSPI back series to 2010-11, then the 2011-12 series)"))
        self.assertTrue(d["bases"]["2022-23"].startswith("2012-13 onwards"))

    def test_more_than_one_page_is_refused(self):
        r = raw()
        r["q_2022_23"]["meta_data"]["totalRecords"] = 500
        with self.assertRaises(ValueError):
            M.build(r)
        r = raw()
        r["q_2022_23"]["meta_data"]["totalPages"] = 2
        with self.assertRaises(ValueError):
            M.build(r)
        r = raw()
        del r["a_2011_12"]["meta_data"]
        with self.assertRaises(ValueError):
            M.build(r)

    def test_error_or_empty_responses_are_refused(self):
        for key in M.QUERIES:
            r = raw()
            r[key] = {"data": [], "meta_data": {"totalRecords": 0}, "msg": "No data", "statusCode": True}
            with self.assertRaises(ValueError, msg=key):
                M.build(r)
            r = raw()
            r[key]["statusCode"] = False
            with self.assertRaises(ValueError, msg=key):
                M.build(r)

    def test_unknown_revision_is_refused(self):
        r = raw()
        r["a_2011_12"]["data"].append(row(fy(2017), 1, "First Revised Estimate"))  # singular: a new spelling
        with self.assertRaisesRegex(ValueError, "unknown revision"):
            M.build(r)


class Validate(unittest.TestCase):
    def test_missing_growth_is_an_error(self):
        d = M.build(raw())
        d["annual"][50]["growth"] = None
        self.assertTrue(any("no growth rate" in e for e in M.validate(d, None)))

    def test_missing_quarter_is_an_error(self):
        r = raw()
        r["q_2022_23"]["data"] = [d for d in r["q_2022_23"]["data"] if not (d["year"] == "2025-26" and d["quarter"] == "Q2")]
        r["q_2022_23"]["meta_data"]["totalRecords"] -= 1
        self.assertIn("quarterly series has gaps", M.validate(M.build(r), None))

    def test_2022_23_series_cannot_drop_out(self):
        d = M.build(raw())
        for row_ in d["annual"]:
            if row_["base"] == "2022-23":
                row_["base"] = "2011-12"
        errs = M.validate(d, M.build(raw()))
        self.assertTrue(any("not at 2022-23 prices" in e for e in errs))
        self.assertTrue(any("went back to 2011-12 prices" in e for e in errs))

    def test_latest_quarter_cannot_go_back(self):
        d = M.build(raw())
        old = {"quarterly": d["quarterly"] + [{"fy": "2026-27", "q": "Q3"}], "annual": d["annual"]}
        self.assertTrue(any("went backwards" in e for e in M.validate(d, old)))


if __name__ == "__main__":
    unittest.main()
