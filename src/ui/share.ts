// Share: copy a link to this exact view, or render the map to a PNG (shown in a dialog so it can be
// right-click-saved even where downloads are blocked, e.g. inside a sandboxed artifact frame).
import { app } from "../state";
import { lensById } from "../render/lens";
import { $, esc } from "./hud";
import { toast } from "./view3dctl";
import { readHash, hashAdvisor } from "./hash";
import { dialogFocus } from "./a11y";

let shot = "";
function picture(): string {
  let cv = document.getElementById("map") as HTMLCanvasElement;
  const c3 = app.view3d ? document.querySelector<HTMLCanvasElement>("#view3d canvas") : null;
  if (c3 && c3.width && c3.height) cv = c3; // the 3D canvas is drawn into the 2D picture (with the caption bar)
  const out = document.createElement("canvas"); const bar = Math.round(34 * app.dpr);
  out.width = cv.width; out.height = cv.height + bar;
  const g = out.getContext("2d")!;
  try { g.drawImage(cv, 0, 0); } catch { /* tainted / lost context: caption only */ }
  // vignette is CSS-only on screen; re-create it in the picture
  const w = cv.width, h = cv.height, gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.6);
  gr.addColorStop(0, "rgba(40,25,10,0)"); gr.addColorStop(1, "rgba(30,18,6,0.42)"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "#111d33"; g.fillRect(0, h, w, bar);
  g.fillStyle = "#e8c36a"; g.font = `bold ${15 * app.dpr}px Georgia, serif`; g.textBaseline = "middle";
  const lens = app.mode === "history" ? `History · ${app.year < 0 ? -app.year + " BCE" : app.year + " CE"}` : lensById(app.lens).name;
  g.fillText("indiaciv", 12 * app.dpr, h + bar / 2);
  g.fillStyle = "#f3ead6"; g.font = `${12.5 * app.dpr}px system-ui, sans-serif`;
  g.fillText(`${lens}  ·  data: Census 2011, NFHS-5, MoSPI & others  ·  © OpenStreetMap contributors`, 110 * app.dpr, h + bar / 2);
  return out.toDataURL("image/png");
}
// Single-file (artifact) build: downloads are blocked and the page usually runs inside a sandboxed frame whose
// address is not the one people see, so it shares a "view code" (the URL hash) instead of a full link.
const ARTIFACT = import.meta.env.MODE !== "web";
const framed = (() => { try { return window.top !== window.self; } catch { return true; } })();
const codeOnly = ARTIFACT && framed;
const viewCode = () => location.hash || "#x=" + app.cx.toFixed(1) + "&y=" + app.cy.toFixed(1) + "&z=" + app.s.toFixed(4);
const shareText = () => (codeOnly ? viewCode() : location.href);

async function copyText(text: string, okMsg: string) {
  try { await navigator.clipboard.writeText(text); toast(okMsg); }
  catch {
    const inp = $<HTMLInputElement>("shareUrl"); inp.focus(); inp.select();
    try { if (!document.execCommand("copy")) throw 0; toast(okMsg); } catch { toast("Copying is blocked here: select the text and copy it."); }
  }
}
function copyLink() {
  return copyText(shareText(), codeOnly ? "View code copied: paste it into Share → “Go to view” to reopen this exact view." : "Link copied — it reopens this exact view.");
}
/** apply a pasted view code or link (anything after "#") */
function goToCode() {
  const raw = $<HTMLInputElement>("shareUrl").value.trim(); const i = raw.indexOf("#"); const code = i >= 0 ? raw.slice(i + 1) : raw;
  if (!/(^|&)(x|lens|sel|mode|adv)=/.test(code)) { toast("That does not look like a view code (it starts with #x=…)."); return; }
  history.replaceState(null, "", "#" + code); $("share").hidden = true;
  readHash();
  const adv = hashAdvisor(); if (adv !== null) window.dispatchEvent(new CustomEvent("open-advisor", { detail: adv }));
}
async function copyImage() {
  try {
    if (!shot || typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) throw new Error("unsupported");
    const blob = await (await fetch(shot)).blob();
    await navigator.clipboard.write([new ClipboardItem({ [blob.type || "image/png"]: blob })]);
    toast("Picture copied to the clipboard.");
  } catch { toast("Copying pictures is blocked here: right-click (or long-press) the picture and choose “Copy image” or “Save image”."); }
}
function render() {
  const m = $("share"), f = document.activeElement as HTMLElement | null;
  const back = f && m.contains(f) && f.id ? f.id : ""; // keep keyboard focus on the same control after a rebuild
  const dl = !ARTIFACT && shot ? `<a class="pbtn" id="shDl" href="${shot}" download="india-civ-${Date.now().toString(36)}.png">Download PNG</a>` : "";
  m.innerHTML = `<div class="mbox share-box" role="dialog" aria-modal="true" aria-label="Share this view"><div class="mh">Share this view<button class="btn round x" aria-label="Close">✕</button></div><div class="mb">
    <label class="sh-l" for="shareUrl">${codeOnly ? "View code for this view" : "Link to this view"}</label>
    <div class="sh-row"><input id="shareUrl" ${codeOnly ? "" : "readonly"} value="${esc(shareText())}" aria-label="${codeOnly ? "View code" : "Link to this view"}" spellcheck="false"><button class="pbtn" id="shCopy">${codeOnly ? "Copy code" : "Copy link"}</button>${codeOnly ? `<button class="pbtn" id="shGo" title="Paste a view code into the box, then press Go">Go to view</button>` : ""}</div>
    ${codeOnly ? `<p class="muted small">This copy of the map runs inside a sandboxed frame, so it can't make a normal link. The code stores the camera, lens, selection and open advisor: paste one here and press “Go to view”, or add it to the end of the map's own address.</p>` : ""}
    <label class="sh-l">Picture</label>
    <div class="sh-row"><button class="pbtn" id="shSnap">${shot ? "Retake picture" : "Make a picture of the map"}</button>${shot ? `<button class="pbtn" id="shCopyImg">Copy image</button>` : ""}${dl}</div>
    ${shot ? `<p class="muted small">${ARTIFACT ? "Downloads are blocked in this copy: use “Copy image”, or right-click (or long-press) the picture and choose “Save image”." : "If the download is blocked, right-click (or long-press) the picture and choose “Save image”."}</p><img class="sh-img" src="${shot}" alt="Picture of the current map view">` : ""}
  </div></div>`;
  if (back) document.getElementById(back)?.focus();
}
export function initShare() {
  const m = $("share");
  m.addEventListener("keydown", (e) => { if (e.key === "Enter" && codeOnly && (e.target as HTMLElement).id === "shareUrl") goToCode(); });
  $("btnShare").onclick = () => { shot = ""; m.hidden = false; render(); };
  dialogFocus(m, () => m.querySelector<HTMLElement>(".x"));
  m.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === m || t.closest(".x")) { m.hidden = true; return; }
    if (t.closest("#shCopy")) { void copyLink(); return; }
    if (t.closest("#shGo")) { goToCode(); return; }
    if (t.closest("#shCopyImg")) { void copyImage(); return; }
    if (t.closest("#shSnap")) { app.dirty = true; requestAnimationFrame(() => requestAnimationFrame(() => { shot = picture(); render(); })); }
  });
}
