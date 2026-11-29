// Continuous real-world terrain: a chunked, LOD'd grid displaced on the GPU by the DEM raster (relief.ts), shaded
// per pixel by terrain-shader.ts. Heights are real kilometres (1 world unit = 1 km); the relief slider (uEx) is a
// pure vertical exaggeration, so `LAND_BASE + h * ex` is the surface everywhere (CPU helpers below match the GPU).
import * as THREE from "three";
import { Terrain } from "../core/types";
import { COLS, ROWS, N, R, HW, OX, OY, terrain, elevation, stateIdx, cellX, cellY, hash2, cellAt, inGrid } from "../core/world";
import { TERRAIN_RGB, hypso, mix, type RGB } from "../render/palette";
import { sampleKm, sampleLand, heightTexture, maskTexture, coverTexture, RASTER_UV, COVER_UV, RW, RH, RX0, RY0, RPX, hCode, landCov, codeM } from "./relief";
import { VERT_DECL, VERT_BEGIN, FRAG_DECL, FRAG_COLOR, FRAG_NORMAL, FRAG_AO, type TerrainUniforms } from "./terrain-shader";
import type { SharedUniforms } from "./shaders";

/** land surface sits this far above the water plane (y = 0) regardless of exaggeration: 3 m, so coasts, quays and
 * riverfronts meet the water at true scale (no diorama cliff) */
export const LAND_BASE = 0.003;
/** legacy: heights are now real km (kept for importers) */
export const H_SCALE = 1;

const seaT = (t: number) => t === Terrain.Ocean || t === Terrain.Coast;

const isLandCell = new Uint8Array(N);
/** unexaggerated surface height (km) at each cell centre; 0 for sea */
export const hUnit = new Float32Array(N);
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const i = r * COLS + c, x = cellX(c, r), z = cellY(r);
  const lf = sampleLand(x, z);
  if (lf >= 0.5 || (!seaT(terrain[i]) && lf > 0.2)) { isLandCell[i] = 1; hUnit[i] = Math.max(0, sampleKm(x, z)); }
}
/** true for cells whose centre is on land (real shoreline) */
export const isLand = (i: number) => isLandCell[i] === 1;

export function cellIndexAt(x: number, z: number): number {
  const [c, r] = cellAt(x, z);
  return inGrid(c, r) ? r * COLS + c : -1;
}
/** unexaggerated relief (km) of the land surface at world (x, z); < 0 = sea (-1) */
export function surfaceH(x: number, z: number): number {
  if (sampleLand(x, z) < 0.5) return -1;
  return Math.max(0, sampleKm(x, z));
}
/** surface height at world (x,z) for exaggeration ex; sea = 0 */
export function heightAt(x: number, z: number, ex: number): number {
  const h = surfaceH(x, z);
  return h < 0 ? 0 : LAND_BASE + h * ex;
}
/** max relief height (unexaggerated) at a point and +-(dx,dz) along a line (-1 if all sea): for draped ribbons */
export function hMaxAround(x: number, z: number, dx: number, dz: number): number {
  let m = -1;
  for (let k = -1; k <= 1; k++) m = Math.max(m, surfaceH(x + dx * k, z + dz * k));
  return m;
}

/** representative colour of a cell (sRGB 0-255) for 2D-ish uses (legend, minimap) */
export function baseColor(i: number, c: number, r: number): RGB {
  const t = terrain[i], e = elevation[i];
  let col: RGB = t === Terrain.OutsideLand ? mix(hypso(e), TERRAIN_RGB[Terrain.OutsideLand], 0.45) : TERRAIN_RGB[t] ?? [128, 128, 128];
  const snow = t === Terrain.Snow ? 1 : Math.max(0, Math.min(1, (e - 5300) / 700));
  if (snow > 0) col = mix(col, [240, 244, 248], snow);
  const v = 1 + (hash2(c * 7 + 3, r * 13 + 1) - 0.5) * 0.09;
  return [Math.min(255, col[0] * v), Math.min(255, col[1] * v), Math.min(255, col[2] * v)];
}

// ---------------------------------------------------------------------------------------------------------
// geometry: unit-square grid (x,z in [0,1], y = 0) + a skirt ring (y = 1 -> pushed down in the shader)
function gridGeometry(nx: number, nz: number): THREE.BufferGeometry {
  const nv = (nx + 1) * (nz + 1), ns = 2 * (nx + 1) + 2 * (nz + 1);
  const pos = new Float32Array((nv + ns) * 3);
  let v = 0;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { pos[v * 3] = i / nx; pos[v * 3 + 2] = j / nz; v++; }
  const idx: number[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    // alternate the diagonal for a less directional mesh
    if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b);
  }
  // skirts: walk the 4 edges; each edge vertex gets a dropped twin
  const edge = (list: number[], flip: boolean) => {
    const s0 = v;
    for (const k of list) { pos[v * 3] = pos[k * 3]; pos[v * 3 + 1] = 1; pos[v * 3 + 2] = pos[k * 3 + 2]; v++; }
    for (let k = 0; k < list.length - 1; k++) {
      const a = list[k], b = list[k + 1], c = s0 + k, d = s0 + k + 1;
      if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  };
  const top: number[] = [], bot: number[] = [], lef: number[] = [], rig: number[] = [];
  for (let i = 0; i <= nx; i++) { top.push(i); bot.push(nz * (nx + 1) + i); }
  for (let j = 0; j <= nz; j++) { lef.push(j * (nx + 1)); rig.push(j * (nx + 1) + nx); }
  edge(top, false); edge(bot, true); edge(lef, true); edge(rig, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(v > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
  return g;
}

export interface TerrainOpts { mobile?: boolean; shadows?: boolean }
export interface TerrainBuild {
  /** add to the scene */
  object: THREE.Group;
  /** call every frame before render (LOD + culling) */
  update(camera: THREE.PerspectiveCamera): void;
  /** lens: per-cell sRGB colour (null = natural terrain) */
  setColors(fn: ((i: number) => RGB | null) | null): void;
  /** thin hex grid overlay drawn in the terrain shader */
  setHexGrid(on: boolean): void;
  setShadows(on: boolean): void;
  stats(): { verts: number; chunks: number; global: boolean };
  dispose(): void;
}

export function buildTerrain(U: SharedUniforms, opts: TerrainOpts = {}): TerrainBuild {
  const mobile = !!opts.mobile;
  const group = new THREE.Group(); group.name = "terrain";

  // ---- hex lookup textures (lens colours, India mask)
  const lensData = new Uint8Array(N * 4);
  const lensTex = new THREE.DataTexture(lensData, COLS, ROWS, THREE.RGBAFormat);
  lensTex.magFilter = lensTex.minFilter = THREE.NearestFilter; lensTex.needsUpdate = true;
  const infoData = new Uint8Array(N);
  for (let i = 0; i < N; i++) infoData[i] = stateIdx[i] ? 255 : 0;
  const infoTex = new THREE.DataTexture(infoData, COLS, ROWS, THREE.RedFormat);
  infoTex.magFilter = infoTex.minFilter = THREE.NearestFilter; infoTex.needsUpdate = true;

  const TU: TerrainUniforms = {
    tH: { value: heightTexture() }, tM: { value: maskTexture() }, tC: { value: coverTexture() },
    tLens: { value: lensTex }, tHexInfo: { value: infoTex },
    uRUV: { value: RASTER_UV }, uCUV: { value: COVER_UV }, uPx: { value: RPX }, uLandBase: { value: LAND_BASE },
    uSkirt: { value: 3 }, uHex: { value: new THREE.Vector4(OX, OY, R, HW) }, uHexDims: { value: new THREE.Vector2(COLS, ROWS) },
    uHexGrid: { value: 0 }, uLensOn: { value: 0 }, uDetail: { value: 1 }, uEx: U.uEx, uNight: U.uNight,
  };
  const vpatch = (sh: THREE.WebGLProgramParametersWithUniforms) => {
    Object.assign(sh.uniforms, TU);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\n" + VERT_DECL)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 1.0, 0.0);")
      .replace("#include <begin_vertex>", VERT_BEGIN);
  };
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (sh) => {
    vpatch(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\n" + FRAG_DECL)
      .replace("#include <color_fragment>", FRAG_COLOR)
      .replace("#include <normal_fragment_begin>", FRAG_NORMAL)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + FRAG_AO);
  };
  mat.customProgramCacheKey = () => "relief-terrain";
  // chunks that contain a shoreline cut the coast per pixel (discard); inland chunks keep early-z
  const matCoast = mat.clone();
  matCoast.defines = { RELIEF_COAST: "" };
  matCoast.onBeforeCompile = mat.onBeforeCompile;
  matCoast.customProgramCacheKey = () => "relief-terrain-coast";
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => vpatch(sh);
  depth.customProgramCacheKey = () => "relief-depth";

  // ---- chunks: CT texels square, LOD levels 128 .. 8 segments
  const CT = 128, LV = [128, 64, 32, 16, 8];
  const geos = LV.map((n) => gridGeometry(n, n));
  const vCount = LV.map((n) => (n + 1) * (n + 1) + 4 * (n + 1));
  const ncx = Math.ceil((RW - 1) / CT), ncz = Math.ceil((RH - 1) / CT);
  const X0 = RX0 + RPX * 0.5, Z0 = RY0 + RPX * 0.5, XE = RX0 + (RW - 0.5) * RPX, ZE = RY0 + (RH - 0.5) * RPX;
  interface Chunk { mesh: THREE.Mesh; box: THREE.Box3; hMin: number; hMax: number; lv: number; w: number }
  const chunks: Chunk[] = [];
  for (let cz = 0; cz < ncz; cz++) for (let cx = 0; cx < ncx; cx++) {
    const i0 = cx * CT, j0 = cz * CT, i1 = Math.min(RW - 1, i0 + CT), j1 = Math.min(RH - 1, j0 + CT);
    let land = 0, sea = 0, hMin = 1e9, hMax = -1e9;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * RW + i; if (landCov[k] > 40) land++; if (landCov[k] < 215) sea++;
      const c = hCode[k]; if (c < hMin) hMin = c; if (c > hMax) hMax = c;
    }
    if (!land) continue;
    const x0 = X0 + i0 * RPX, z0 = Z0 + j0 * RPX, w = Math.min(CT * RPX, XE - x0), d = Math.min(CT * RPX, ZE - z0);
    const mesh = new THREE.Mesh(geos[LV.length - 1], sea ? matCoast : mat);
    mesh.position.set(x0, 0, z0); mesh.scale.set(w, 1, d);
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    mesh.receiveShadow = true; mesh.castShadow = !!opts.shadows; mesh.customDepthMaterial = depth;
    mesh.visible = false;
    const box = new THREE.Box3(new THREE.Vector3(x0, -4, z0), new THREE.Vector3(x0 + w, 0, z0 + d));
    chunks.push({ mesh, box, hMin: Math.max(0, codeM(hMin) / 1000), hMax: Math.max(0, codeM(hMax) / 1000), lv: LV.length - 1, w: Math.max(w, d) });
    group.add(mesh);
  }
  // ---- whole-map mesh for far views (one draw call)
  const GS = mobile ? 10 : 7; // texels per quad
  const gnx = Math.ceil((RW - 1) / GS), gnz = Math.ceil((RH - 1) / GS);
  const globalGeo = gridGeometry(gnx, gnz);
  const globalMesh = new THREE.Mesh(globalGeo, matCoast);
  globalMesh.position.set(X0, 0, Z0); globalMesh.scale.set(XE - X0, 1, ZE - Z0);
  globalMesh.frustumCulled = false; globalMesh.matrixAutoUpdate = false; globalMesh.updateMatrix();
  globalMesh.receiveShadow = true; globalMesh.castShadow = !!opts.shadows; globalMesh.customDepthMaterial = depth;
  group.add(globalMesh);
  const globalVerts = (gnx + 1) * (gnz + 1);

  // ---- per-frame LOD
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), tmpTarget = new THREE.Vector3();
  const cap = mobile ? 400_000 : 1_500_000;
  const K0 = mobile ? 1 / 240 : 1 / 420; // target quad size = distance * K
  let lastVerts = 0, useGlobal = true, nVis = 0;
  const dist = new Float32Array(chunks.length);
  function update(camera: THREE.PerspectiveCamera) {
    const ex = U.uEx.value;
    TU.uSkirt.value = 0.8 + 2.5 * ex;
    camera.getWorldDirection(tmpTarget);
    // far view: single coarse mesh. Decide by the camera's height above the ground / view distance
    const alt = camera.position.y;
    useGlobal = alt > (mobile ? 1500 : 2100);
    globalMesh.visible = useGlobal;
    if (useGlobal) { for (const c of chunks) c.mesh.visible = false; lastVerts = globalVerts; nVis = 1; return; }
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pv);
    const cp = camera.position;
    nVis = 0;
    for (let k = 0; k < chunks.length; k++) {
      const c = chunks[k];
      c.box.min.y = -1 - TU.uSkirt.value; c.box.max.y = LAND_BASE + c.hMax * ex + 0.1;
      const vis = frustum.intersectsBox(c.box);
      c.mesh.visible = vis;
      if (vis) { dist[k] = Math.max(1, c.box.distanceToPoint(cp)); nVis++; }
    }
    let K = K0;
    for (let it = 0; it < 8; it++) {
      let tot = 0;
      for (let k = 0; k < chunks.length; k++) {
        const c = chunks[k]; if (!c.mesh.visible) continue;
        const want = c.w / (dist[k] * K);
        let lv = LV.length - 1;
        while (lv > 0 && LV[lv] < want) lv--;
        c.lv = lv; tot += vCount[lv];
      }
      lastVerts = tot;
      if (tot <= cap) break;
      K *= 1.4;
    }
    for (const c of chunks) if (c.mesh.visible) c.mesh.geometry = geos[c.lv];
  }

  function setColors(fn: ((i: number) => RGB | null) | null) {
    let any = false;
    for (let i = 0; i < N; i++) {
      const o = fn ? fn(i) : null;
      if (o) { lensData[i * 4] = o[0]; lensData[i * 4 + 1] = o[1]; lensData[i * 4 + 2] = o[2]; lensData[i * 4 + 3] = 255; any = true; }
      else lensData[i * 4 + 3] = 0;
    }
    lensTex.needsUpdate = true; TU.uLensOn.value = any ? 1 : 0;
  }
  function setShadows(on: boolean) {
    for (const c of chunks) c.mesh.castShadow = on; globalMesh.castShadow = on;
  }
  function dispose() {
    geos.forEach((g) => g.dispose()); globalGeo.dispose(); mat.dispose(); matCoast.dispose(); depth.dispose();
    lensTex.dispose(); infoTex.dispose();
    TU.tH.value.dispose(); TU.tM.value.dispose(); TU.tC.value.dispose();
  }
  return {
    object: group, update, setColors, setShadows, dispose,
    setHexGrid: (on) => { TU.uHexGrid.value = on ? 1 : 0; },
    stats: () => ({ verts: lastVerts, chunks: nVis, global: useGlobal }),
  };
}

/** texture for the sea shader: the relief height raster (sea floor depth drives shallow-water colour) */
export function buildCoastTexture(): THREE.DataTexture {
  return heightTexture();
}
