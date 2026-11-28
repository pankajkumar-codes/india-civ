// Share: copy a link to this exact view, or render the map to a PNG (shown in a dialog so it can be
// right-click-saved even where downloads are blocked, e.g. inside a sandboxed artifact frame).
import { app } from "../state";
import { lensById } from "../render/lens";
import { $, esc } from "./hud";
import { toast } from "./view3dctl";

let shot = "";
function picture(): string {
  const cv = document.getElementById("map") as HTMLCanvasElement;
  if (app.view3d) { const c3 = document.querySelector<HTMLCanvasElement>("#view3d canvas"); if (c3) try { return c3.toDataURL("image/png"); } catch { /* preserveDrawingBuffer off */ } }
  const out = document.createElement("canvas"); const bar = Math.round(34 * app.dpr);
  out.width = cv.width; out.height = cv.height + bar;
  const g = out.getContext("2d")!;
  g.drawImage(cv, 0, 0);
  // vignette is CSS-only on screen; re-create it in the picture
  const w = cv.width, h = cv.height, gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.6);
  gr.addColorStop(0, "rgba(40,25,10,0)"); gr.addColorStop(1, "rgba(30,18,6,0.42)"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "#111d33"; g.fillRect(0, h, w, bar);
  g.fillStyle = "#e8c36a"; g.font = `bold ${15 * app.dpr}px Georgia, serif`; g.textBaseline = "middle";
  const lens = app.mode === "history" ? `History · ${app.year < 0 ? -app.year + " BCE" : app.year + " CE"}` : lensById(app.lens).name;
  g.fillText("INDIA CIV", 12 * app.dpr, h + bar / 2);
  g.fillStyle = "#f3ead6"; g.font = `${12.5 * app.dpr}px system-ui, sans-serif`;
  g.fillText(`${lens}  ·  data: Census 2011, NFHS-5, MoSPI & others  ·  © OpenStreetMap contributors`, 110 * app.dpr, h + bar / 2);
  return out.toDataURL("image/png");
}
async function copyLink() {
  const url = location.href;
  try { await navigator.clipboard.writeText(url); toast("Link copied — it reopens this exact view."); }
  catch {
    const inp = $<HTMLInputElement>("shareUrl"); inp.focus(); inp.select();
    try { document.execCommand("copy"); toast("Link copied."); } catch { toast("Select the link and copy it."); }
  }
}
function render() {
  const m = $("share");
  m.innerHTML = `<div class="mbox share-box" role="dialog" aria-modal="true" aria-label="Share this view"><div class="mh">Share this view<button class="btn round x" aria-label="Close">✕</button></div><div class="mb">
    <label class="sh-l">Link to this view</label>
    <div class="sh-row"><input id="shareUrl" readonly value="${esc(location.href)}" aria-label="Link to this view"><button class="pbtn" id="shCopy">Copy link</button></div>
    <label class="sh-l">Picture</label>
    <div class="sh-row"><button class="pbtn" id="shSnap">${shot ? "Retake picture" : "Make a picture of the map"}</button>${shot ? `<a class="pbtn" id="shDl" href="${shot}" download="india-civ-${Date.now().toString(36)}.png">Download PNG</a>` : ""}</div>
    ${shot ? `<p class="muted small">If the download is blocked here, right-click (or long-press) the image and choose “Save image”.</p><img class="sh-img" src="${shot}" alt="Picture of the current map view">` : ""}
  </div></div>`;
}
export function initShare() {
  const m = $("share");
  $("btnShare").onclick = () => { shot = ""; m.hidden = false; render(); };
  m.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === m || t.closest(".x")) { m.hidden = true; return; }
    if (t.closest("#shCopy")) { void copyLink(); return; }
    if (t.closest("#shSnap")) { app.dirty = true; requestAnimationFrame(() => requestAnimationFrame(() => { shot = picture(); render(); })); }
  });
}
