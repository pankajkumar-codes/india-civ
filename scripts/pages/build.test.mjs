// Unit tests for the search-friendly pages (#101). Run: node --test scripts/pages/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPages, sitemap, slug, num, stateSvg, shortSource, CITY_MIN, SITE } from "./build.mjs";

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

test("num: Indian digit grouping, at most two decimals", () => {
  assert.equal(num(112374333), "11,23,74,333");
  assert.equal(num(4.567), "4.57");
  assert.equal(num(45.67), "45.7");
  assert.equal(num(NaN), "");
});

test("every page: a title search results show whole, a description, its canonical address and a map link", () => {
  for (const p of pages) {
    const title = /<title>([^<]*)<\/title>/.exec(p.html)?.[1] ?? "";
    assert.ok(title.length > 0 && title.length <= 70, `${p.path}: title "${title}" (${title.length})`);
    assert.ok(title.endsWith(" | indiaciv"), `${p.path}: title ends with the brand`);
    assert.match(p.html, /<meta name="description" content="[^"]{60,}">/, `${p.path}: description`);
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
});

test("sitemap: the map's home page and every page, on the live address", () => {
  const sm = sitemap(pages), locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs[0], `${SITE}/`);
  assert.equal(locs.length, pages.length + 1);
  assert.ok(locs.every((l) => l.startsWith(`${SITE}/`)));
});
