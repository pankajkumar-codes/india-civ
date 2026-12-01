// History mode: era timeline slider (-2600..2024), play animation, event ticker, active empires.
import { app, emit, on } from "../state";
import { history } from "../core/data";
import { projectLonLat } from "../core/geo";
import { fmtYear } from "../render/scene";
import { flyTo } from "../view";
import { $, esc } from "./hud";
import { select } from "./panel";
import { isPhone } from "./device";
import { makeOperable, activateOnKey } from "./a11y";

const Y0 = -2600, Y1 = 2024;
/** the timeline's first and last year */
export const YEAR_MIN = Y0, YEAR_MAX = Y1;
const SEG: [number, number, number, number][] = [[-2600, -500, 0, 260], [-500, 1000, 260, 560], [1000, 2024, 560, 1000]];
export const yearToPos = (y: number) => { for (const [a, b, p, q] of SEG) if (y <= b) return p + ((Math.max(a, y) - a) / (b - a)) * (q - p); return 1000; };
export const posToYear = (v: number) => { for (const [a, b, p, q] of SEG) if (v <= q) return Math.round(a + ((v - p) / (q - p)) * (b - a)); return Y1; };
const ERA_COLORS = ["#8a5a3a", "#b0703a", "#a08a2a", "#5a7a3a", "#3a6a7a", "#5a4a8a", "#8a3a5a", "#3a5a8a", "#7a6a3a"];

export function initHistory() {
  const tl = $("timeline"), evp = $("events");
  const eras = history.eras;
  tl.innerHTML = `<div class="tl-top"><button class="btn round" id="tlPlay" title="Play through time" aria-label="Play through time">▶</button><div class="tl-year" id="tlYear"></div><div class="tl-era" id="tlEra"></div>
    <button class="btn" id="tlBack" title="Back 25 years">−25</button><button class="btn" id="tlFwd" title="Forward 25 years">+25</button></div>
    <div class="tl-track"><div class="tl-eras">${eraBands()}</div><input type="range" id="tlSlider" min="0" max="1000" step="1" aria-label="Year"/>
    <div class="tl-ticks">${[-2500, -1500, -500, 0, 500, 1000, 1500, 1800, 2000].map((y) => `<span class="${[-1500, -500, 500, 1800].includes(y) ? "mn" : ""}" style="left:${yearToPos(y) / 10}%">${y < 0 ? -y + " BCE" : y}</span>`).join("")}</div></div>`;
  function eraBands() {
    if (!eras.length) return `<div style="flex:1;background:#5a4a3a">No era data</div>`;
    let h = "", cur = 0;
    eras.forEach((e, i) => {
      const a = Math.max(cur, yearToPos(Math.max(Y0, e.start))), b = yearToPos(Math.min(Y1, e.end)); if (b <= a) return;
      if (a > cur) h += `<div style="width:${(a - cur) / 10}%;background:#333"></div>`;
      // only label bands wide enough to hold their name; the rest keep a tooltip (no overlapping text)
      h += `<div style="width:${(b - a) / 10}%;background:${ERA_COLORS[i % ERA_COLORS.length]}" title="${esc(e.name)}" data-name="${esc(e.name)}">${esc(e.name)}</div>`; cur = b;
    });
    if (cur < 1000) h += `<div style="flex:1;background:#333"></div>`;
    return h;
  }
  evp.innerHTML = `<h4 role="button" tabindex="0" aria-expanded="false">Chronicle<span class="ev-tog" aria-hidden="true"></span></h4><div id="evList">${history.events.map((e, i) => `<div class="ev" data-i="${i}"><span class="y">${fmtYear(e.year)}</span> · <span class="t">${esc(e.title)}</span>${e.blurb ? `<div class="b">${esc(e.blurb)}</div>` : ""}</div>`).join("") || `<div class="ev near">No events catalogued.</div>`}</div><div id="empList"></div>`;
  // phones: the chronicle is a slim strip; tapping its title opens it as a sheet (with the realms list)
  const h4 = evp.querySelector("h4")!;
  makeOperable(evp, ".ev[data-i]"); activateOnKey(evp);
  const tog = () => { if (!isPhone()) return; const o = evp.classList.toggle("open"); h4.setAttribute("aria-expanded", String(o)); lastNear = -1; requestAnimationFrame(update); };
  h4.addEventListener("click", tog); h4.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tog(); } });
  const slider = $<HTMLInputElement>("tlSlider");
  slider.addEventListener("input", () => { app.yearTouched = true; app.year = posToYear(+slider.value); stop(); emit("year"); });
  $("tlBack").onclick = () => { stop(); app.yearTouched = true; app.year = Math.max(Y0, app.year - 25); emit("year"); };
  $("tlFwd").onclick = () => { stop(); app.yearTouched = true; app.year = Math.min(Y1, app.year + 25); emit("year"); };
  $("evList").addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>(".ev[data-i]"); if (!el) return;
    const ev = history.events[+el.dataset.i!]; stop(); if (isPhone()) evp.classList.remove("open"); app.yearTouched = true; app.year = ev.year; emit("year");
    if (ev.lat !== undefined && ev.lon !== undefined) { const [x, y] = projectLonLat(ev.lon, ev.lat); flyTo(x, y, Math.max(app.s, 0.6)); }
  });
  $("empList").addEventListener("click", (e) => { const el = (e.target as HTMLElement).closest<HTMLElement>(".emp[data-id]"); if (el) select({ kind: "empire", id: el.dataset.id! }); });

  let raf = 0, lastT = 0, pos = 0;
  const playBtn = $("tlPlay");
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; app.playing = false; playBtn.textContent = "▶"; playBtn.setAttribute("aria-label", "Play through time"); };
  const step = (t: number) => {
    const dt = Math.min(50, t - lastT); lastT = t; pos += dt * 0.022;
    if (pos >= 1000) { pos = 1000; app.year = Y1; emit("year"); stop(); return; }
    const y = posToYear(pos); if (y !== app.year) { app.year = y; emit("year"); }
    raf = requestAnimationFrame(step);
  };
  playBtn.onclick = () => {
    if (raf) { stop(); return; }
    if (app.year >= Y1 - 1 || !app.yearTouched) app.year = Y0;
    app.yearTouched = true;
    pos = yearToPos(app.year); lastT = performance.now(); app.playing = true; playBtn.textContent = "❚❚"; playBtn.setAttribute("aria-label", "Pause"); raf = requestAnimationFrame(step);
  };

  let lastNear = -1;
  const update = () => {
    const y = app.year;
    if (document.activeElement !== slider) slider.value = String(yearToPos(y));
    slider.setAttribute("aria-valuetext", fmtYear(y));
    $("tlYear").textContent = fmtYear(y);
    const era = eras.filter((e) => y >= e.start && y <= e.end).map((e) => e.name);
    $("tlEra").textContent = era.length ? era.join(" · ") : "";
    // events
    let nearest = -1, nd = 1e9;
    $("evList").querySelectorAll<HTMLElement>(".ev[data-i]").forEach((el) => {
      const ev = history.events[+el.dataset.i!]; const d = Math.abs(ev.year - y);
      el.classList.toggle("near", d <= 30); if (d < nd) { nd = d; nearest = +el.dataset.i!; }
    });
    if (nearest >= 0 && nearest !== lastNear) {
      lastNear = nearest; const el = $("evList").querySelector<HTMLElement>(`.ev[data-i="${nearest}"]`);
      if (el) { const list = $("evList"); list.scrollTop = el.offsetTop - list.clientHeight / 2 + el.clientHeight / 2; }
    }
    const act = history.empires.filter((e) => y >= e.start && y <= e.end);
    $("empList").innerHTML = `<div style="color:#e8c36a;font-family:Georgia,serif;margin-bottom:3px">Realms in ${fmtYear(y)}</div>` + (act.length ? act.map((e) => `<div class="emp" data-id="${esc(e.id)}"><i style="background:${e.color}"></i>${esc(e.name)}</div>`).join("") : `<div class="muted" style="color:#9a927e">No mapped realm.</div>`);
    makeOperable($("empList"), ".emp[data-id]");
  };
  on("year", update);
  // era names only where the band is wide enough to show them whole (tooltips keep the rest)
  const fitEras = () => tl.querySelectorAll<HTMLElement>(".tl-eras [data-name]").forEach((d) => { d.textContent = d.dataset.name!; if (d.scrollWidth > d.clientWidth + 1) d.textContent = ""; });
  window.addEventListener("resize", () => { if (!tl.hidden) fitEras(); });
  const modeSync = () => { const h = app.mode === "history"; tl.hidden = !h; evp.hidden = !h; document.getElementById("app")?.classList.toggle("hist", h); if (!h) stop(); else { lastNear = -1; requestAnimationFrame(() => { update(); fitEras(); }); } $("legend").hidden = h; };
  on("mode", modeSync);
  modeSync();
}
