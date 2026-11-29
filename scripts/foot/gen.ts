import * as THREE from "three";
import { MB, KINDS } from "/home/claude/india-civ/src/view3d/mb";
import { defFor, EXTRA } from "/home/claude/india-civ/src/view3d/lmdefs";
import { DEFS } from "/home/claude/india-civ/src/view3d/objdefs";
import wonders from "/home/claude/india-civ/data/wonders.json";
const r1 = (v: number) => Math.round(v * 10) / 10;
function m(build: (b: MB) => void, compact: boolean, s = 1) {
  const b = new MB(); b.compact = compact; build(b);
  const g = b.build(s), bb = new THREE.Box3();
  for (const k of KINDS) if (g[k]) bb.union(g[k]!.boundingBox!);
  return [bb.min.x, bb.max.x, bb.min.z, bb.max.z, bb.max.y].map(r1);
}
const list = [...(wonders as any[]), ...EXTRA.filter((e) => !(wonders as any[]).some((w) => w.id === e.id))];
let out = "// GENERATED offline from lmdefs.ts / objdefs.ts (model bounds in metres) so nothing is built at startup.\n// Regenerate after changing a model; ids missing here are measured at runtime instead.\n";
out += "type F = [number, number, number, number, number]; // minx, maxx, minz, maxz, top\n";
out += "export const LM_FOOT: Record<string, [F, F]> = {\n";
for (const w of list) { const d = defFor(w); out += `  ${JSON.stringify(w.id)}: [${JSON.stringify(m(d.build, false))}, ${JSON.stringify(m(d.build, true))}],\n`; }
out += "};\n/** object prototypes: half-extent radius (metres, before OBJ_SCALE * s) */\nexport const OBJ_FOOT: Record<string, number> = {\n";
for (const [k, d] of Object.entries(DEFS)) { const f = m(d.build, false); out += `  ${JSON.stringify(k)}: ${r1(Math.max(f[1] - f[0], f[3] - f[2]) * 0.5)},\n`; }
out += "};\n";
require("fs").writeFileSync("/home/claude/india-civ/src/view3d/foot.ts", out);
console.log("ok", list.length, Object.keys(DEFS).length);
