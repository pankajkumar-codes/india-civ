"""Tests for the MoSPI GDP fetcher's build and validate (refresh/fetchers/mospi_gdp.py, #80). No network."""
import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fetchers import mospi_gdp as M  # noqa: E402


def fy(start):
    end = start + 1
    return f"{start}-{end}" if end % 100 == 0 else f"{start}-{str(end)[2:]}"  # MoSPI writes 1999-2000, not 1999-00


def row(year, v, rev="Final Estimates", quarter=None):
    d = {"base_year": "2022-23", "indicator": "Gross Domestic Product", "year": year, "constant_price": str(v), "revision": rev}
    if quarter:
        d["quarter"] = quarter
    return d


def resp(rows):
    return {"data": rows, "meta_data": {"page": 1, "totalRecords": len(rows), "totalPages": 1}, "msg": "Data fetched successfully", "statusCode": True}


def raw():
    """1950-51 to 2022-23 growing 5% a year, then 7% a year to 2025-26, and a quarterly series growing 8% a year"""
    top = 100 * 1.05 ** 72
    back = [row(fy(y), 100 * 1.05 ** (y - 1950), None) for y in range(1950, 2023)]
    s22 = [row(fy(y), top * 1.07 ** (y - 2022)) for y in range(2022, 2026)]
    s22.append(row(fy(2024), 999, "First Advance Estimates"))  # a less final revision listed after a more final one: ignored
    s22[3]["revision"] = "First Advance Estimates"
    s22.append(row(fy(2025), top * 1.07 ** 3 * 1.02, "Provisional Estimates"))  # a more final one listed after: wins
    q = [row(fy(y), 50 * 1.08 ** (y - 2022), quarter=qq) for y in range(2022, 2027) for qq in ("Q1", "Q2", "Q3", "Q4")
         if not (y == 2026 and qq in ("Q3", "Q4"))]
    return {"back_2022_23": resp(back), "a_2022_23": resp(s22), "q_2022_23": resp(q)}


class Build(unittest.TestCase):
    def test_every_year_has_growth_including_1999_2000(self):
        d = M.build(raw())
        a = {r["fy"]: r for r in d["annual"]}
        self.assertIsNone(d["annual"][0]["growth"])
        self.assertEqual(a["2000-01"]["growth"], 5.0)  # previous year is labelled 1999-2000
        self.assertEqual(a["1999-2000"]["growth"], 5.0)
        self.assertEqual(M.validate(d, None), [])

    def test_one_base_and_latest(self):
        d = M.build(raw())
        a = {r["fy"]: r for r in d["annual"]}
        self.assertEqual({r["base"] for r in d["annual"]}, {"2022-23"})
        self.assertEqual(list(d["bases"]), ["2022-23"])
        self.assertEqual((a["2022-23"]["growth"], a["2023-24"]["growth"]), (5.0, 7.0))  # no break where the series meet
        self.assertEqual(a["2024-25"]["growth"], 7.0)  # the most final revision wins, wherever it is listed
        self.assertEqual(M.summary(d), "76 years, 18 quarters; latest Q2 2026-27 8.0%")
        self.assertIn("2022-23 prices", M.vintage(d))
        self.assertEqual(M.source_entry(d)["vintage"], M.vintage(d))
        self.assertEqual(d["latestYear"], {"fy": "2025-26", "growth": 9.1, "est": "provisional estimate"})
        self.assertEqual(d["latestQuarter"], {"fy": "2026-27", "q": "Q2", "months": "Jul–Sep", "growth": 8.0})

    def test_current_series_wins_over_the_back_series(self):
        r = raw()
        r["back_2022_23"]["data"][-1]["constant_price"] = "1"  # 2022-23 is in both
        row_ = next(x for x in M.build(r)["annual"] if x["fy"] == "2022-23")
        self.assertEqual((row_["growth"], row_["est"]), (5.0, "final estimate"))

    def test_missing_year_gives_no_growth_rate(self):
        r = raw()
        r["back_2022_23"]["data"] = [x for x in r["back_2022_23"]["data"] if x["year"] != "1999-2000"]
        r["back_2022_23"]["meta_data"]["totalRecords"] -= 1
        d = M.build(r)
        self.assertIsNone(next(x for x in d["annual"] if x["fy"] == "2000-01")["growth"])
        self.assertIn("annual series has gaps", M.validate(d, None))

    def test_withdrawn_series_is_refused(self):
        r = raw()  # what the API returns for a series it no longer has (#121)
        r["back_2022_23"] = {"data": [], "msg": "No Data Found", "statusCode": True}
        with self.assertRaisesRegex(ValueError, r"back_2022_23: no data in the response \(No Data Found\); .*base year"):
            M.build(r)

    def test_another_base_year_in_a_response_is_refused(self):
        for key in M.QUERIES:
            for base in ("2011-12", "2026-27", None):
                r = raw()
                r[key]["data"][0]["base_year"] = base
                with self.assertRaisesRegex(ValueError, f"{key}: rows with base year {base}, expected 2022-23"):
                    M.build(r)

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
        del r["a_2022_23"]["meta_data"]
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
        r["a_2022_23"]["data"].append(row(fy(2023), 1, "First Revised Estimate"))  # singular: a new spelling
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

    def test_another_price_base_in_the_file_is_an_error(self):
        d = M.build(raw())
        d["annual"][10]["base"] = "2011-12"
        self.assertIn("1960-61: not at 2022-23 prices", M.validate(d, None))

    def test_latest_quarter_cannot_go_back(self):
        d = M.build(raw())
        old = {"quarterly": d["quarterly"] + [{"fy": "2026-27", "q": "Q3"}], "annual": d["annual"]}
        self.assertTrue(any("went backwards" in e for e in M.validate(d, old)))


if __name__ == "__main__":
    unittest.main()
