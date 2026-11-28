// Advisor roster (original titles drawn from the old Arthashastra-style court offices).
import type { AdvisorHooks } from "./index";

export interface Env { hooks: AdvisorHooks }
export type Dash = (root: HTMLElement, env: Env) => void;

export interface AdvisorMeta { id: string; group: string; title: string; office: string; domain: string; blurb: string; aliases: string[] }
export const GROUPS = ["Wealth and work", "People and land", "Defence", "Your own questions"];
export const ADVISORS: AdvisorMeta[] = [
  { id: "economy", group: GROUPS[0], title: "Keeper of the Treasury", office: "Sannidhātā", domain: "Economy", blurb: "Counts the realm's output: state economies, sectors, metros and investment.", aliases: ["treasurer", "economy", "treasury"] },
  { id: "prosperity", group: GROUPS[0], title: "Warden of Hearths", office: "Grihapāla", domain: "Prosperity & Housing", blurb: "Walks the lanes: poverty, jobs, household spending and who is left behind.", aliases: ["steward", "hearth", "prosperity", "housing"] },
  { id: "commerce", group: GROUPS[0], title: "Superintendent of Trade", office: "Panyādhyaksha", domain: "Commerce", blurb: "Watches the harbours, airports and freight arteries that carry the trade.", aliases: ["trade", "commerce", "master-of-trade"] },
  { id: "energy", group: GROUPS[0], title: "Master of Mines and Fire", office: "Ākarādhyaksha", domain: "Energy & Resources", blurb: "Tends the power fleet, sun and wind farms, coal seams and mineral wealth.", aliases: ["power", "energy", "resources"] },
  { id: "people", group: GROUPS[1], title: "Collector of the Rolls", office: "Samāhartā", domain: "People", blurb: "Keeps the count: population, growth, density, fertility and the languages spoken.", aliases: ["census", "people", "population"] },
  { id: "knowledge", group: GROUPS[1], title: "Royal Preceptor", office: "Āchārya", domain: "Knowledge", blurb: "Measures learning: literacy, colleges, enrolment and the great institutes.", aliases: ["scholar", "knowledge", "education"] },
  { id: "culture", group: GROUPS[1], title: "Guardian of Heritage", office: "Dharmādhyaksha", domain: "Culture & Wellbeing", blurb: "Minds the wonders, faiths and pilgrims — and the health and safety of the people.", aliases: ["wonders", "culture", "health", "hazards"] },
  { id: "land", group: GROUPS[1], title: "Surveyor of Fields", office: "Sītādhyaksha", domain: "Land", blurb: "Reads the ground: forests, farmland, irrigation, terrain and wild reserves.", aliases: ["surveyor", "land"] },
  { id: "military", group: GROUPS[2], title: "Commander of the Realm", office: "Senāpati", domain: "Defence", blurb: "Lists the publicly known commands, academies, cantonments and defence works.", aliases: ["general", "military", "defence", "defense"] },
  { id: "explorer", group: GROUPS[3], title: "Map-maker", office: "Chitrakāra", domain: "Explorer", blurb: "Your own questions: pick any measure for states, districts or cities and chart it.", aliases: ["cartographer", "explorer"] },
];
export function resolveAdvisor(id?: string): AdvisorMeta | undefined {
  if (!id) return undefined;
  const k = id.toLowerCase();
  return ADVISORS.find((a) => a.id === k || a.aliases.includes(k));
}
