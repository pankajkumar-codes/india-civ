// Writes minimal dev stubs for curated data files, ONLY for files that do not exist yet.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const Y = (food, production, gold, science, culture, faith) => ({ food, production, gold, science, culture, faith });

const stubs = {
  "states.json": [
    { id: "MH", name: "Maharashtra", capital: "Mumbai", type: "state", population: 112374333, areaKm2: 307713, gsdpUsdBn: 480, gsdpYear: "2023-24", perCapitaUsd: 3300, literacy: 82.3, sexRatio: 929, rainfallMm: 1180, languages: ["Marathi"], urbanPct: 45.2, motto: "Where the Deccan meets the sea" },
    { id: "UP", name: "Uttar Pradesh", capital: "Lucknow", type: "state", population: 199812341, areaKm2: 240928, gsdpUsdBn: 300, gsdpYear: "2023-24", perCapitaUsd: 1150, literacy: 67.7, sexRatio: 912, rainfallMm: 990, languages: ["Hindi", "Urdu"], urbanPct: 22.3 },
    { id: "DL", name: "Delhi", capital: "New Delhi", type: "ut", population: 16787941, areaKm2: 1484, gsdpUsdBn: 135, gsdpYear: "2023-24", perCapitaUsd: 5600, literacy: 86.2, sexRatio: 868, rainfallMm: 790, languages: ["Hindi", "Punjabi", "Urdu"], urbanPct: 97.5 },
    { id: "KA", name: "Karnataka", capital: "Bengaluru", type: "state", population: 61095297, areaKm2: 191791, gsdpUsdBn: 300, gsdpYear: "2023-24", perCapitaUsd: 3900, literacy: 75.4, sexRatio: 973, rainfallMm: 1250, languages: ["Kannada"], urbanPct: 38.7 },
    { id: "TN", name: "Tamil Nadu", capital: "Chennai", type: "state", population: 72147030, areaKm2: 130060, gsdpUsdBn: 330, gsdpYear: "2023-24", perCapitaUsd: 3800, literacy: 80.1, sexRatio: 996, rainfallMm: 940, languages: ["Tamil"], urbanPct: 48.4 },
    { id: "WB", name: "West Bengal", capital: "Kolkata", type: "state", population: 91276115, areaKm2: 88752, gsdpUsdBn: 210, gsdpYear: "2023-24", perCapitaUsd: 1900, literacy: 76.3, sexRatio: 950, rainfallMm: 1750, languages: ["Bengali"], urbanPct: 31.9 },
    { id: "GJ", name: "Gujarat", capital: "Gandhinagar", type: "state", population: 60439692, areaKm2: 196024, gsdpUsdBn: 300, gsdpYear: "2023-24", perCapitaUsd: 3700, literacy: 78.0, sexRatio: 919, rainfallMm: 830, languages: ["Gujarati"], urbanPct: 42.6 },
    { id: "RJ", name: "Rajasthan", capital: "Jaipur", type: "state", population: 68548437, areaKm2: 342239, gsdpUsdBn: 190, gsdpYear: "2023-24", perCapitaUsd: 2100, literacy: 66.1, sexRatio: 928, rainfallMm: 530, languages: ["Hindi", "Rajasthani"], urbanPct: 24.9 },
    { id: "KL", name: "Kerala", capital: "Thiruvananthapuram", type: "state", population: 33406061, areaKm2: 38852, gsdpUsdBn: 140, gsdpYear: "2023-24", perCapitaUsd: 3400, literacy: 94.0, sexRatio: 1084, rainfallMm: 3050, languages: ["Malayalam"], urbanPct: 47.7 },
    { id: "TG", name: "Telangana", capital: "Hyderabad", type: "state", population: 35003674, areaKm2: 112077, gsdpUsdBn: 170, gsdpYear: "2023-24", perCapitaUsd: 4100, literacy: 66.5, sexRatio: 988, rainfallMm: 900, languages: ["Telugu", "Urdu"], urbanPct: 38.9 },
    { id: "BR", name: "Bihar", capital: "Patna", type: "state", population: 104099452, areaKm2: 94163, gsdpUsdBn: 100, gsdpYear: "2023-24", perCapitaUsd: 750, literacy: 61.8, sexRatio: 918, rainfallMm: 1200, languages: ["Hindi", "Maithili", "Bhojpuri"], urbanPct: 11.3 },
  ],
  "cities.json": [
    { id: "delhi", name: "Delhi", state: "DL", lat: 28.61, lon: 77.21, population: 16349831, populationEst: 33000000, gdpUsdBn: 370, tier: 1, capital: "national", title: "Seat of Many Thrones", districts: [{ type: "government", name: "Raisina Hill" }, { type: "finance", name: "Connaught Place" }, { type: "heritage", name: "Old Delhi" }, { type: "university", name: "IIT Delhi" }], yields: Y(14, 20, 28, 22, 26, 14), facts: ["Capital of India since 1911 (New Delhi inaugurated 1931)."] },
    { id: "mumbai", name: "Mumbai", state: "MH", lat: 19.08, lon: 72.88, population: 18394912, populationEst: 21000000, gdpUsdBn: 310, tier: 1, capital: "state", title: "City of Seven Islands", districts: [{ type: "finance", name: "Dalal Street" }, { type: "film", name: "Film City" }, { type: "port", name: "Nhava Sheva" }], yields: Y(12, 24, 30, 18, 26, 12), facts: ["Home of the Bombay Stock Exchange, Asia's oldest."] },
    { id: "bengaluru", name: "Bengaluru", state: "KA", lat: 12.97, lon: 77.59, population: 8520435, populationEst: 13600000, gdpUsdBn: 110, tier: 1, capital: "state", title: "Silicon Plateau", districts: [{ type: "tech", name: "Electronic City" }, { type: "space", name: "ISRO HQ" }, { type: "aviation", name: "HAL" }], yields: Y(10, 18, 24, 30, 18, 8) },
    { id: "kolkata", name: "Kolkata", state: "WB", lat: 22.57, lon: 88.36, population: 14112536, gdpUsdBn: 150, tier: 1, capital: "state", title: "City of Joy", districts: [{ type: "port", name: "Kolkata Port" }, { type: "heritage", name: "Victoria Memorial" }], yields: Y(16, 16, 20, 18, 28, 14) },
    { id: "chennai", name: "Chennai", state: "TN", lat: 13.08, lon: 80.27, population: 8696010, gdpUsdBn: 80, tier: 1, capital: "state", title: "Detroit of the East", districts: [{ type: "auto", name: "Sriperumbudur" }, { type: "port", name: "Chennai Port" }], yields: Y(12, 24, 22, 20, 22, 14) },
    { id: "hyderabad", name: "Hyderabad", state: "TG", lat: 17.39, lon: 78.49, population: 7677018, gdpUsdBn: 95, tier: 1, capital: "state", title: "City of Pearls", districts: [{ type: "tech", name: "HITEC City" }, { type: "pharma", name: "Genome Valley" }], yields: Y(12, 20, 24, 24, 20, 12) },
    { id: "ahmedabad", name: "Ahmedabad", state: "GJ", lat: 23.02, lon: 72.57, population: 6357693, tier: 2, title: "Manchester of the East", districts: [{ type: "textile", name: "Mill District" }, { type: "industry", name: "GIDC" }], yields: Y(12, 22, 20, 14, 16, 12) },
    { id: "jaipur", name: "Jaipur", state: "RJ", lat: 26.91, lon: 75.79, population: 3046163, tier: 2, capital: "state", title: "The Pink City", districts: [{ type: "heritage", name: "Amber" }, { type: "tourism", name: "Hawa Mahal" }], yields: Y(8, 12, 14, 10, 24, 14) },
    { id: "lucknow", name: "Lucknow", state: "UP", lat: 26.85, lon: 80.95, population: 2902920, tier: 2, capital: "state", districts: [{ type: "government", name: "Vidhan Sabha" }], yields: Y(14, 10, 12, 12, 20, 12) },
    { id: "patna", name: "Patna", state: "BR", lat: 25.59, lon: 85.14, population: 2049156, tier: 3, capital: "state", districts: [], yields: Y(14, 8, 8, 8, 14, 16) },
    { id: "kochi", name: "Kochi", state: "KL", lat: 9.93, lon: 76.27, population: 2119724, tier: 3, title: "Queen of the Arabian Sea", districts: [{ type: "port", name: "Cochin Shipyard" }, { type: "fishing", name: "Fort Kochi" }], yields: Y(14, 12, 14, 12, 18, 12) },
    { id: "varanasi", name: "Varanasi", state: "UP", lat: 25.32, lon: 82.97, population: 1435113, tier: 3, title: "City of Light", districts: [{ type: "holy", name: "Ghats" }, { type: "textile", name: "Silk Looms" }], yields: Y(12, 8, 8, 10, 24, 30) },
    { id: "thiruvananthapuram", name: "Thiruvananthapuram", state: "KL", lat: 8.52, lon: 76.94, population: 1687406, tier: 3, capital: "state", districts: [{ type: "space", name: "VSSC" }], yields: Y(12, 8, 10, 16, 16, 14) },
  ],
  "wonders.json": [
    { id: "taj", name: "Taj Mahal", lat: 27.175, lon: 78.042, kind: "monument", year: "1653", blurb: "Marble mausoleum on the Yamuna." },
    { id: "hampi", name: "Hampi", lat: 15.335, lon: 76.46, kind: "temple", year: "14th c.", blurb: "Ruins of Vijayanagara." },
    { id: "everest-view", name: "Kangchenjunga", lat: 27.70, lon: 88.15, kind: "natural", blurb: "Third highest mountain on Earth." },
    { id: "konark", name: "Konark Sun Temple", lat: 19.888, lon: 86.095, kind: "temple", year: "1250", blurb: "A temple carved as a stone chariot." },
  ],
  "resources.json": [
    { id: "r1", kind: "coal", lat: 23.7, lon: 86.4 }, { id: "r2", kind: "iron", lat: 22.0, lon: 85.4 }, { id: "r3", kind: "tea", lat: 26.9, lon: 94.6 },
    { id: "r4", kind: "tea", lat: 27.0, lon: 88.3 }, { id: "r5", kind: "coffee", lat: 13.3, lon: 75.8 }, { id: "r6", kind: "spices", lat: 9.6, lon: 76.9 },
    { id: "r7", kind: "oil", lat: 19.4, lon: 71.3 }, { id: "r8", kind: "cotton", lat: 20.9, lon: 77.7 }, { id: "r9", kind: "wheat", lat: 30.5, lon: 75.5 }, { id: "r10", kind: "rice", lat: 16.5, lon: 81.5 },
  ],
  "infra.json": [
    { id: "i1", kind: "port", name: "JNPT", lat: 18.95, lon: 72.95 }, { id: "i2", kind: "airport", name: "Delhi IGI", lat: 28.556, lon: 77.1 },
    { id: "i3", kind: "power-nuclear", name: "Kudankulam", lat: 8.17, lon: 77.71 }, { id: "i4", kind: "spaceport", name: "Sriharikota", lat: 13.72, lon: 80.23 },
    { id: "i5", kind: "iit", name: "IIT Bombay", lat: 19.13, lon: 72.91 }, { id: "i6", kind: "power-hydro", name: "Bhakra Nangal", lat: 31.41, lon: 76.43 },
  ],
  "routes.json": [
    { id: "rt1", kind: "rail", name: "Golden Quadrilateral rail", cities: ["delhi", "kolkata", "chennai", "mumbai", "delhi"] },
    { id: "rt2", kind: "expressway", name: "Mumbai-Pune", cities: ["mumbai", "ahmedabad"] },
    { id: "rt3", kind: "air", cities: ["delhi", "bengaluru"] }, { id: "rt4", kind: "air", cities: ["mumbai", "kolkata"] },
  ],
  "history.json": {
    eras: [ { id: "indus", name: "Indus Valley", start: -3300, end: -1300, blurb: "Bronze Age cities." }, { id: "vedic", name: "Vedic Age", start: -1500, end: -500, blurb: "" }, { id: "classical", name: "Classical", start: -500, end: 600, blurb: "" }, { id: "medieval", name: "Medieval", start: 600, end: 1526, blurb: "" }, { id: "early-modern", name: "Early Modern", start: 1526, end: 1858, blurb: "" }, { id: "colonial", name: "Colonial", start: 1858, end: 1947, blurb: "" }, { id: "republic", name: "Republic", start: 1947, end: 2024, blurb: "" } ],
    empires: [
      { id: "maurya", name: "Maurya Empire", start: -322, end: -185, capital: "Pataliputra", capitalLatLon: [25.6, 85.1], color: "#c0392b", extent: [[67,35],[78,34],[88,27],[89,22],[85,19],[80,15],[76,13],[73,17],[69,22],[62,30]], rulers: ["Chandragupta", "Ashoka"], blurb: "First pan-Indian empire." },
      { id: "mughal", name: "Mughal Empire", start: 1526, end: 1857, capital: "Delhi / Agra", capitalLatLon: [28.6, 77.2], color: "#27ae60", extent: [[66,34],[75,35],[80,30],[88,27],[92,25],[88,21],[82,19],[77,15],[73,17],[68,23]], rulers: ["Babur", "Akbar", "Aurangzeb"], blurb: "" },
    ],
    sites: [ { id: "dholavira", name: "Dholavira", lat: 23.89, lon: 70.21, era: "indus", period: "c. 3000-1500 BCE", kind: "indus", blurb: "Harappan city in the Rann." }, { id: "sanchi", name: "Sanchi", lat: 23.48, lon: 77.74, era: "classical", period: "3rd c. BCE", kind: "buddhist", blurb: "Great Stupa." }, { id: "panipat", name: "Panipat", lat: 29.39, lon: 76.97, era: "early-modern", period: "1526", kind: "battle", blurb: "" } ],
    events: [ { year: -2600, title: "Mature Harappan phase", lat: 23.89, lon: 70.21, blurb: "" }, { year: -268, title: "Ashoka crowned", lat: 25.6, lon: 85.1, blurb: "" }, { year: 1526, title: "First Battle of Panipat", lat: 29.39, lon: 76.97, blurb: "" }, { year: 1947, title: "Independence", lat: 28.61, lon: 77.21, blurb: "" } ],
  },
  "culture.json": {
    states: [ { state: "KL", dances: ["Kathakali", "Mohiniyattam"], festivals: ["Onam"], cuisine: ["Sadya", "Appam"], crafts: ["Coir"], languagesSpoken: [{ name: "Malayalam", pct: 97 }], religionPct: { Hindu: 54.7, Muslim: 26.6, Christian: 18.4 } } ],
    languages: [ { name: "Hindi", family: "Indo-Aryan", speakersMn: 528, script: "Devanagari", color: "#e67e22" }, { name: "Malayalam", family: "Dravidian", speakersMn: 35, script: "Malayalam", color: "#16a085" }, { name: "Tamil", family: "Dravidian", speakersMn: 69, script: "Tamil", color: "#c0392b" } ],
    unescoIntangible: [ { name: "Kutiyattam", year: 2008, state: "KL" }, { name: "Yoga", year: 2016 } ],
  },
  "nature.json": {
    parks: [ { id: "jim-corbett", name: "Jim Corbett", kind: "tiger-reserve", lat: 29.53, lon: 78.77, areaKm2: 1318, flagship: ["Bengal tiger"] }, { id: "kaziranga", name: "Kaziranga", kind: "national-park", lat: 26.58, lon: 93.17, flagship: ["One-horned rhino"] }, { id: "sundarbans", name: "Sundarbans", kind: "biosphere", lat: 21.95, lon: 88.9 }, { id: "chilika", name: "Chilika Lake", kind: "ramsar", lat: 19.72, lon: 85.32 } ],
    peaks: [ { name: "Kangchenjunga", lat: 27.70, lon: 88.15, elevationM: 8586 }, { name: "Nanda Devi", lat: 30.37, lon: 79.97, elevationM: 7816 } ],
    passes: [ { name: "Khardung La", lat: 34.28, lon: 77.6, elevationM: 5359 } ],
  },
};
for (const [file, data] of Object.entries(stubs)) {
  const p = path.join(root, "data", file);
  if (fs.existsSync(p)) { console.log("exists, skipped:", file); continue; }
  fs.writeFileSync(p, JSON.stringify(data, null, 1));
  console.log("wrote stub:", file);
}
