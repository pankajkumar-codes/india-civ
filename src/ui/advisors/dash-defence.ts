// Defence: publicly listed establishments only.
import { esc, num } from "./format";
import { hbar, kpis, type BarRow } from "./charts";
import { card, indBars, note } from "./ui";
import { military, stateAt, stateName } from "./adata";
import type { MilitarySite } from "../../core/types";
import type { Dash } from "./registry";

const add = (root: HTMLElement, ...els: (HTMLElement | null)[]) => els.forEach((e) => e && root.appendChild(e));
const BR: Record<string, [string, string]> = {
  army: ["Army", "#6b6a3a"], navy: ["Navy", "#2f4f7a"], "air-force": ["Air Force", "#4d7fae"], joint: ["Joint / tri-service", "#8a5a2b"],
  "coast-guard": ["Coast Guard", "#b0562e"], paramilitary: ["Central armed police", "#6a5a44"], "defence-industry": ["Defence industry", "#5a5a5a"], research: ["Research (DRDO etc.)", "#7a5aa0"],
};
const KIND: Record<string, string> = {
  "national-hq": "National HQ", "command-hq": "Command HQ", "regional-hq": "Regional HQ", hq: "HQ", academy: "Academy", training: "Training",
  "air-base": "Air base", "naval-base": "Naval base", "naval-air-station": "Naval air station", "regimental-centre": "Regimental centre",
  psu: "Defence PSU", shipyard: "Shipyard", "ordnance-factory": "Ordnance factory", lab: "Laboratory", private: "Private industry", "test-range": "Test range",
};

function siteList(sites: MilitarySite[]): string {
  return `<ul class="sites">${sites.map((m) => {
    const st = stateAt(m.lon, m.lat);
    return `<li class="mk" tabindex="0" role="button" data-sk="military" data-sid="${esc(m.id)}" data-fly="${m.lon},${m.lat},60"${st ? ` data-hk="state" data-hid="${st}"` : ""} data-tip="${esc(m.blurb ?? m.name)}" aria-label="${esc(m.name)}">
      <i class="br" style="background:${BR[m.branch]?.[1] ?? "#777"}"></i><b>${esc(m.name)}</b><span>${esc(KIND[m.kind] ?? m.kind)}${st ? ` · ${esc(stateName(st))}` : ""}</span></li>`;
  }).join("")}</ul>`;
}

export const defence: Dash = (root) => {
  add(root, note(`<b>A note on what is shown.</b> Only establishments that are publicly listed by the Ministry of Defence, the services and their public-sector undertakings appear here — headquarters, academies, cantonments, shipyards and laboratories found on official websites and in open reference works. Locations are approximate city-level points. Nothing operational or sensitive is mapped, out of respect for those who serve.`, "respect"));
  const byBranch = new Map<string, MilitarySite[]>();
  for (const m of military) { const l = byBranch.get(m.branch) ?? []; l.push(m); byBranch.set(m.branch, l); }
  const cap = { source: "Ministry of Defence annual report, service & PSU websites (military.json)", vintage: "2024" };
  add(root, card({
    title: "The establishment at a glance", wide: true, cap,
    render: () => kpis([
      { label: "Public sites listed", value: num(military.length, 0) },
      { label: "Command & national HQs", value: num(military.filter((m) => /hq/.test(m.kind)).length, 0) },
      { label: "Academies & schools", value: num(military.filter((m) => m.kind === "academy" || m.kind === "training").length, 0) },
      { label: "Industry & research", value: num(military.filter((m) => m.branch === "defence-industry" || m.branch === "research").length, 0) },
    ]),
  }));
  const rows: BarRow[] = [...byBranch.entries()].sort((a, b) => b[1].length - a[1].length).map(([b, l]) => ({ label: BR[b]?.[0] ?? b, value: l.length, color: BR[b]?.[1], link: { tip: `${BR[b]?.[0] ?? b}: ${l.length} sites`, label: b } }));
  add(root, card({ title: "Sites by branch", sub: "Number of listed establishments", cap, render: () => hbar(rows, { title: "Sites by branch", fmt: (v) => num(v, 0), labelW: 140, rowH: 17 }) }));
  const cmd = military.filter((m) => /hq/.test(m.kind)).sort((a, b) => a.branch.localeCompare(b.branch) || a.name.localeCompare(b.name));
  const branches = [...new Set(cmd.map((m) => m.branch))];
  add(root, card({
    title: "Commands and headquarters", sub: "Grouped by service · click to visit on the map", wide: true, cap,
    render: () => branches.map((b) => `<h4 class="mini"><i class="sw" style="background:${BR[b]?.[1]}"></i>${esc(BR[b]?.[0] ?? b)} <em>${cmd.filter((m) => m.branch === b).length}</em></h4>${siteList(cmd.filter((m) => m.branch === b))}`).join(""),
  }));
  add(root, card({ title: "Academies and training schools", sub: "Where officers and cadets are made", wide: true, cap, render: () => siteList(military.filter((m) => m.kind === "academy" || m.kind === "training").sort((a, b) => a.name.localeCompare(b.name))) }));
  add(root, card({
    title: "Defence industry and research", sub: "Public-sector undertakings, shipyards, ordnance factories and laboratories", wide: true, cap, limit: 16,
    total: military.filter((m) => m.branch === "defence-industry" || m.branch === "research").length,
    render: (c) => { const l = military.filter((m) => m.branch === "defence-industry" || m.branch === "research").sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name)); return siteList(c.expanded ? l : l.slice(0, 16)); },
  }));
  add(root, indBars("cantonments_count", { title: "Cantonment boards by state", ref: false, color: "#6b6a3a" }), indBars("military_sites_count", { title: "Listed establishments by state", ref: false, color: "#2f4f7a" }));
};
