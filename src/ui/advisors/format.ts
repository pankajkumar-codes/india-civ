// Number formatting helpers (Indian conventions where natural).
const NB = " "; // narrow no-break space

export function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Trim to `sig` significant-ish decimals: 1234.5 -> "1,235", 12.34 -> "12.3", 1.234 -> "1.23" */
export function num(v: number, maxDec?: number): string {
  if (!isFinite(v)) return "—";
  const a = Math.abs(v);
  const dec = maxDec ?? (a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : a === 0 ? 0 : 2);
  return v.toLocaleString("en-IN", { maximumFractionDigits: dec, minimumFractionDigits: 0 });
}

/** People / counts in lakh & crore. */
export function indian(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e7) return num(v / 1e7, a >= 1e9 ? 0 : a >= 1e8 ? 1 : 2) + NB + "cr";
  if (a >= 1e5) return num(v / 1e5, a >= 1e6 ? 1 : 2) + NB + "lakh";
  return num(v, 0);
}

/** Generic compact K/M/B. */
export function compact(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e9) return num(v / 1e9, 1) + "B";
  if (a >= 1e6) return num(v / 1e6, 1) + "M";
  if (a >= 1e4) return num(v / 1e3, 0) + "K";
  return num(v);
}

/** Value with unit, short form for chart labels. */
export function fmt(v: number | undefined | null, unit = ""): string {
  if (v == null || !isFinite(v)) return "—";
  const u = unit.trim();
  switch (u) {
    case "%": case "% of population": case "% of households": case "% of rural households": case "% of geographic area":
    case "% of reporting area": case "% of net sown area": case "% of under-5s": case "% of women 15-49": case "% of births":
    case "% of children 12-23 months":
      return num(v, Math.abs(v) >= 10 ? 1 : 1) + "%";
    case "USD bn": return "$" + num(v, v >= 100 ? 0 : 1) + NB + "bn";
    case "₹ lakh crore": return "₹" + num(v, 2) + NB + "lakh" + NB + "cr";
    case "₹ thousand": return "₹" + num(v * 1000, 0);
    case "₹ thousand crore": return "₹" + num(v, 0) + "K" + NB + "cr";
    case "₹/month": return "₹" + num(v, 0);
    case "persons": case "people": case "count:people": return indian(v);
    case "million": return num(v, v >= 100 ? 0 : 1) + NB + "mn";
    case "million tonnes": return num(v, 1) + NB + "Mt";
    case "million visits": return num(v, 1) + NB + "mn";
    case "million passengers": return num(v, 1) + NB + "mn";
    case "MW": return v >= 1000 ? num(v / 1000, 1) + NB + "GW" : num(v, 0) + NB + "MW";
    case "GW": return num(v, 1) + NB + "GW";
    case "km": return num(v, 0) + NB + "km";
    case "km²": return indianArea(v);
    case "persons/km²": return num(v, 0) + "/km²";
    case "kWh/yr": return num(v, 0) + NB + "kWh";
    case "count": return num(v, 0);
    case "years": return num(v, 1) + NB + "yrs";
    case "million ha": return num(v, 1) + NB + "Mha";
    case "zone (II–V)": return ["", "", "II", "III", "IV", "V"][Math.round(v)] || num(v);
    default: return num(v) + (u ? NB + shortUnit(u) : "");
  }
}

function indianArea(v: number): string {
  if (v >= 1e5) return num(v / 1e5, 2) + NB + "lakh km²";
  return num(v, 0) + NB + "km²";
}

export function shortUnit(u: string): string {
  return u
    .replace("females per 1000 males", "♀/1000♂")
    .replace("girls per 1000 boys", "girls/1000")
    .replace("per 1000 live births", "/1000 births")
    .replace("children per woman", "per woman")
    .replace("colleges per lakh (18-23)", "/lakh");
}

export const pct = (v: number, d = 1) => num(v, d) + "%";
