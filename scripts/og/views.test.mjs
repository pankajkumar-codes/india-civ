// Preview cards for shared links (#99): the manifest the Worker reads and the Worker's choice of card.
// Run: node --test scripts/og/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { buildViews, loadInputs, people, lensesNow } from "./views.mjs";
import { previewKeys, previewFor } from "../../worker/preview.js";

const input = loadInputs();
const views = buildViews(input);

test("every state and union territory has its own picture and card", () => {
  for (const s of input.states) {
    const v = views[`state:${s.id}`];
    assert.ok(v, s.id);
    assert.equal(v.img, `/og/state-${s.id}.jpg`, `${s.id} has no picture: run node scripts/og/make.mjs state-${s.id}`);
    assert.ok(existsSync(new URL(`../../public${v.img}`, import.meta.url)), v.img);
  }
});
test("cities, districts and wonders use their state's picture", () => {
  assert.equal(views["city:mumbai"].img, "/og/state-MH.jpg");
  assert.equal(views["city:mumbai"].t, "Mumbai, Maharashtra");
  assert.equal(views["district:mh-pune"].img, "/og/state-MH.jpg");
  assert.equal(views["wonder:taj-mahal"].img, "/og/state-UP.jpg");
  for (const c of input.cities) assert.ok(views[`city:${c.id}`], c.id);
  for (const d of input.districts) assert.ok(views[`district:${d.id}`], d.id);
});
test("the key views have their own pictures, other lenses the site's", () => {
  for (const k of ["lens:literacy", "lens:ls2024", "lens:political", "mode:history", "quiz"]) assert.match(views[k].img, /^\/og\/(lens-|history|quiz)/, k);
  assert.equal(views["lens:hz:flood"]?.img ?? "/og.jpg", "/og.jpg");
  assert.equal(views["lens:literacy"].d.startsWith("Share of people aged 7+"), true); // the lens's own description
  assert.ok(input.lenses.length > 100, "lenses.json lists every lens");
});
test("titles and descriptions fit link previews", () => {
  for (const [k, v] of Object.entries(views)) {
    assert.ok(v.t && v.t.length <= 90, `${k} title: ${v.t}`);
    assert.ok(v.d && v.d.length <= 190, `${k} description is ${v.d?.length} characters`);
    assert.doesNotMatch(v.t + v.d, /undefined|NaN|null/, k);
  }
});
test("people in Indian units", () => {
  assert.equal(people(199812341), "19.98 crore");
  assert.equal(people(380581), "3.8 lakh");
  assert.equal(people(64473), "64,473");
  assert.equal(people(1e7), "1 crore");
});
test("the Worker picks the most specific card a link names", () => {
  const p = (q) => previewFor(new URL("https://indiaciv.3yp.workers.dev/" + q), views);
  assert.deepEqual(previewKeys(new URL("https://x/?sel=state:KL&lens=literacy&mode=history&quiz").searchParams), ["state:KL", "mode:history", "lens:literacy", "quiz"]);
  assert.equal(p("?lens=literacy&mode=history").title, "4,600 years of India on one map"); // an older link with both
  const kl = p("?sel=state%3AKL&lens=literacy&utm_source=whatsapp");
  assert.equal(kl.title, "Kerala on the map");
  assert.equal(kl.image, "https://indiaciv.3yp.workers.dev/og/state-KL.jpg");
  assert.equal(kl.url, "https://indiaciv.3yp.workers.dev/?sel=state%3AKL"); // no visitor tag, so shares of one place group together
  assert.equal(p("?sel=resource:coal-1&lens=literacy").title, "India: Literacy (2011)"); // a place without a card: its lens
  assert.equal(p("?mode=history&year=1650").url, "https://indiaciv.3yp.workers.dev/?mode=history");
  assert.equal(p("?quiz").url, "https://indiaciv.3yp.workers.dev/?quiz");
  assert.equal(p("?lens=terrain"), null);
  assert.equal(p("?utm_source=x"), null);
  assert.equal(p("?sel=state:ZZ"), null);
});
test("the build writes the manifest the Worker reads", () => {
  const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
  assert.match(pkg.scripts["build:web"], /node scripts\/og\/views\.mjs/);
});
test("indicator and monsoon lens cards follow the data files, not the snapshot", () => {
  const snap = [{ id: "ind:a", name: "Old label", desc: "old" }, { id: "ind:gone", name: "Gone" }, { id: "monsoon", name: "Monsoon 2026: rainfall vs normal" }, { id: "literacy", name: "Literacy (2011)" }];
  const now = lensesNow(snap, [{ id: "a", label: "New label", description: "new" }, { id: "b", label: "Added", description: "added" }], { season: "2027" });
  assert.deepEqual(now.map((l) => [l.id, l.name]), [["ind:a", "New label"], ["monsoon", "Monsoon 2027: rainfall vs normal"], ["literacy", "Literacy (2011)"], ["ind:b", "Added"]]);
  assert.equal(views["lens:monsoon"].t, `India: Monsoon ${input.monsoon.season}: rainfall vs normal`);
});
