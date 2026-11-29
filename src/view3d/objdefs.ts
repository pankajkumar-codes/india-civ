// Map-object prototype table (measured offline for lazy building).
import type { MB } from "./mb";
import * as P from "./models2";

type Builder = (b: MB) => void;
export const DEFS: Record<string, { build: Builder; lod: number; cast?: boolean; s?: number }> = {
  port: { build: P.pPort, lod: 900, cast: true }, airport: { build: P.pAirport, lod: 900 },
  coal: { build: P.pCoal, lod: 1100, cast: true }, nuclear: { build: P.pNuclear, lod: 1100, cast: true },
  hydro: { build: P.pHydro, lod: 1000, cast: true }, solar: { build: P.pSolar, lod: 900 }, wind: { build: P.pWindBase, lod: 900, cast: true },
  refinery: { build: P.pRefinery, lod: 900, cast: true }, spaceport: { build: P.pSpaceport, lod: 1000, cast: true },
  iit: { build: (b) => P.pCampus(b, true), lod: 450, s: 0.8 }, iim: { build: (b) => P.pCampus(b, false), lod: 450, s: 0.8 },
  mil: { build: (b) => P.pMilitary(b, "base"), lod: 320, s: 0.55 }, milAir: { build: (b) => P.pMilitary(b, "air"), lod: 380, s: 0.6 }, milNaval: { build: (b) => P.pMilitary(b, "naval"), lod: 380, s: 0.6 },
  tea: { build: P.pTea, lod: 600 }, coffee: { build: (b) => P.pPlantation(b, "coffee"), lod: 500 }, spices: { build: (b) => P.pPlantation(b, "spice"), lod: 500 },
  rubber: { build: (b) => P.pPlantation(b, "rubber"), lod: 500 }, mangoes: { build: (b) => P.pPlantation(b, "mango"), lod: 500 }, apples: { build: (b) => P.pPlantation(b, "apple"), lod: 500 },
  silk: { build: (b) => P.pPlantation(b, "silk"), lod: 450 },
  coal_mine: { build: (b) => P.pPit(b, "#4a4844", ["#2a2a2a", "#3a3836", "#24221f"], "#1c1b1a"), lod: 900, cast: true },
  iron: { build: (b) => P.pPit(b, "#8a4a32", ["#a24e30", "#8a3e28", "#b8653e"], "#7a3420"), lod: 900, cast: true },
  bauxite: { build: (b) => P.pPit(b, "#9a5a3c", ["#b06a44", "#9a5232", "#c27a50"], "#a8603a"), lod: 800, cast: true },
  metal_mine: { build: (b) => P.pPit(b, "#7a746a", ["#8a8478", "#6e695f", "#9a948a"]), lod: 700, cast: true },
  marble: { build: (b) => P.pPit(b, "#c8c4bc", ["#efede8", "#e2dfd8", "#f6f4f0"], "#f2f0ea"), lod: 700, cast: true },
  oil: { build: (b) => P.pOil(b, false), lod: 600 }, oilSea: { build: (b) => P.pOil(b, true), lod: 900, cast: true },
  gas: { build: (b) => P.pOil(b, false, true), lod: 600 }, gasSea: { build: (b) => P.pOil(b, true, true), lod: 900, cast: true },
  salt: { build: P.pSalt, lod: 600 }, fish: { build: P.pBoats, lod: 450 },
  cotton: { build: (b) => P.pField(b, ["#6a8a3a", "#7a9a44"], 0, false, "#f6f4ee"), lod: 450 },
  wheat: { build: (b) => P.pField(b, ["#d8b850", "#c9a640", "#e2c464"]), lod: 450 },
  rice: { build: (b) => P.pField(b, ["#6abf4a", "#5aae3e", "#7acc58"], 0, true), lod: 450 },
  sugarcane: { build: (b) => P.pField(b, ["#4f9a34", "#5aa83c"], 3), lod: 450 },
  jute: { build: (b) => P.pField(b, ["#3f8a2c", "#4a9634"], 4), lod: 450 },
  saffron: { build: (b) => P.pField(b, ["#7a5aa8", "#6a8a3a", "#8a6ab8"]), lod: 450 },
  diamonds: { build: (b) => P.pPit(b, "#6e6a62", ["#7e786c", "#5e5a52"]), lod: 600, cast: true },
  tiger: { build: (b) => P.pPark(b, "tiger"), lod: 520 }, rhino: { build: (b) => P.pPark(b, "rhino"), lod: 520 }, elephant: { build: (b) => P.pPark(b, "elephant"), lod: 520 },
  lion: { build: (b) => P.pPark(b, "lion"), lod: 520 }, deer: { build: (b) => P.pPark(b, "deer"), lod: 520 }, bird: { build: (b) => P.pPark(b, "bird", true), lod: 520 },
  forest: { build: (b) => P.pPark(b, "none"), lod: 520 },
  peak: { build: P.pPeak, lod: 700, cast: true }, pass: { build: P.pPass, lod: 500 },
  h_indus: { build: (b) => P.pHistoric(b, "indus"), lod: 320, s: 0.7 }, h_buddhist: { build: (b) => P.pHistoric(b, "buddhist"), lod: 320, s: 0.7 },
  h_cave: { build: (b) => P.pHistoric(b, "cave"), lod: 320, s: 0.7 }, h_temple: { build: (b) => P.pHistoric(b, "temple"), lod: 320, s: 0.7 },
  h_fort: { build: (b) => P.pHistoric(b, "fort"), lod: 320, s: 0.7 }, h_capital: { build: (b) => P.pHistoric(b, "capital"), lod: 320, s: 0.7 },
  h_battle: { build: (b) => P.pHistoric(b, "battle"), lod: 320, s: 0.7 }, h_port: { build: (b) => P.pHistoric(b, "port"), lod: 320, s: 0.7 },
  h_colonial: { build: (b) => P.pHistoric(b, "colonial"), lod: 320, s: 0.7 }, h_freedom: { build: (b) => P.pHistoric(b, "freedom"), lod: 320, s: 0.7 },
  h_vedic: { build: (b) => P.pHistoric(b, "battle"), lod: 320, s: 0.5 },
};

