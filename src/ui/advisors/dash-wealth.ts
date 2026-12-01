// Wealth and work: Treasury (economy), Hearths (prosperity), Trade (commerce), Power (energy & resources).
import { fmt, num, esc } from "./format";
import { hbar, stacked, legend, donut, dots, kpis, type BarRow } from "./charts";
import { card, indBars, indSwitch, multiples, indCap, stateLink, distLink, cityLink, note } from "./ui";
import {
  indById, bdById, rankInd, stateShort, stateName, cities, cityById, traffic, freight, resources, districts, NFHS_KEYS, NFHS_LABELS,
  NFHS_GOOD_HIGH, nfhsUnit, isApprox,
} from "./adata";
import type { Dash } from "./registry";

const add = (root: HTMLElement, ...els: (HTMLElement | null)[]) => els.forEach((e) => e && root.appendChild(e));

export const SECTOR_COLORS = ["#6f8f3a", "#a0612a", "#2f5d8a"];
export const POWER_COLORS = ["#4a4038", "#d08a3a", "#7d5aa6", "#3b7fa8", "#e0ae2e", "#5fa596", "#93a84a"];

// ----------------------------------------------------------------- Economy
export const economy: Dash = (root) => {
  const share = indById.get("gdp_share_pct");
  const m = share?.description.match(/India's nominal GDP[^₹]*₹\s*([\d.]+)\s*lakh cr/);
  const natLakhCr = m ? parseFloat(m[1]) : NaN;
  const rate = parseFloat(indById.get("gsdp_usd_bn")?.description.match(/₹\s*([\d.]+)\s*\/\s*USD/)?.[1] ?? "84.58");
  const natUsdTn = (natLakhCr * 1e12) / rate / 1e12;
  const gs = rankInd("gsdp_usd_bn");
  const top5 = rankInd("gdp_share_pct").slice(0, 5).reduce((a, b) => a + b.v, 0);
  const metros = cities.filter((c) => c.counts?.gold && c.tier <= 2).sort((a, b) => (b.counts?.gold ?? 0) - (a.counts?.gold ?? 0));
  const top = gs[0];
  const kp = card({
    title: "The Treasury at a glance", wide: true,
    cap: [indCap(share, "India's GDP from the note on the share indicator"), { source: "City economy estimates: RBI state GSDP × Census 2011 population share of the city's district(s)", vintage: "2023-24", approx: true }],
    render: () => kpis([
      { label: `India's GDP, ${share?.vintage ?? ""}`, value: isFinite(natLakhCr) ? `₹${num(natLakhCr, 1)} lakh cr` : "—", sub: isFinite(natUsdTn) ? `≈ $${num(natUsdTn, 2)} trillion` : undefined },
      { label: "Largest state economy", value: top ? stateShort(top.id) : "—", sub: top ? fmt(top.v, "USD bn") : undefined, link: top ? stateLink(top.id) : undefined },
      { label: "Top-5 states' share", value: `${num(top5, 0)}%`, sub: "of all-state GSDP" },
      { label: "Million-plus cities, economy est.", value: String(metros.length), sub: `₹${num(metros.reduce((a, c) => a + (c.counts?.gold ?? 0), 0) / 1e5, 1)} lakh cr combined (est.)` },
    ]),
  });
  const usd = indById.get("gsdp_usd_bn"), inr = indById.get("gsdp_lakh_cr");
  const gsdp = card({
    title: "State economies (GSDP)", limit: 12, total: gs.length,
    controls: [{ id: "cur", value: "usd", options: [["usd", "US $ bn"], ["inr", "₹ lakh cr"]] }],
    sub: (c) => (c.v.cur === "usd" ? "Nominal GSDP, US dollars (billions)" : "Nominal GSDP, ₹ lakh crore"),
    lens: (c) => (c.v.cur === "usd" ? "ind:gsdp_usd_bn" : "ind:gsdp_lakh_cr"),
    cap: (c) => indCap(c.v.cur === "usd" ? usd : inr),
    render: (c) => {
      const id = c.v.cur === "usd" ? "gsdp_usd_bn" : "gsdp_lakh_cr", i = indById.get(id)!;
      const rows = rankInd(id);
      const shown = c.expanded ? rows : rows.slice(0, 12);
      const f = (v: number) => fmt(v, i.unit);
      return hbar(shown.map((r) => ({ label: stateShort(r.id), value: r.v, link: stateLink(r.id, { tip: `${stateName(r.id)}: ${f(r.v)} · ${num(share?.values[r.id] ?? NaN, 1)}% of India` }) })), { title: i.label, fmt: f, rank: true });
    },
  });
  const bd = bdById.get("gva_sector_share");
  let sectors: HTMLElement | null = null;
  if (bd) {
    const order = gs.map((r) => r.id).filter((id) => bd.values[id]);
    for (const id of Object.keys(bd.values)) if (id !== "IN" && !order.includes(id)) order.push(id);
    sectors = card({
      title: "What each economy is made of", sub: "Share of gross value added by sector · states in order of GSDP", limit: 12, total: order.length,
      controls: [{ id: "sort", value: "gsdp", options: [["gsdp", "By size"], ["agri", "Most farm"], ["serv", "Most services"]] }],
      cap: { source: bd.source, vintage: bd.vintage, approx: isApprox({ description: bd.source + bd.vintage }) },
      render: (c) => {
        let ids = [...order];
        if (c.v.sort === "agri") ids.sort((a, b) => bd.values[b][0] - bd.values[a][0]);
        if (c.v.sort === "serv") ids.sort((a, b) => bd.values[b][2] - bd.values[a][2]);
        if (!c.expanded) ids = ids.slice(0, 12);
        const nat = bd.values.IN;
        const d = nat ? donut(bd.categories.map((cat, k) => ({ label: cat, value: nat[k], color: SECTOR_COLORS[k] })), { title: "India by sector", center: "India", sub: "GVA mix", fmt: (v) => v + "%", size: 128 }) : "";
        return d + stacked(ids.map((id) => ({ label: stateShort(id), values: bd.values[id], link: stateLink(id) })), bd.categories, SECTOR_COLORS,
          { title: bd.label, unit: "%", normalize: true, fmt: (v) => num(v, 0) + "%" }) + legend(bd.categories, SECTOR_COLORS);
      },
    });
  }
  const metroCard = card({
    title: "Largest city economies (estimate)", sub: "State GSDP 2023-24 × the city district(s)' share of state population (Census 2011), ₹ lakh crore. Assumes state-average output per person.", limit: 12, total: metros.length,
    cap: { source: "RBI Handbook of Statistics on Indian States (GSDP); Census 2011 district population", vintage: "2023-24 / 2011", approx: true },
    render: (c) => hbar((c.expanded ? metros : metros.slice(0, 12)).map((ct) => ({ label: ct.name, value: (ct.counts?.gold ?? 0) / 1e5, link: cityLink(ct.id, ct.name) })), { title: "City economy (est.)", fmt: (v) => "₹" + num(v, 2) + " lakh cr", rank: true }),
  });
  add(root, kp, gsdp, sectors, metroCard,
    indBars("nsdp_per_capita", { title: "Income per person (NSDP per capita)" }),
    multiples(["merch_exports_usd_bn", "fdi_equity_usd_bn", "gst_collection_k_cr", "startups_dpiit"], { title: "Engines of growth", sub: "Top states on four trade and enterprise measures", top: 6 }));
};

// ----------------------------------------------------------------- Prosperity & housing
export const prosperity: Dash = (root) => {
  const ul = indById.get("unemployment_rate"), fl = indById.get("female_lfpr");
  const flRows = rankInd("female_lfpr");
  const work = ul && fl ? card({
    title: "Jobs: who is looking, who is working", sub: "Unemployment rate vs women's labour-force participation (%, ages 15+) · sorted by women's participation",
    cap: [indCap(ul), indCap(fl)], lens: (c) => (c.v.m === "u" ? "ind:unemployment_rate" : "ind:female_lfpr"),
    controls: [{ id: "m", value: "f", options: [["f", "Map women's LFPR"], ["u", "Map unemployment"]] }],
    render: () => dots(flRows.map((r) => ({ label: stateShort(r.id), a: ul.values[r.id], b: r.v, link: stateLink(r.id) })),
      { title: "Unemployment and female LFPR", aLabel: "Unemployment rate", bLabel: "Women in the labour force", split: true, fmt: (v) => num(v, 0) + "%" }),
  }) : null;
  const ru = indById.get("mpce_rural"), ur = indById.get("mpce_urban");
  const mp = ru && ur ? card({
    title: "Monthly spending per person: village vs town", sub: "Average MPCE, ₹ per month · the bar shows the rural–urban gap",
    cap: [indCap(ru), indCap(ur)], limit: 14, total: Object.keys(ur.values).length,
    controls: [{ id: "s", value: "u", options: [["u", "By urban"], ["g", "By gap"]] }],
    lens: (c) => (c.v.s === "u" ? "ind:mpce_urban" : "ind:mpce_rural"),
    render: (c) => {
      let ids = Object.keys(ur.values).filter((k) => k !== "IN" && ru.values[k] != null);
      ids.sort((a, b) => (c.v.s === "g" ? (ur.values[b] - ru.values[b]) - (ur.values[a] - ru.values[a]) : ur.values[b] - ur.values[a]));
      if (!c.expanded) ids = ids.slice(0, 14);
      return dots(ids.map((id) => ({ label: stateShort(id), a: ru.values[id], b: ur.values[id], link: stateLink(id) })),
        { title: "MPCE rural vs urban", aLabel: "Rural", bLabel: "Urban", dumbbell: true, min: 2000, max: 14000, fmt: (v) => "₹" + num(v / 1000, 1) + "K" });
    },
  }) : null;
  // left behind
  const keys = NFHS_KEYS.filter((k) => !k.startsWith("sex_ratio"));
  const behind = card({
    title: "Who is being left behind", sub: "The 10 districts faring worst on the chosen NFHS-5 measure · click to visit", wide: true,
    controls: [{ id: "k", kind: "select", label: "Measure", value: keys.includes("stunted_u5_pct") ? "stunted_u5_pct" : keys[0], options: keys.map((k) => [k, NFHS_LABELS[k] ?? k]) }],
    lens: (c) => "dist:nfhs:" + c.v.k,
    cap: { source: "NFHS-5 district fact sheets (MoHFW / IIPS)", vintage: "2019-21", note: "districts formed after the survey are not covered" },
    render: (c) => {
      const k = c.v.k, good = NFHS_GOOD_HIGH[k] ?? true;
      const rows = districts.filter((d) => d.nfhs5 && typeof d.nfhs5[k] === "number").sort((a, b) => (good ? a.nfhs5![k] - b.nfhs5![k] : b.nfhs5![k] - a.nfhs5![k])).slice(0, 10);
      const all = districts.map((d) => d.nfhs5?.[k]).filter((v): v is number => typeof v === "number").sort((a, b) => a - b);
      const med = all[Math.floor(all.length / 2)];
      const u = nfhsUnit(k);
      return hbar(rows.map((d) => ({ label: `${d.name}, ${d.state}`, value: d.nfhs5![k], link: { ...distLink(d.id, d.name), tip: `${d.name} (${stateName(d.state)}): ${fmt(d.nfhs5![k], u)}` } })),
        { title: NFHS_LABELS[k] ?? k, fmt: (v) => fmt(v, u), rank: true, labelW: 150, max: u === "%" ? 100 : undefined, color: "#a8402e", ref: med != null ? { value: med, label: `median district ${fmt(med, u)}` } : undefined }) +
        `<p class="hint">${good ? "Lowest" : "Highest"} values shown; ${esc(String(all.length))} districts have data.</p>`;
    },
  });
  add(root, indBars("mpi_headcount_pct", { title: "Multidimensional poverty", limit: 12 }), work, mp,
    indSwitch(["clean_cooking_fuel_pct", "women_bank_account_pct", "rural_tap_water_pct"], { title: "Basics at home", labels: ["Clean fuel", "Women's bank a/c", "Rural tap water"] }),
    behind);
};

// ----------------------------------------------------------------- Commerce
function routeFly(ids: string[]): [number, number, number] | undefined {
  const cs = ids.map((id) => cityById.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
  if (!cs.length) return undefined;
  const lons = cs.map((c) => c.lon), lats = cs.map((c) => c.lat);
  const lo0 = Math.min(...lons), lo1 = Math.max(...lons), la0 = Math.min(...lats), la1 = Math.max(...lats);
  const km = Math.max((lo1 - lo0) * 103, (la1 - la0) * 111, 150) * 1.4;
  return [(lo0 + lo1) / 2, (la0 + la1) / 2, Math.round(km)];
}
const FLOW_LABEL: Record<string, string> = { "rail-dfc": "Freight corridor", rail: "Rail flow", road: "Highway", waterway: "Waterway", coastal: "Coastal shipping" };

export const commerce: Dash = (root) => {
  const ports = traffic.filter((t) => t.kind === "port").sort((a, b) => b.value - a.value);
  const airs = traffic.filter((t) => t.kind === "airport").sort((a, b) => b.value - a.value);
  const tot = (xs: typeof ports) => xs.reduce((a, b) => a + b.value, 0);
  const kp = card({
    title: "The bazaar at a glance", wide: true,
    cap: [{ source: "Indian Ports Association & maritime boards; AAI traffic statistics", vintage: "FY2023-24", approx: true }],
    render: () => kpis([
      { label: "Cargo at listed ports", value: `${num(tot(ports), 0)} Mt`, sub: `${ports.length} ports` },
      { label: "Passengers at listed airports", value: `${num(tot(airs), 0)} mn`, sub: `${airs.length} airports` },
      { label: "Freight arteries", value: String(freight.length), sub: "corridors, flows & waterways" },
    ]),
  });
  const tcard = (title: string, xs: typeof ports, unitShort: string) => card({
    title, sub: `${xs[0]?.unit ?? ""} · click a bar to fly there`, limit: 12, total: xs.length,
    cap: { source: xs[0]?.vintage ?? "", approx: /approx/i.test(xs[0]?.vintage ?? "") },
    render: (c) => hbar((c.expanded ? xs : xs.slice(0, 12)).map((t) => ({ label: t.kind === "airport" ? t.name.replace(/\s*\(.*\)\s*/, " ").trim() : t.name, value: t.value, link: { fly: [t.lon, t.lat, 120], tip: `${t.name}: ${num(t.value, 1)} ${t.unit}`, label: t.name } })),
      { title, fmt: (v) => num(v, v >= 10 ? 0 : 1) + " " + unitShort, rank: true, labelW: 168 }),
  });
  const flows = card({
    title: "Arteries of trade", sub: "Hover to light up the cities along a route; click to frame it on the map", wide: true,
    cap: { source: "Commerce layer (commerce.json): DFCCIL, Ministry of Coal, IWAI, Sagarmala", vintage: "2023-24" },
    render: () => `<ul class="flows">${freight.map((f) => {
      const fly = routeFly(f.cities);
      const names = f.cities.map((id) => cityById.get(id)?.name ?? id);
      return `<li class="mk" tabindex="0" role="button" data-hk="city" data-hid="${esc(f.cities.join(" "))}"${fly ? ` data-fly="${fly.join(",")}"` : ""} aria-label="${esc(f.name)}">
        <span class="fk fk-${f.kind}">${esc(FLOW_LABEL[f.kind] ?? f.kind)}</span><b>${esc(f.name)}</b>
        <span class="route">${esc(names[0])} → ${esc(names[names.length - 1])} <em>· ${names.length} stops</em></span>${f.volume ? `<span class="vol">${esc(f.volume)}</span>` : ""}</li>`;
    }).join("")}</ul>`,
  });
  add(root, kp, tcard("Busiest seaports", ports, "Mt"), tcard("Busiest airports", airs, "mn"), flows,
    indSwitch(["national_highway_km", "rail_route_km", "port_cargo_mt"], { title: "Roads, rails and harbours by state", labels: ["Nat. highways", "Rail route-km", "Port cargo"] }));
};

// ----------------------------------------------------------------- Energy & resources
export const energy: Dash = (root) => {
  const bd = bdById.get("installed_capacity_by_source");
  if (bd) {
    const nat = bd.values.IN;
    const totalGW = nat ? nat.reduce((a, b) => a + b, 0) : 0;
    const re = nat ? nat[3] + nat[4] + nat[5] + nat[6] : 0;
    const cap = { source: bd.source, vintage: bd.vintage, approx: bd.provenance !== "fetched" };
    add(root, card({
      title: "India's power fleet", sub: "Installed generating capacity by source, GW", cap,
      render: () => (nat ? kpis([
        { label: "Total installed", value: `${num(totalGW, 0)} GW` },
        { label: "Renewables incl. large hydro", value: `${num((re / totalGW) * 100, 0)}%`, sub: `${num(re, 0)} GW` },
        { label: "Coal & lignite", value: `${num((nat[0] / totalGW) * 100, 0)}%`, sub: `${num(nat[0], 0)} GW` },
      ]) + donut(bd.categories.map((c, k) => ({ label: c, value: nat[k], color: POWER_COLORS[k] })), { title: "Capacity by source", center: `${num(totalGW, 0)}`, sub: "GW", fmt: (v) => num(v, 1) + " GW", size: 140 }) : "<p>No national data.</p>"),
    }));
    const ids = Object.keys(bd.values).filter((k) => k !== "IN").sort((a, b) => bd.values[b].reduce((x, y) => x + y, 0) - bd.values[a].reduce((x, y) => x + y, 0));
    add(root, card({
      title: "Where the power plants stand", sub: "Installed capacity located in each state, GW, by source", limit: 12, total: ids.length, cap,
      controls: [{ id: "n", value: "abs", options: [["abs", "GW"], ["pct", "Mix %"]] }],
      lens: "ind:installed_capacity_mw",
      render: (c) => stacked((c.expanded ? ids : ids.slice(0, 12)).map((id) => ({ label: stateShort(id), values: bd.values[id], link: stateLink(id) })), bd.categories, POWER_COLORS,
        { title: bd.label, unit: "GW", normalize: c.v.n === "pct", fmt: (v) => num(v, v >= 10 ? 0 : 1) + " GW" }) + legend(bd.categories, POWER_COLORS),
    }));
  }
  add(root,
    indSwitch(["solar_capacity_mw", "wind_capacity_mw"], { title: "Sun and wind leaders", labels: ["Solar", "Wind"] }),
    indBars("per_capita_electricity_kwh", { title: "Electricity used per person" }),
    indBars("coal_production_mt", { title: "Coal mined by state", color: "#4a4038" }));
  const counts = new Map<string, string[]>();
  for (const r of resources) { const l = counts.get(r.kind) ?? []; l.push(r.label ?? r.id); counts.set(r.kind, l); }
  const rows: BarRow[] = [...counts.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, l]) => ({
    label: k[0].toUpperCase() + k.slice(1), value: l.length, link: { tip: `${k}: ${l.slice(0, 8).join(", ")}${l.length > 8 ? "…" : ""}`, label: k },
  }));
  add(root, card({
    title: "Strategic resources on the map", sub: "Number of resource sites marked on the indiaciv map, by kind",
    cap: { source: "indiaciv resources layer (resources.json), from GSI / Ministry of Mines & agriculture statistics", vintage: "2023" },
    render: () => hbar(rows, { title: "Resources by kind", fmt: (v) => num(v, 0), labelW: 90, rowH: 16 }),
  }));
  add(root, note("Capacity is counted where the plants stand, not where the power is consumed.", "small"));
};
