// Unit tests for the daily quiz's rules (#100, src/ui/quizcore.ts). Run: node --test scripts/quiz.test.mjs
// (Node 22.18+ runs the TypeScript file directly by stripping its types.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { puzzleNo, msToNext, istDay, answerFor, km, bearing8, square, tone, stats, clues, nameWords, names, canAnswer, DIRS } from "../src/ui/quizcore.ts";

const ist = (y, m, d, h = 0, min = 0) => Date.UTC(y, m - 1, d, h, min) - 19_800_000; // a time given in IST

test("a new puzzle at midnight IST, #1 on 8 Dec 2026", () => {
  assert.equal(puzzleNo(ist(2026, 12, 8, 0, 0)), 1);
  assert.equal(puzzleNo(ist(2026, 12, 8, 23, 59)), 1);
  assert.equal(puzzleNo(ist(2026, 12, 9, 0, 0)), 2);
  assert.equal(puzzleNo(ist(2027, 1, 1, 12)), 25);
  // 23:59 UTC on 8 Dec is already 9 Dec in India
  assert.equal(puzzleNo(Date.UTC(2026, 11, 8, 23, 59)), 2);
  assert.equal(msToNext(ist(2026, 12, 8, 23, 0)), 3_600_000);
  assert.equal(istDay(ist(2026, 12, 8, 6)) + 1, istDay(ist(2026, 12, 9, 6)));
});

test("everyone gets the same answer, and no answer repeats until all have come up", () => {
  const list = Array.from({ length: 50 }, (_, i) => `d${i}`);
  assert.equal(answerFor(7, list), answerFor(7, [...list]));
  const first = new Set(Array.from({ length: 50 }, (_, i) => answerFor(i + 1, list)));
  assert.equal(first.size, 50);
  const second = new Set(Array.from({ length: 50 }, (_, i) => answerFor(i + 51, list)));
  assert.equal(second.size, 50);
  assert.notDeepEqual(Array.from({ length: 50 }, (_, i) => answerFor(i + 1, list)), list, "the order is shuffled");
});

test("distance and direction from a guess to the answer", () => {
  const delhi = { lat: 28.61, lon: 77.21 }, mumbai = { lat: 19.08, lon: 72.88 }, kolkata = { lat: 22.57, lon: 88.36 };
  assert.ok(Math.abs(km(delhi, mumbai) - 1150) < 20, `${km(delhi, mumbai)}`);
  assert.equal(km(delhi, delhi), 0);
  assert.equal(DIRS[bearing8(delhi, mumbai)], "south-west");
  assert.equal(DIRS[bearing8(mumbai, kolkata)], "east");
  assert.equal(DIRS[bearing8(kolkata, delhi)], "north-west");
});

test("result squares by distance", () => {
  assert.deepEqual([0, 149, 150, 399, 400, 2000].map(square).join(""), "🟩🟨🟧🟧🟥🟥");
  assert.equal(tone(0), "win");
});

test("streaks count days won in a row, up to today or yesterday", () => {
  const s = { days: { 10: { g: ["a"], done: true, won: true }, 11: { g: ["a"], done: true, won: true }, 12: { g: [], done: true, won: false }, 13: { g: ["a"], done: true, won: true }, 14: { g: ["a"], done: true, won: true }, 15: { g: ["b"] } } };
  assert.deepEqual(stats(s, 15), { played: 5, won: 4, cur: 2, best: 2 });
  assert.equal(stats(s, 16).cur, 0, "a missed day ends the streak");
  assert.deepEqual(stats({ days: {} }, 1), { played: 0, won: 0, cur: 0, best: 0 });
});

test("a puzzle played after its own day does not count", () => {
  const s = { days: { 10: { g: ["a"], done: true, won: true }, 11: { g: ["a"], done: true, won: true, late: true }, 12: { g: ["a"], done: true, won: true } } };
  assert.deepEqual(stats(s, 12), { played: 2, won: 2, cur: 1, best: 1 });
});

test("no clue but the last names the district or its headquarters", () => {
  const districts = JSON.parse(readFileSync(new URL("../data/districts.json", import.meta.url), "utf8"));
  const states = new Map(JSON.parse(readFileSync(new URL("../data/states.json", import.meta.url), "utf8")).map((s) => [s.id, s.name]));
  const stName = (id) => states.get(id) ?? id;
  const answers = districts.filter((d) => d.census2011?.population && typeof d.census2011.literacy === "number" && canAnswer(d, stName));
  assert.ok(answers.length > 500, `${answers.length} possible answers`);
  for (const d of answers) {
    const words = nameWords(d);
    for (const c of clues(d, stName).slice(0, -1)) assert.ok(!names(c.text, words), `${d.id}: ${c.label} clue "${c.text}" names ${words.join("/")}`);
  }
  // the cases earlier versions let through: short names, old names, word forms and other spellings
  const byId = (id) => districts.find((d) => d.id === id);
  const leaks = { "la-leh": /Leh Palace/, "up-mau": /Mau saris/, "br-bhojpur": /\bAra\b/, "ut-dehradun": /Dehradun/, "ar-dibang-valley": /Dibang/,
    "ka-mysuru": /Mysore/, "ka-kalaburagi": /Gulbarga/, "br-bhagalpur": /Bhagalpuri/, "or-sambalpur": /Sambalpuri/, "mh-solapur": /Solapuri/,
    "mp-ratlam": /Ratlami/, "hp-kinnaur": /Kinnauri/, "tn-the-nilgiris": /Nilgiri/, "ut-nainital": /Naini/, "up-gorakhpur": /Gorakhnath/,
    "br-rohtas": /Rohtasgarh/, "pb-faridkot": /Farid/, "ct-dantewada": /Danteshwari/, "hp-kangra": /Dharamshala/, "tr-dhalai": /Ambassa/,
    "pb-rupnagar": /Ropar/, "br-patna": /Pataliputra/ };
  for (const [id, re] of Object.entries(leaks)) { const d = byId(id); assert.ok(d, id); for (const c of clues(d, stName).slice(0, -1)) assert.doesNotMatch(c.text, re, `${id}: ${c.label}`); }
  // the cases a first version let through
  const leh = districts.find((d) => d.id === "la-leh");
  assert.ok(!clues(leh, stName).some((c) => /Leh Palace/.test(c.text)));
  assert.equal(canAnswer(districts.find((d) => d.id === "dl-new-delhi") ?? { name: "New Delhi", state: "DL" }, stName), false);
});
