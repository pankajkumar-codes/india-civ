// The daily quiz's rules (#100), free of the page so they can be unit-tested (scripts/quiz.test.mjs): which puzzle a day
// is, which district answers it, distances and directions, the result squares and the streak.
const DAY_MS = 86_400_000, IST_MS = 19_800_000; // IST is UTC+5:30, no daylight saving
/** the IST day of 8 Dec 2026, puzzle #1 */
export const EPOCH = Date.UTC(2026, 11, 8) / DAY_MS;

/** IST calendar day number (days since 1 Jan 1970) for a time */
export const istDay = (t: number) => Math.floor((t + IST_MS) / DAY_MS);
/** puzzle number for a time: #1 on 8 Dec 2026 IST */
export const puzzleNo = (t: number) => istDay(t) - EPOCH + 1;
/** ms until the next midnight IST */
export const msToNext = (t: number) => (istDay(t) + 1) * DAY_MS - IST_MS - t;

/** mulberry32: a small seeded random number generator, so every browser draws the same order */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** the answer for puzzle n: the pool shuffled once per pass with a fixed seed, so no district repeats until all have come up */
export function answerFor<T>(n: number, list: T[]): T {
  const len = list.length, i = (((n - 1) % len) + len) % len, pass = Math.floor((n - 1) / len);
  const order = list.map((_, k) => k), rnd = rng(0x1d1a + pass);
  for (let k = len - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  return list[order[i]];
}

/** great-circle distance in km */
export function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const ARROWS = ["⬆️", "↗️", "➡️", "↘️", "⬇️", "↙️", "⬅️", "↖️"];
export const DIRS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
/** compass direction (0 = north, 1 = north-east, ...) from a guess towards the answer */
export function bearing8(from: { lat: number; lon: number }, to: { lat: number; lon: number }) {
  const rad = Math.PI / 180, y = Math.sin((to.lon - from.lon) * rad) * Math.cos(to.lat * rad);
  const x = Math.cos(from.lat * rad) * Math.sin(to.lat * rad) - Math.sin(from.lat * rad) * Math.cos(to.lat * rad) * Math.cos((to.lon - from.lon) * rad);
  const deg = (Math.atan2(y, x) / rad + 360) % 360;
  return Math.round(deg / 45) % 8;
}

/** how close a guess was, by distance in km: exact, under 150 km, under 400 km, or further */
export const tone = (d: number) => (d === 0 ? "win" : d < 150 ? "near" : d < 400 ? "mid" : "far");
/** a coloured square for how close a guess was (the shareable result shows only these) */
export const square = (d: number) => ({ win: "🟩", near: "🟨", mid: "🟧", far: "🟥" })[tone(d)];

/** one day's game: guesses (district ids) in order; `late` when it was played after its own day (kept out of the counts) */
export interface Day { g: string[]; done?: boolean; won?: boolean; late?: boolean }
export interface Saved { days: Record<string, Day> }
/** played, won, current streak and best streak (a streak counts days won in a row, up to today or yesterday). Puzzles
 *  played after their own day do not count, so a missed day cannot be filled in later. */
export function stats(s: Saved, today: number) {
  const done = Object.entries(s.days).filter(([, d]) => d.done && !d.late).map(([k, d]) => [Number(k), !!d.won] as const).sort((a, b) => a[0] - b[0]);
  let best = 0, run = 0, prev = -1;
  for (const [n, won] of done) { run = won ? (n === prev + 1 ? run + 1 : 1) : 0; if (won) prev = n; else prev = -1; best = Math.max(best, run); }
  const won = new Map(done);
  let cur = 0; for (let n = won.get(today) ? today : today - 1; won.get(n); n--) cur++;
  return { played: done.length, won: done.filter((d) => d[1]).length, cur, best };
}


// ---------- clues ----------
/** what a clue reads from a district (data/districts.json) */
export interface ClueDistrict {
  name: string; state: string; hq?: string; areaKm2?: number; notes?: string[]; dataNote?: string;
  census2011?: { population: number; literacy?: number; urbanPct?: number; sexRatio?: number; density?: number; stPct?: number; scPct?: number; religion?: Record<string, number> };
  economy?: { mainCrops?: string[]; industries?: string[] };
}
const n0 = (v: number) => Math.round(v).toLocaleString("en-IN");
const GENERIC = /^(the|and|new|old|north|south|east|west|central|upper|lower|district|nagar|rural|urban|city|purba|paschim|pashchim|dakshin|uttar|purbi|pashchimi)$/;
/** older or other names that people still use, by a word of the current name: a clue that says "Mysore Palace" gives
 *  Mysuru away. (A district's Census 2011 name, when it differs, is read from its dataNote as well.) */
export const ALIASES: Record<string, string[]> = {
  mysuru: ["mysore"], kalaburagi: ["gulbarga"], belagavi: ["belgaum"], vijayapura: ["bijapur"], ballari: ["bellary"], shivamogga: ["shimoga"],
  tumakuru: ["tumkur"], bengaluru: ["bangalore"], mangaluru: ["mangalore"], hubballi: ["hubli"], chikkamagaluru: ["chikmagalur"], kodagu: ["coorg"],
  gurugram: ["gurgaon"], nuh: ["mewat"], prayagraj: ["allahabad"], ayodhya: ["faizabad"], puducherry: ["pondicherry"], thiruvananthapuram: ["trivandrum"],
  kozhikode: ["calicut"], ernakulam: ["cochin", "kochi"], chennai: ["madras"], mumbai: ["bombay"], kolkata: ["calcutta"], vadodara: ["baroda"],
  bharuch: ["broach"], kachchh: ["kutch"], tiruchirappalli: ["trichy", "trichinopoly"], thoothukudi: ["tuticorin"], baleshwar: ["balasore"],
  kendujhar: ["keonjhar"], anugul: ["angul"], sambhajinagar: ["aurangabad"], dharashiv: ["osmanabad"], ahilyanagar: ["ahmednagar", "ahmadnagar"],
  narmadapuram: ["hoshangabad"], kanniyakumari: ["kanyakumari"], kancheepuram: ["kanchipuram"], varanasi: ["banaras", "benares", "kashi"],
  thanjavur: ["tanjore"], tirunelveli: ["tinnevelly"], kadapa: ["cuddapah"], nellore: ["nellur"], visakhapatnam: ["vizag", "waltair"], rupnagar: ["ropar"], patna: ["pataliputra"],
};
/** a word without a plural "s" or a common place-name ending, so that "Bhagalpur" also finds "Bhagalpuri" and "Nainital" finds "Naini" */
const stem = (w: string) => { const t = w.replace(/s$/, "").replace(/(puram|pur|garh|kot|tal|wada|nagar|abad|bad|ganj)$/, ""); return t.length >= 4 ? t : w; };
/** the words of a district's own name, headquarters and older names, which a clue must not give away */
export function nameWords(d: ClueDistrict) {
  const census = /Census 2011 names?:? ([^.;]+)/.exec(d.dataNote ?? "")?.[1] ?? "";
  const base = `${d.name} ${d.hq ?? ""} ${census}`.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3 && !GENERIC.test(w));
  return [...new Set([...base, ...base.flatMap((w) => ALIASES[w] ?? [])])];
}
/** true when a text names one of those words: a word of 4 letters or more matches the start of any word in the text
 *  ("Ratlam" in "Ratlami sev", "Gorakhpur" in "Gorakhnath") or another spelling of it, a shorter one only a whole word
 *  ("Leh" but not "Lehenga") */
export function names(text: string, words: string[]) {
  const tokens = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  return words.some((w) => { const s = stem(w); return s.length >= 4 ? tokens.some((t) => t.startsWith(s) || (w.length >= 5 && near(t, w))) : tokens.includes(w); });
}
/** another spelling of the same word: at most one letter added, dropped or changed ("Dharamshala" for Dharmshala) */
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}
/** false for a district whose name is in its state's name (New Delhi, North Goa): the State clue would give it away */
export const canAnswer = (d: ClueDistrict, stateName: (id: string) => string) => !names(stateName(d.state), nameWords(d));
/** the clues for a district, in the order they are shown: one at the start, one more after each wrong guess. Only the
 *  last ("Name") may hint at the name; the others leave out anything that contains it. */
export function clues(d: ClueDistrict, stateName: (id: string) => string): { label: string; text: string }[] {
  const c = d.census2011!, out: { label: string; text: string }[] = [], words = nameWords(d), clean = (l?: string[]) => (l ?? []).filter((x) => !names(x, words)).slice(0, 3);
  out.push({ label: "People", text: `${n0(c.population)} people at the 2011 Census${d.areaKm2 ? `, on ${n0(d.areaKm2)} km²` : ""}${c.density ? ` (${n0(c.density)} per km²)` : ""}.` });
  const lit = [`literacy ${c.literacy}%`];
  if (typeof c.urbanPct === "number") lit.push(`${c.urbanPct}% live in towns`);
  if (c.sexRatio) lit.push(`${c.sexRatio} women per 1,000 men`);
  out.push({ label: "Census 2011", text: lit.join(", ") + "." });
  const crops = clean(d.economy?.mainCrops), inds = clean(d.economy?.industries);
  const rel = c.religion ? Object.entries(c.religion).filter(([k]) => !/other/i.test(k)).sort((a, b) => b[1] - a[1])[0] : undefined;
  out.push({ label: "Economy", text: crops.length || inds.length ? [crops.length ? `Main crops: ${crops.join(", ")}` : "", inds.length ? `Industries: ${inds.join(", ")}` : ""].filter(Boolean).join(". ") + "."
    : rel ? `Largest faith: ${rel[0]} (${rel[1]}%).` : `${c.stPct ?? 0}% Scheduled Tribes, ${c.scPct ?? 0}% Scheduled Castes.` });
  out.push({ label: "State", text: `It is in ${stateName(d.state)}.` });
  const note = (d.notes ?? []).find((n) => !names(n, words));
  out.push({ label: "Known for", text: note ? note.charAt(0).toUpperCase() + note.slice(1) + "." : `Its headquarters town has ${(d.hq ?? d.name).replace(/[^A-Za-z]/g, "").length} letters.` });
  out.push({ label: "Name", text: `It starts with “${d.name.charAt(0)}” and has ${d.name.replace(/[^A-Za-z]/g, "").length} letters.` });
  return out;
}
