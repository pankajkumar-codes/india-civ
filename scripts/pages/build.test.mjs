// Unit tests for the search-friendly pages (#101). Run: node --test scripts/pages/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPages, sitemap, slug, num, withUnit, stateAt, wonderState, rankOf, srcCell, stateSvg, shortSource, CITY_MIN, SITE } from "./build.mjs";

const data = (f) => JSON.parse(readFileSync(new URL(`../../data/${f}`, import.meta.url), "utf8"));
const states = data("states.json"), cities = data("cities.json");
const pages = buildPages();

test("addresses: a page per state and UT, per city of a million or more, and the index, all different", () => {
  const big = cities.filter((c) => c.population >= CITY_MIN);
  assert.equal(pages.length, states.length + big.length + 1);
  assert.equal(new Set(pages.map((p) => p.path)).size, pages.length);
  for (const p of pages) assert.match(p.path, /^\/india\/([a-z0-9-]+\/)?([a-z0-9-]+\/)?$/);
});

test("slug: plain lowercase words joined by hyphens", () => {
  assert.equal(slug("Dadra and Nagar Haveli and Daman and Diu"), "dadra-and-nagar-haveli-and-daman-and-diu");
  assert.equal(slug("Jammu & Kashmir"), "jammu-and-kashmir");
  assert.equal(slug("Puducherry"), "puducherry");
});

test("num: Indian digit grouping, the source's precision up to two decimals", () => {
  assert.equal(num(112374333), "11,23,74,333");
  assert.equal(num(4.567), "4.57");
  assert.equal(num(46.22), "46.22");
  assert.equal(num(321.6), "321.6");
  assert.equal(num(NaN), "");
});

test("withUnit: money and shares read the way people write them", () => {
  assert.equal(withUnit(46.22, "₹ lakh crore"), "₹46.22 lakh crore");
  assert.equal(withUnit(318, "₹ thousand"), "₹3,18,000");
  assert.equal(withUnit(321.6, "₹ thousand crore"), "₹3,21,600 crore");
  assert.equal(withUnit(4145, "₹/month"), "₹4,145 a month");
  assert.equal(withUnit(547.4, "USD bn"), "US$547.4 billion");
  assert.equal(withUnit(13.52, "%"), "13.52%");
  assert.equal(withUnit(41.3, "% of households"), "41.3% of households");
  assert.equal(withUnit(3, "count"), "3");
  assert.equal(withUnit(4, "zone (II–V)"), "zone IV");
});

test("wonders: every wonder in India lands on exactly one state page, coastal ones included", () => {
  const wonders = data("wonders.json");
  for (const w of wonders) {
    const st = stateAt(w.lon, w.lat);
    assert.ok(st, `${w.id} has no state`);
    const on = pages.filter((p) => p.html.includes(`href="/#sel=wonder:${w.id}"`));
    assert.equal(on.length, 1, `${w.id} is on ${on.length} state pages`);
  }
  assert.equal(stateAt(72.8347, 18.922), "MH"); // Gateway of India, on a sea cell
  assert.equal(wonderState(wonders.find((w) => w.id === "capitol-complex")), "CH"); // its own hex is Haryana's
});

test("rankOf: ties say joint", () => {
  const ind = { values: { A: 3, B: 1, C: 1, D: 0 } };
  assert.equal(rankOf(ind, "A"), "1st of 4");
  assert.equal(rankOf(ind, "B"), "joint 2nd of 4");
  assert.equal(rankOf(ind, "D"), "4th of 4");
});

test("srcCell: no year twice, and no Almanac cross-references or pipeline notes", () => {
  assert.equal(srcCell({ source: "Census of India 2011 (AP/TG splits reconstructed)" }, "Census 2011"), "Census of India 2011");
  assert.equal(srcCell({ source: "Ministry of Tourism" }, "2023"), "Ministry of Tourism, 2023");
  assert.equal(srcCell({ source: "OSM district set (above), state gazettes" }, ""), "OSM district set, state gazettes");
  assert.equal(srcCell({ source: "Census 2011 B-series tables. City = its home district(s), see pipeline/city_area.py" }, ""), "Census 2011 B-series tables");
  const workers = data("sources.json").find((x) => x.dataset.startsWith("City yields: worker counts"));
  assert.match(srcCell(workers, ""), /as collated by Mint Research<\/a>$/);
});

test("every page: a title search results show whole, a description, its canonical address and a map link", () => {
  for (const p of pages) {
    const title = /<title>([^<]*)<\/title>/.exec(p.html)?.[1] ?? "";
    assert.ok(title.length > 0 && title.length <= 70, `${p.path}: title "${title}" (${title.length})`);
    assert.ok(title.endsWith(" | indiaciv"), `${p.path}: title ends with the brand`);
    const desc = /<meta name="description" content="([^"]*)">/.exec(p.html)?.[1] ?? "";
    assert.ok(desc.length >= 60 && desc.length <= 160, `${p.path}: description of ${desc.length} characters: ${desc}`);
    assert.doesNotMatch(desc, /\b1 districts\b|\b1st largest\b/, `${p.path}: grammar`);
    assert.ok(p.html.includes(`<link rel="canonical" href="${SITE}${p.path}">`), `${p.path}: canonical`);
    assert.match(p.html, /class="cta" href="\/(#sel=(state|city):[\w-]+)?"/, `${p.path}: map link`);
  }
});

test("state pages: every state's shape is drawn and every facts row names a source and a year", () => {
  for (const s of states) {
    assert.ok(stateSvg(s.id).includes("<rect"), `${s.id}: shape`);
    const p = pages.find((x) => x.html.includes(`href="/#sel=state:${s.id}"`));
    assert.ok(p, `${s.id}: page`);
    const rows = [...p.html.matchAll(/<td class="s">(.*?)<\/td>/g)].map((m) => m[1]);
    assert.ok(rows.length >= 10, `${s.id}: ${rows.length} facts`);
    for (const r of rows) assert.match(r.replace(/<[^>]+>/g, ""), /\d{4}/, `${s.id}: a source cell without a year: ${r}`);
  }
});

test("shortSource keeps the first clause of a long source line", () => {
  assert.equal(shortSource("Census of India 2011 (AP/TG and J&K/Ladakh splits reconstructed)"), "Census of India 2011");
  assert.equal(shortSource("MoHFW/IIPS — National Family Health Survey (NFHS-6) India and State/UT fact sheets (May 2026)"), "MoHFW/IIPS — National Family Health Survey (NFHS-6) India and State/UT fact sheets (May 2026)");
  assert.equal(shortSource("MoHFW — Report of the Technical Group on Population Projections 2011-2036 (2020)"), "MoHFW — Report of the Technical Group on Population Projections 2011-2036 (2020)");
});

test("sitemap: the map's home page and every page, on the live address", () => {
  const sm = sitemap(pages), locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs[0], `${SITE}/`);
  assert.equal(locs.length, pages.length + 1);
  assert.ok(locs.every((l) => l.startsWith(`${SITE}/`)));
});
