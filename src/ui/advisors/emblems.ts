// Original vector emblems for each advisor: a bronze-ringed medallion with a gold glyph.
const G = `fill="none" stroke="#ffe08a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"`;
const F = `fill="#e8c36a"`;

const glyphs: Record<string, string> = {
  // stacked coins beside a pair of scales
  economy: `<ellipse cx="17" cy="31" rx="7" ry="2.6" ${G}/><path d="M10 31v-4c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v4M10 27v-4c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v4" ${G}/><ellipse cx="17" cy="23" rx="7" ry="2.6" ${G}/>
    <path d="M32 14v20M27 34h10M26 18h12M26 18l-3 7h6zM38 18l-3 7h6z" ${G}/><circle cx="32" cy="13" r="1.6" ${F}/>`,
  // a hearth: house outline with a flame inside
  prosperity: `<path d="M11 23 24 12l13 11M14 21v15h20V21" ${G}/><path d="M24 34c-4 0-5.5-3-4.4-5.8.8-2 2.6-2.9 2.4-5.6 2.6 1.4 3.6 3.6 3.2 5.2 1-.6 1.6-1.6 1.6-2.6 1.6 1.6 2.2 3.2 2 4.6-.4 2.4-2.4 4.2-4.8 4.2z" ${F}/>`,
  // a dhow under sail on waves
  commerce: `<path d="M12 29h24l-4 5H16z" ${G}/><path d="M24 29V11M24 12c5 3 8 9 8 15H24" ${G}/><path d="M24 15c-3 3-5 7-6 12h6" ${G}/><path d="M9 38c3-2 5-2 8 0s5 2 8 0 5-2 8 0 4 2 6 0" ${G}/>`,
  // lightning bolt inside a gear
  energy: `<circle cx="24" cy="24" r="10.5" ${G}/><path d="M24 9.5v3M24 35.5v3M9.5 24h3M35.5 24h3M13.7 13.7l2.1 2.1M32.2 32.2l2.1 2.1M13.7 34.3l2.1-2.1M32.2 15.8l2.1-2.1" ${G}/><path d="M25.5 15 19 25.5h5L22.5 33 29 22.5h-5z" ${F}/>`,
  // three figures (a family) on a tally line
  people: `<circle cx="16" cy="17" r="3.4" ${G}/><circle cx="32" cy="17" r="3.4" ${G}/><circle cx="24" cy="22" r="2.8" ${G}/><path d="M10 33c0-5 2.7-8.5 6-8.5s6 3.5 6 8.5M26 33c0-5 2.7-8.5 6-8.5s6 3.5 6 8.5M19.5 33c0-3.5 2-6 4.5-6s4.5 2.5 4.5 6" ${G}/><path d="M9 37h30" ${G}/>`,
  // open palm-leaf manuscript with an oil lamp flame
  knowledge: `<path d="M9 18c5-2 10-2 15 1 5-3 10-3 15-1v15c-5-2-10-2-15 1-5-3-10-3-15-1z" ${G}/><path d="M24 19v15M13 22.5c2.5-.6 5-.4 7.5.6M13 26.5c2.5-.6 5-.4 7.5.6M27.5 23c2.5-1 5-1.2 7.5-.6M27.5 27c2.5-1 5-1.2 7.5-.6" ${G} stroke-width="1.4"/><path d="M24 9c-1.8 2-2 3.6-.9 4.8.8.8 2 .6 2.4-.4.5-1.2-.2-2.8-1.5-4.4z" ${F}/>`,
  // temple shikhara with a flag
  culture: `<path d="M24 9v5M24 9l5 2-5 2" ${G}/><path d="M18 36c0-10 2-17 6-22 4 5 6 12 6 22M14 36h20M11 39h26M21 21h6M20 27h8M19 32h10" ${G}/>`,
  // surveyor's compass over a field grid
  land: `<path d="M9 33l15-6 15 6M9 33l15 6 15-6M16.5 30l15 6M31.5 30l-15 6" ${G} stroke-width="1.6"/><circle cx="24" cy="18" r="8" ${G}/><path d="M24 11.5 26 18l-2 6.5-2-6.5z" ${F}/>`,
  // shield with crossed spears
  military: `<path d="M12 11 36 35M36 11 12 35" ${G}/><path d="M24 13c3 2 6.5 2.8 9.5 2.8 0 9-3.4 15.4-9.5 19.2-6.1-3.8-9.5-10.2-9.5-19.2 3 0 6.5-.8 9.5-2.8z" fill="#1d3050" stroke="#ffe08a" stroke-width="2.2" stroke-linejoin="round"/><path d="M24 19v10M19.5 24h9" ${G}/>`,
  // folded map with a compass rose
  explorer: `<path d="M9 14l9-3 12 3 9-3v23l-9 3-12-3-9 3z" ${G}/><path d="M18 11v23M30 14v23" ${G} stroke-width="1.4"/><path d="M24 18l1.6 4.4L30 24l-4.4 1.6L24 30l-1.6-4.4L18 24l4.4-1.6z" ${F}/>`,
};

let n = 0;
export function emblem(id: string, size = 48): string {
  const gid = `eg-${id}-${++n}`;
  return `<svg class="emb" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
    <defs><radialGradient id="${gid}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#2b4670"/><stop offset="1" stop-color="#0d1626"/></radialGradient></defs>
    <circle cx="24" cy="24" r="22.5" fill="url(#${gid})" stroke="#b08d57" stroke-width="2"/>
    <circle cx="24" cy="24" r="19.5" fill="none" stroke="#e8c36a" stroke-opacity=".35" stroke-width="0.8" stroke-dasharray="1.5 2"/>
    ${glyphs[id] ?? ""}</svg>`;
}
