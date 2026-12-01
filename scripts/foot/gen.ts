// Writes src/view3d/foot.ts: the footprint and height of every landmark and object model, measured once offline
// so the 3D view does not build models at startup to measure them. Run after changing a model:
//   npx --yes tsx scripts/foot/gen.ts
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { MB, KINDS } from "../../src/view3d/mb";
import { defFor } from "../../src/view3d/lmdefs";
import { DEFS } from "../../src/view3d/objdefs";
import wonders from "../../data/wonders.json";
import { LM_FOOT as OLD } from "../../src/view3d/foot";
const r1 = (v: number) => Math.round(v * 10) / 10;
function m(build: (b: MB) => void, compact: boolean, s = 1) {
  const b = new MB(); b.compact = compact; build(b);
  const g = b.build(s), bb = new THREE.Box3();
  for (const k of KINDS) if (g[k]) bb.union(g[k]!.boundingBox!);
  return [bb.min.x, bb.max.x, bb.min.z, bb.max.z, bb.max.y].map(r1);
}
const list = wonders as any[];
let out = "// GENERATED offline from lmdefs.ts / objdefs.ts (model bounds in metres) so nothing is built at startup.\n// Regenerate after changing a model; ids missing here are measured at runtime instead.\n";
out += "type F = [number, number, number, number, number]; // minx, maxx, minz, maxz, top\n";
out += "export const LM_FOOT: Record<string, [F, F]> = {\n";
for (const w of list) {
  const d = defFor(w), full = m(d.build, false), compact = m(d.build, true);
  // an empty model (a peak the relief draws) has no bounds: keep its committed footprint, which places its label and pad
  const pair = [...full, ...compact].every(Number.isFinite) ? [full, compact] : OLD[w.id];
  if (!pair) throw new Error(`${w.id}: empty model and no committed footprint in foot.ts`);
  out += `  ${JSON.stringify(w.id)}: [${JSON.stringify(pair[0])}, ${JSON.stringify(pair[1])}],\n`;
}
out += "};\n/** object prototypes: half-extent radius (metres, before OBJ_SCALE * s) */\nexport const OBJ_FOOT: Record<string, number> = {\n";
for (const [k, d] of Object.entries(DEFS)) { const f = m(d.build, false); out += `  ${JSON.stringify(k)}: ${r1(Math.max(f[1] - f[0], f[3] - f[2]) * 0.5)},\n`; }
out += "};\n";
writeFileSync(fileURLToPath(new URL("../../src/view3d/foot.ts", import.meta.url)), out);
console.log("ok", list.length, Object.keys(DEFS).length);
