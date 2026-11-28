// Standalone harness: http://localhost:5173/src/ui/advisors/dev.html?adv=economy
import "../../style.css";
import * as D from "../../core/data";
import type { AdvisorHooks } from "./index";

// core/data normally self-initialises in dev/single-file mode; fall back to the inline loader if it did not.
if (!D.states.length) {
  const m = (await import("../../core/data-inline")) as Record<string, unknown>;
  const raw = (m.inlineRaw ?? (typeof m.loadRaw === "function" ? await (m.loadRaw as () => Promise<unknown>)() : null)) as Record<string, unknown> | null;
  if (raw) D.initData(raw);
}
const { openAdvisors, closeAdvisors, ADVISORS } = await import("./index");

const logEl = document.getElementById("devlog")!;
const log = (...a: unknown[]) => {
  console.log("[hooks]", ...a);
  logEl.textContent = (a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ") + "\n" + logEl.textContent).slice(0, 4000);
};
let hoverCb: ((hit: { kind: "state" | "district" | "city"; id: string } | null) => void) | null = null;
const hooks: AdvisorHooks = {
  highlight: (kind, ids) => log("highlight", kind, ids),
  select: (kind, id) => log("select", kind, id),
  flyTo: (lon, lat, km) => log("flyTo", lon, lat, km),
  setLens: (id) => log("setLens", id),
  onHoverMap: (cb) => { hoverCb = cb; log("onHoverMap subscribed"); return () => { hoverCb = null; log("onHoverMap unsubscribed"); }; },
};
const qs = new URLSearchParams(location.search);
document.documentElement.style.setProperty("--adv-top", qs.get("top") ?? "12px");
openAdvisors(hooks, qs.get("adv") ?? undefined);

const bar = document.getElementById("devbar")!;
const btn = (t: string, f: () => void) => { const b = document.createElement("button"); b.textContent = t; b.onclick = f; bar.appendChild(b); };
btn("open", () => openAdvisors(hooks));
btn("close", () => closeAdvisors());
btn("map hover MH", () => hoverCb?.({ kind: "state", id: "MH" }));
btn("map hover KL", () => hoverCb?.({ kind: "state", id: "KL" }));
btn("map hover district", () => hoverCb?.({ kind: "district", id: "br-bhojpur" }));
btn("map hover city", () => hoverCb?.({ kind: "city", id: "mumbai" }));
btn("map hover none", () => hoverCb?.(null));
Object.assign(window as unknown as Record<string, unknown>, { __adv: { openAdvisors, closeAdvisors, hooks, ADVISORS, hover: (k: "state" | "district" | "city", id: string) => hoverCb?.({ kind: k, id }) } });
