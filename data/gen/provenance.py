"""Per-indicator provenance for data/indicators.json (Nov 2026 audit, item 15).

Each indicator / breakdown gets:
  sourceUrl      landing page or file of the publication the values are said to come from
  tableRef       table or section, where known
  provenance     "memory"  = typed into adv_indicators.py from recall of the published table; no file was retrieved
                 "derived" = computed from other repo data (Census-based states.json, wonders.json, ...)
                 "fetched" = read from a retrieved file (see data/provenance/audit.json)
  retrieved      ISO date of retrieval, only when provenance is "fetched" or a national check figure was read
  latestRelease  newer edition named in the Nov 2026 audit table: {name, released, url, note, adopted}
                 adopted=False means the state values still come from the older vintage; validate_advisors.py
                 warns about every such indicator.

Every URL below is from the audit (docs) or from data/gen/adv_sources.py. Nothing here changes a value.
"""

# newer releases named in the audit table ("Newer official releases exist for most indicators")
CEA_AUG26 = {"name": "CEA installed capacity report, 31 Aug 2026", "released": "2026-09",
             "url": "https://cea.nic.in/wp-content/uploads/installed/2026/08/IC_Aug_2026.pdf"}
NFHS6 = {"name": "NFHS-6 (2023-24): national May 2026, districts Aug 2026", "released": "2026-05",
         "url": "https://newsonair.gov.in/nfhs-6-records-gains-in-maternal-and-child-health-institutional-deliveries-reach-90-6/"}
PLFS25 = {"name": "PLFS calendar year 2025 (new design)", "released": "2026-03-27",
          "url": "https://www.mospi.gov.in/uploads/latestReleases/latest_release_1774607827733_3e8964a9-268b-4cc9-ad65-cfc8a9e32f08_Press_note_AR_PLFS_2025_23032025_V2.1_26032026_final.pdf"}
HCES24 = {"name": "HCES 2023-24", "released": "2025-01",
          "url": "https://mospi.gov.in/sites/default/files/press_release/HCES_Report202324_Press_Note_30012025.pdf"}
AISHE24 = {"name": "AISHE 2022-23 and 2023-24", "released": "2026-07-08",
           "url": "https://news.careers360.com/union-ministry-of-education-aishe-2022-23-24-report-higher-education-ger-heis-enrolment-female-ger-stem-students-enrolments"}
GSDP25 = {"name": "State GSDP 2024-25 / 2025-26 (MoSPI eSankhyiki)", "released": "2026",
          "url": "https://www.statisticstimes.com/economy/india/indian-states-gdp.php"}

# newer tables fetched by fetch_official.py (data/provenance/official_2026.json)
PLFS25_REPORT = ("https://www.mospi.gov.in/uploads/publications_reports/publications_reports1780040415321_"
                 "0624fb13-fb47-40bc-b470-7c7e9635c3ef_PLFS_2025_F_REV_29052026.pdf")
OFFICIAL_READ = "2026-11-30"
NFHS6_SHEETS = ("https://www.nfhsiips.in/nfhsuser/assets/National%20Family%20Health%20Survey%20(NFHS-6)%202023-2024"
                "%20Fact%20Sheets.pdf")

PROV = {
    "gsdp_lakh_cr": dict(sourceUrl="https://www.rbi.org.in/Scripts/AnnualPublications.aspx?head=Handbook+of+Statistics+on+Indian+States",
                         provenance="memory", latestRelease=dict(GSDP25, note="Maharashtra ₹46.2 lakh cr (2024-25)")),
    "gsdp_usd_bn": dict(provenance="derived", latestRelease=dict(GSDP25, note="derived from gsdp_lakh_cr")),
    "gdp_share_pct": dict(provenance="derived", latestRelease={
        "name": "National accounts, new 2022-23 base (MoSPI, 27 Feb 2026)", "released": "2026-02-27",
        "url": "https://www.mospi.gov.in/uploads/latestReleases/latest_release_1771417519136_01d6abd4-a637-4b49-ae43-17169460d952_press_note_final_18.2.2026.pdf",
        "note": "2024-25 nominal GDP ₹318.07 lakh cr on the new base (Business Today); not comparable with the 2011-12-base state series used here"}),
    "nsdp_per_capita": dict(provenance="memory", latestRelease=dict(GSDP25, note="")),
    "merch_exports_usd_bn": dict(sourceUrl="https://niryat.gov.in/", provenance="memory", latestRelease={
        "name": "DGCI&S state exports FY2025-26", "released": "2026-06",
        "url": "https://dgciskol.gov.in/writereaddata/Downloads/20260608125806Report%20Q4%20FY25-26.pdf",
        "note": "Gujarat updated to FY2024-25 (₹9.83 trn ≈ USD 116 bn, https://www.business-standard.com/economy/news/gujarat-remains-top-exporting-state-in-fy25-with-9-83-trn-exports-fieo-125080501577_1.html); FY26 ≈ USD 110 bn (IANS)"}),
    "fdi_equity_usd_bn": dict(sourceUrl="https://dpiit.gov.in/publications/fdi-factsheet", provenance="memory", latestRelease={
        "name": "DPIIT FDI factsheet FY2025-26", "released": "2026",
        "url": "https://www.outlookmoney.com/invest/fdi-equity-inflows-jump-18-to-5884-billion-in-fy26",
        "note": "Karnataka USD 12.93 bn (adopted for Karnataka only)"}),
    "gst_collection_k_cr": dict(sourceUrl="https://gstcouncil.gov.in/gst-revenue-collection", provenance="memory"),
    "startups_dpiit": dict(sourceUrl="https://www.startupindia.gov.in/", provenance="memory"),
    "mpi_headcount_pct": dict(sourceUrl="https://www.niti.gov.in/whats-new/national-multidimentional-poverty-index-2023", provenance="memory"),
    "unemployment_rate": dict(sourceUrl=PLFS25_REPORT, tableRef="Appendix A, Table 18.0 (15+, ps+ss, rural+urban persons)",
                              provenance="fetched", retrieved=OFFICIAL_READ, latestRelease=dict(PLFS25, note="", adopted=True)),
    "female_lfpr": dict(sourceUrl=PLFS25_REPORT, tableRef="Appendix A, Table 16.0 (15+, ps+ss, rural+urban females)",
                        provenance="fetched", retrieved=OFFICIAL_READ, latestRelease=dict(PLFS25, note="", adopted=True)),
    "mpce_rural": dict(sourceUrl="https://mospi.gov.in/", provenance="memory", latestRelease=dict(HCES24, note="India rural MPCE ₹3,773 → ₹4,122")),
    "mpce_urban": dict(sourceUrl="https://mospi.gov.in/", provenance="memory", latestRelease=dict(HCES24, note="")),
    "women_bank_account_pct": dict(sourceUrl=NFHS6_SHEETS, tableRef="State/UT key indicators, NFHS-6 total column",
               provenance="fetched", retrieved=OFFICIAL_READ, latestRelease=dict(NFHS6, note="", adopted=True)),
    "clean_cooking_fuel_pct": dict(sourceUrl="https://rchiips.org/nfhs/", provenance="memory", latestRelease=dict(NFHS6, note="")),
    "rural_tap_water_pct": dict(sourceUrl="https://ejalshakti.gov.in/jjmreport/JJMIndia.aspx", provenance="memory"),
    "national_highway_km": dict(sourceUrl="https://morth.nic.in/", provenance="memory"),
    "rail_route_km": dict(sourceUrl="https://indianrailways.gov.in/", provenance="memory", latestRelease={
        "name": "PIB, April 2026", "released": "2026-04",
        "url": "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/apr/doc2026415847301.pdf",
        "note": "70,142 broad-gauge route-km nationally (used in the description); no state table"}),
    "installed_capacity_mw": dict(sourceUrl="https://npp.gov.in/public-reports/cea/monthly/installcap/2026/AUG/",
                                  tableRef="capacity2-<region>-2026-08.pdf, 'Total of <state>' row, Grand Total (MW)",
                                  provenance="fetched", retrieved=OFFICIAL_READ, latestRelease=dict(CEA_AUG26, note="", adopted=True)),
    "solar_capacity_mw": dict(sourceUrl="https://cea.nic.in/installed-capacity-report/", provenance="memory",
                              latestRelease=dict(CEA_AUG26, note="India solar 168,040 MW (read 2026-11-29)")),
    "wind_capacity_mw": dict(sourceUrl="https://cea.nic.in/installed-capacity-report/", provenance="memory",
                             latestRelease=dict(CEA_AUG26, note="India wind 58,520 MW (read 2026-11-29)")),
    "installed_capacity_by_source": dict(sourceUrl="https://cea.nic.in/installed-capacity-report/", provenance="memory",
                                         latestRelease=dict(CEA_AUG26, note="India: coal 224,408, lignite 6,370, gas 19,144, diesel 288, nuclear 8,780, hydro incl. PSP 52,065, small hydro 5,182, wind 58,520, solar 168,040, biomass 10,869, waste-to-energy 878 MW (read 2026-11-29)")),
    "per_capita_electricity_kwh": dict(sourceUrl="https://cea.nic.in/", provenance="memory"),
    "coal_production_mt": dict(sourceUrl="https://coal.gov.in/", provenance="memory"),
    "population_2011": dict(sourceUrl="https://censusindia.gov.in/", tableRef="Primary Census Abstract", provenance="memory"),
    "population_2025_proj": dict(sourceUrl="https://files.givewell.org//files/DWDA%202009/Interventions/KMC/India-gov_MoH-Population-Projections_2011-2036.pdf",
                                 tableRef="Table 8 (state projections; not re-transcribed, the mirror stopped before it)", provenance="memory"),
    "density_2011": dict(provenance="derived"), "decadal_growth_2001_11": dict(sourceUrl="https://censusindia.gov.in/", provenance="memory"),
    "urban_pct_2011": dict(provenance="derived"), "elderly_pct_2021": dict(sourceUrl="https://mospi.gov.in/", provenance="memory"),
    "tfr": dict(sourceUrl=NFHS6_SHEETS, tableRef="State/UT key indicators, NFHS-6 total column",
               provenance="fetched", retrieved=OFFICIAL_READ, latestRelease=dict(NFHS6, note="", adopted=True)),
    "sex_ratio_2011": dict(provenance="derived"),
    "child_sex_ratio_2011": dict(sourceUrl="https://censusindia.gov.in/", provenance="memory"),
    "sex_ratio_at_birth": dict(sourceUrl="https://rchiips.org/nfhs/", provenance="memory", latestRelease=dict(NFHS6, note="")),
    "literacy_2011": dict(provenance="derived"),
    "ger_higher_ed": dict(sourceUrl="https://aishe.gov.in/", provenance="memory", latestRelease=dict(AISHE24, note="India GER 28.4 → 30%")),
    "colleges_per_lakh": dict(sourceUrl="https://aishe.gov.in/", provenance="memory", latestRelease=dict(AISHE24, note="")),
    "women_internet_use_pct": dict(sourceUrl=NFHS6_SHEETS, tableRef="State/UT key indicators, NFHS-6 total column",
               provenance="fetched", retrieved=OFFICIAL_READ, latestRelease=dict(NFHS6, note="", adopted=True)),
    "imr": dict(sourceUrl="https://censusindia.gov.in/", provenance="memory", latestRelease={
        "name": "SRS Statistical Report 2023", "released": "2025", "url": "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2171202",
        "note": "India IMR 28 → 25"}),
    "life_expectancy": dict(sourceUrl="https://censusindia.gov.in/", provenance="memory"),
    "stunting_pct": dict(sourceUrl=NFHS6_SHEETS, tableRef="State/UT key indicators, NFHS-6 total column",
               provenance="fetched", retrieved=OFFICIAL_READ, latestRelease=dict(NFHS6, note="", adopted=True)),
    "anaemia_women_pct": dict(sourceUrl="https://rchiips.org/nfhs/", provenance="memory", latestRelease=dict(NFHS6, note="")),
    "institutional_births_pct": dict(sourceUrl=NFHS6_SHEETS, tableRef="State/UT key indicators, NFHS-6 total column",
               provenance="fetched", retrieved=OFFICIAL_READ, latestRelease=dict(NFHS6, note="", adopted=True)),
    "full_immunization_pct": dict(sourceUrl=NFHS6_SHEETS, tableRef="State/UT key indicators, NFHS-6 total column",
               provenance="fetched", retrieved=OFFICIAL_READ, latestRelease=dict(NFHS6, note="", adopted=True)),
    "iit_count": dict(provenance="memory"), "iim_count": dict(provenance="memory"), "aiims_count": dict(provenance="memory"),
    "wonders_count": dict(provenance="derived"),
    "unesco_whs_count": dict(sourceUrl="https://whc.unesco.org/en/statesparties/in", provenance="memory", latestRelease={
        "name": "UNESCO WHC: Sarnath inscribed 25 Jul 2026 (45 properties)", "released": "2026-07-25",
        "url": "https://www.unesco.org/en/articles/ancient-buddhist-site-sarnath-inscribed-unesco-world-heritage-list",
        "note": "adopted", "adopted": True}),
    "domestic_tourist_visits_mn": dict(sourceUrl="https://tourism.gov.in/", provenance="memory"),
    "area_km2": dict(provenance="derived"),
    "forest_cover_pct": dict(sourceUrl="https://fsi.nic.in/", provenance="memory", latestRelease={
        "name": "ISFR 2023", "released": "2024-12", "url": "https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2088477",
        "note": "India forest cover 21.71 → 21.76%"}),
    "net_sown_area_pct": dict(sourceUrl="https://desagri.gov.in/", provenance="memory"),
    "net_irrigated_pct": dict(sourceUrl="https://desagri.gov.in/", provenance="memory"),
    "cantonments_count": dict(sourceUrl="https://dgde.gov.in/", provenance="memory"),
    "military_sites_count": dict(provenance="derived"),
    "seismic_zone_max": dict(provenance="memory", tableRef="IS 1893 (Part 1): 2016 zone map (2025 revision withdrawn Mar 2026: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2247533&reg=48&lang=2)"),
    "coastline_km": dict(provenance="memory"), "flood_prone_mha": dict(provenance="memory"),
    "port_cargo_mt": dict(provenance="derived", latestRelease={
        "name": "Major ports FY2024-25", "released": "2025-04",
        "url": "https://www.outlookbusiness.com/news/major-ports-cargo-handling-rises-43-to-855-mt-in-fy25-paradip-deendayal-cross-150-mt",
        "note": "major ports handled 855 MT in FY25 (818 MT in FY24)"}),
    "gva_sector_share": dict(provenance="memory"),
}


def apply_provenance(ind, brk):
    for x in ind + brk:
        p = PROV.get(x["id"])
        if not p:
            raise SystemExit(f"provenance.py: no PROV entry for {x['id']}")
        for k in ("sourceUrl", "tableRef", "provenance", "retrieved"):
            if p.get(k):
                x[k] = p[k]
        lr = p.get("latestRelease")
        if lr:
            lr = {k: v for k, v in lr.items() if v not in ("", None)}
            lr.setdefault("adopted", False)
            x["latestRelease"] = lr
            if not lr["adopted"] and "description" in x:
                x["description"] = (x["description"].rstrip() + f" Newer release: {lr['name']}"
                                    + (f" ({lr['note']})" if lr.get("note") else "") + "; state values here not yet updated.")
