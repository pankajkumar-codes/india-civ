// Share: copy a link to this exact view, or render the map to a PNG (shown in a dialog so it can be
// right-click-saved even where downloads are blocked, e.g. inside a sandboxed frame).
import { app } from "../state";
import { lensById } from "../render/lens";
import { $, esc } from "./hud";
import { toast } from "./view3dctl";
import { readHash, applyHashAdvisor, writeHashNow, viewHash } from "./hash";
import { dialogFocus } from "./a11y";

let shot = "";
function picture(): string {
  let cv = document.getElementById("map") as HTMLCanvasElement;
  const c3 = app.view3d ? document.querySelector<HTMLCanvasElement>("#view3d canvas") : null;
  if (c3 && c3.width && c3.height) cv = c3; // the 3D canvas is drawn into the 2D picture (with the caption bar)
  const d = app.dpr, w = cv.width, h = cv.height, pad = 12 * d;
  const lens = app.mode === "history" ? `History · ${app.year < 0 ? -app.year + " BCE" : app.year + " CE"}` : lensById(app.lens).name;
  const credit = `${lens}  ·  data: Census 2011, NFHS-5, MoSPI & others  ·  © OpenStreetMap contributors`;
  // the address on the right, so a picture passed around still leads back to the map (#97); the offline copy has none
  const addr = ARTIFACT ? "" : location.host;
  const BRAND = `bold ${15 * d}px Georgia, serif`, SMALL = `${12.5 * d}px system-ui, sans-serif`, ADDR = `bold ${13 * d}px system-ui, sans-serif`;
  const g0 = document.createElement("canvas").getContext("2d")!;
  const width = (font: string, t: string) => { g0.font = font; return g0.measureText(t).width; };
  // one line when everything fits, else two: brand and address, then the lens and credits (narrow phone pictures)
  const brandW = 98 * d, addrW = addr ? width(ADDR, addr) + 16 * d : 0;
  const oneLine = pad + brandW + width(SMALL, credit) + addrW + pad <= w;
  const bar = Math.round((oneLine ? 34 : 54) * d);
  const out = document.createElement("canvas");
  out.width = w; out.height = h + bar;
  const g = out.getContext("2d")!;
  try { g.drawImage(cv, 0, 0); } catch { /* tainted / lost context: caption only */ }
  // vignette is CSS-only on screen; re-create it in the picture
  const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.6);
  gr.addColorStop(0, "rgba(40,25,10,0)"); gr.addColorStop(1, "rgba(30,18,6,0.42)"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "#111d33"; g.fillRect(0, h, w, bar);
  g.textBaseline = "middle";
  const y1 = oneLine ? h + bar / 2 : h + 17 * d, y2 = h + 39 * d;
  g.fillStyle = "#e8c36a"; g.font = BRAND; g.fillText("indiaciv", pad, y1);
  if (addr) { g.font = ADDR; g.textAlign = "right"; g.fillText(addr, w - pad, y1); g.textAlign = "left"; }
  g.fillStyle = "#f3ead6"; g.font = SMALL;
  // maxWidth squeezes the credits rather than letting them run under the address or off the picture
  if (oneLine) g.fillText(credit, pad + brandW, y1, w - pad - brandW - addrW - pad);
  else g.fillText(credit, pad, y2, w - 2 * pad);
  return out.toDataURL("image/png");
}
// Single-file offline build: downloads are blocked and the page usually runs inside a sandboxed frame whose
// address is not the one people see, so it shares a "view code" (the URL hash) instead of a full link.
const ARTIFACT = import.meta.env.MODE !== "web";
const framed = (() => { try { return window.top !== window.self; } catch { return true; } })();
const codeOnly = ARTIFACT && framed;
const viewCode = () => viewHash(); // from state: a srcdoc frame has no address to read (#97)
/** The link to this view (#99): the place, lens and mode also ride in the query, where the Worker reads them to give the
 *  link its own preview card (worker/preview.js), and the full view stays in the hash. A visitor's own utm_source/src tag
 *  is dropped (it says where *they* came from); `src` tags the link for the app it is sent to (#97). */
export function viewLink(src = ""): string {
  if (ARTIFACT) return location.href.split("#")[0] + viewHash(); // no public address, no Worker
  const u = new URL(location.origin + location.pathname);
  if (app.selection) u.searchParams.set("sel", `${app.selection.kind}:${app.selection.id}`);
  if (app.mode !== "map") u.searchParams.set("mode", app.mode); // the lens stays set behind the history map: it is not what the view shows
  else if (app.lens !== "terrain") u.searchParams.set("lens", app.lens);
  if (src) u.searchParams.set("utm_source", src);
  return u.toString() + viewHash();
}
const shareText = () => (codeOnly ? viewCode() : viewLink());

// Sharing to apps (#97). Each app gets the link with its own utm_source tag, so the weekly visitor numbers show which
// app people arrive from (docs/ANALYTICS.md).
/** One line saying what the view shows: the open panel's title, else the lens or history year. */
function viewTitle(): string {
  const h = document.querySelector("#panel:not([hidden]) .ph h2")?.textContent?.trim();
  const what = h || (app.mode === "history" ? `India in ${app.year < 0 ? -app.year + " BCE" : app.year + " CE"}` : `India: ${lensById(app.lens).name}`);
  return `${what} on indiaciv, India as a strategy map, from real data`;
}
export const appLinks = (title: string) => ({
  whatsapp: `https://wa.me/?text=${encodeURIComponent(`${title}\n${viewLink("whatsapp")}`)}`,
  x: `https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${encodeURIComponent(viewLink("x"))}`,
  linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(viewLink("linkedin"))}`,
});
const canShare = () => !ARTIFACT && typeof navigator.share === "function";
/** The picture as a file, made once when it is taken, so a share needs no await before navigator.share (#97). */
let shotFile: File | null = null;
function makeShotFile(dataUrl: string): File | null {
  if (!canShare() || !dataUrl.startsWith("data:image/png;base64,")) return null;
  const bin = atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const file = new File([bytes], "indiaciv.png", { type: "image/png" });
  try { return navigator.canShare?.({ files: [file] }) ? file : null; } catch { return null; }
}
async function nativeShare(withPicture: boolean) {
  const data: ShareData = { title: "indiaciv", text: viewTitle(), url: viewLink("share") };
  if (withPicture && shotFile) data.files = [shotFile];
  try { await navigator.share(data); }
  catch (e) { if ((e as Error)?.name !== "AbortError") toast("Sharing didn't work here: copy the link instead."); }
}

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
  applyHashAdvisor();
}
async function copyImage() {
  try {
    if (!shot || typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) throw new Error("unsupported");
    const blob = await (await fetch(shot)).blob();
    await navigator.clipboard.write([new ClipboardItem({ [blob.type || "image/png"]: blob })]);
    toast("Picture copied to the clipboard.");
  } catch { toast("Copying pictures is blocked here: right-click (or long-press) the picture and choose “Copy image” or “Save image”."); }
}
function appRow(): string {
  const l = appLinks(viewTitle());
  const a = (id: string, href: string, label: string) => `<a class="pbtn" id="sh-${id}" data-track="share-${id}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  return `<div class="sh-row sh-apps">${canShare() ? `<button class="pbtn" id="shNative" data-track="share-native">Share…</button>` : ""}${a("whatsapp", l.whatsapp, "WhatsApp")}${a("x", l.x, "X")}${a("linkedin", l.linkedin, "LinkedIn")}</div>`;
}
function render() {
  const m = $("share"), f = document.activeElement as HTMLElement | null;
  const back = f && m.contains(f) && f.id ? f.id : ""; // keep keyboard focus on the same control after a rebuild
  const dl = !ARTIFACT && shot ? `<a class="pbtn" id="shDl" href="${shot}" download="indiaciv-${Date.now().toString(36)}.png">Download PNG</a>` : "";
  m.innerHTML = `<div class="mbox share-box" role="dialog" aria-modal="true" aria-label="Share this view"><div class="mh">Share this view<button class="btn round x" aria-label="Close">✕</button></div><div class="mb">
    <label class="sh-l" for="shareUrl">${codeOnly ? "View code for this view" : "Link to this view"}</label>
    <div class="sh-row"><input id="shareUrl" ${codeOnly ? "" : "readonly"} value="${esc(shareText())}" aria-label="${codeOnly ? "View code" : "Link to this view"}" spellcheck="false"><button class="pbtn" id="shCopy">${codeOnly ? "Copy code" : "Copy link"}</button>${codeOnly ? `<button class="pbtn" id="shGo" title="Paste a view code into the box, then press Go">Go to view</button>` : ""}</div>
    ${ARTIFACT ? "" : appRow()}
    ${codeOnly ? `<p class="muted small">This copy of the map runs inside a sandboxed frame, so it can't make a normal link. The code stores the camera, lens, selection and open advisor: paste one here and press “Go to view”, or add it to the end of the map's own address.</p>` : ""}
    <label class="sh-l">Picture</label>
    <div class="sh-row"><button class="pbtn" id="shSnap">${shot ? "Retake picture" : "Make a picture of the map"}</button>${shotFile ? `<button class="pbtn" id="shSharePic" data-track="share-picture">Share picture</button>` : ""}${shot ? `<button class="pbtn" id="shCopyImg">Copy image</button>` : ""}${dl}</div>
    ${shot ? `<p class="muted small">${ARTIFACT ? "Downloads are blocked in this copy: use “Copy image”, or right-click (or long-press) the picture and choose “Save image”." : "If the download is blocked, right-click (or long-press) the picture and choose “Save image”."}</p><img class="sh-img" src="${shot}" alt="Picture of the current map view">` : ""}
  </div></div>`;
  if (back) document.getElementById(back)?.focus();
}
export function initShare() {
  const m = $("share");
  m.addEventListener("keydown", (e) => { if (e.key === "Enter" && codeOnly && (e.target as HTMLElement).id === "shareUrl") goToCode(); });
  $("btnShare").onclick = () => { writeHashNow(); shot = ""; shotFile = null; m.hidden = false; render(); };
  dialogFocus(m);
  m.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === m || t.closest(".x")) { m.hidden = true; return; }
    if (t.closest("#shCopy")) { void copyLink(); return; }
    if (t.closest("#shGo")) { goToCode(); return; }
    if (t.closest("#shCopyImg")) { void copyImage(); return; }
    if (t.closest("#shNative")) { void nativeShare(false); return; }
    if (t.closest("#shSharePic")) { void nativeShare(true); return; }
    if (t.closest("#shSnap")) { app.dirty = true; requestAnimationFrame(() => requestAnimationFrame(() => { shot = picture(); shotFile = makeShotFile(shot); render(); })); }
  });
}
