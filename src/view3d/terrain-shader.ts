// GLSL for the DEM terrain: vertex displacement from the relief height texture, per-pixel normals, and a
// physically-motivated albedo (land cover + elevation zones + slope + latitude), hex lens tint and hex grid lines.
import * as THREE from "three";
import { LON0, LAT0 } from "../core/geo";

export interface TerrainUniforms {
  tH: { value: THREE.Texture }; tM: { value: THREE.Texture }; tC: { value: THREE.Texture };
  tLens: { value: THREE.Texture }; tHexInfo: { value: THREE.Texture };
  uRUV: { value: THREE.Vector4 }; uCUV: { value: THREE.Vector4 };
  uPx: { value: number }; uLandBase: { value: number }; uSkirt: { value: number };
  uHex: { value: THREE.Vector4 }; uHexDims: { value: THREE.Vector2 };
  uHexGrid: { value: number }; uLensOn: { value: number }; uDetail: { value: number };
  uEx: { value: number }; uNight: { value: number };
}

export const VERT_DECL = /* glsl */`
uniform sampler2D tH; uniform sampler2D tM;
uniform vec4 uRUV; uniform float uEx; uniform float uLandBase; uniform float uSkirt;
varying vec3 vW; varying float vSk;
`;
/** replaces <begin_vertex>: unit-grid vertex -> displaced world surface (model matrix = translate + xz scale) */
export const VERT_BEGIN = /* glsl */`
vec4 wp0 = modelMatrix * vec4(position.x, 0.0, position.z, 1.0);
vec2 ruv0 = (wp0.xz - uRUV.xy) * uRUV.zw;
float hk0 = textureLod(tH, ruv0, 0.0).r;
float lf0 = textureLod(tM, ruv0, 0.0).r;
float yl0 = uLandBase + max(hk0, 0.0) * uEx;
// sea vertices sit just below the water plane; the exact shoreline is cut per pixel (terrain discards
// landF < 0.5, the water discards landF > 0.5) so the coast follows the anti-aliased Natural Earth contour
float y0 = (lf0 >= 0.5 ? yl0 : -0.004) - position.y * uSkirt;
vec3 transformed = vec3(position.x, y0, position.z);
vSk = position.y;
vW = vec3(wp0.x, y0, wp0.z);
`;

export const FRAG_DECL = /* glsl */`
uniform sampler2D tH; uniform sampler2D tM; uniform sampler2D tC; uniform sampler2D tLens; uniform sampler2D tHexInfo;
uniform vec4 uRUV; uniform vec4 uCUV; uniform float uPx; uniform float uEx;
uniform vec4 uHex; uniform vec2 uHexDims; uniform float uHexGrid; uniform float uLensOn; uniform float uDetail;
varying vec3 vW; varying float vSk;
float tAO = 1.0;
vec3 tN = vec3(0.0, 1.0, 0.0);

vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// value noise with analytic derivative (xy = d/dx,d/dy, z = value)
vec3 vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = h21(i), b = h21(i + vec2(1, 0)), c = h21(i + vec2(0, 1)), d = h21(i + vec2(1, 1));
  float v = a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y;
  vec2 g = du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx);
  return vec3(g, v);
}
float hT(vec2 uv) { return texture(tH, uv).r; }

// hex (odd-r, pointy-top) containing world p -> (col, row); local offset from the hex centre in l
vec2 hexOf(vec2 p, out vec2 l) {
  float R = uHex.z; vec2 q = p - uHex.xy;
  float qq = (0.5773503 * q.x - q.y / 3.0) / R, rr = (0.6666667 * q.y) / R;
  vec3 cu = vec3(qq, -qq - rr, rr); vec3 rc = floor(cu + 0.5); vec3 d = abs(rc - cu);
  if (d.x > d.y && d.x > d.z) rc.x = -rc.y - rc.z; else if (d.z > d.y) rc.z = -rc.x - rc.y;
  float row = rc.z; float par = mod(row, 2.0);
  float col = rc.x + (row - par) * 0.5;
  vec2 c = uHex.xy + vec2(uHex.w * (col + 0.5 * par), 1.5 * R * row);
  l = p - c;
  return vec2(col, row);
}
`;

const f = (v: number) => v.toFixed(6);
const COS22 = Math.cos((22 * Math.PI) / 180);

/** replaces <color_fragment>: computes tN (world normal), tAO and diffuseColor */
export const FRAG_COLOR = /* glsl */`
{
  vec2 ruv = (vW.xz - uRUV.xy) * uRUV.zw;
  vec2 ts = vec2(uRUV.z, uRUV.w) * uPx; // one texel in uv
  float h = hT(ruv);
  float hE = hT(ruv + vec2(ts.x, 0.0)), hW = hT(ruv - vec2(ts.x, 0.0));
  float hS = hT(ruv + vec2(0.0, ts.y)), hN = hT(ruv - vec2(0.0, ts.y));
  vec2 g = vec2(hE - hW, hS - hN) / (2.0 * uPx);            // real gradient (km/km)
  // broader neighbourhood: curvature for ambient occlusion / glacier & valley detection
  float r3 = 3.0;
  float hE3 = hT(ruv + vec2(ts.x, 0.0) * r3), hW3 = hT(ruv - vec2(ts.x, 0.0) * r3);
  float hS3 = hT(ruv + vec2(0.0, ts.y) * r3), hN3 = hT(ruv - vec2(0.0, ts.y) * r3);
  float hF = 0.25 * (hE3 + hW3 + hS3 + hN3);
  vec2 gB = vec2(hE3 - hW3, hS3 - hN3) / (6.0 * uPx);
  vec2 gL = g + (g - gB) * 0.7;                               // unsharp: crisper ridges & gullies for lighting
  float lap = hF - h;                                         // > 0 in valleys / hollows, < 0 on ridges (km)
  vec2 m = texture(tM, ruv).rg;
  float landF = m.r, lake = m.g;
#ifdef RELIEF_COAST
  if (landF < 0.5) discard;
#endif
  vec4 cv = texture(tC, (vW.xz - uCUV.xy) * uCUV.zw);
  float tree = cv.r, arid = cv.g, crop = cv.b, salt = cv.a;
  float hm = max(h, 0.0) * 1000.0;                          // metres
  float slope = length(g);                                    // tan(slope) at ~1.5 km scale
  float lon = ${f(LON0)} + vW.x / ${f(111.32 * COS22)};
  float lat = ${f(LAT0)} - vW.z / 110.57;
  vec2 p = vW.xz;
  float px = length(fwidth(p));                               // km per pixel
  float det = uDetail * (1.0 - smoothstep(0.25, 1.2, px));    // close-up detail fade

  // ---- detail normal: fractal ruggedness that scales with relief, dunes in sandy deserts
  vec2 dg = vec2(0.0);
  if (det > 0.0) {
    vec3 n1 = vnoise(p * 1.1), n2 = vnoise(p * 2.7 + 13.1), n3 = vnoise(p * 6.3 + 7.7);
    float rug = clamp(slope * 1.2, 0.02, 0.8);
    dg = (n1.xy * 1.1 * 0.08 + n2.xy * 2.7 * 0.035 + n3.xy * 6.3 * 0.012) * rug * det;
    // Thar dunes: NE-SW trending ridges ~1.6 km apart
    float dune = smoothstep(0.65, 0.95, arid) * (1.0 - smoothstep(350.0, 600.0, hm)) * step(lat, 31.0) * (1.0 - salt);
    vec2 dd = normalize(vec2(0.8, 0.6));
    float ph = dot(p, dd) * 3.9 + n1.z * 4.0;
    dg += dd * cos(ph) * 0.05 * dune * det;
  }
  // low plateaus / plains: a little extra hill-shading so mesas, ghats and ravines read (geometry stays true)
  float lowBoost = 1.0 + 1.2 * (1.0 - smoothstep(400.0, 1800.0, max(h, 0.0) * 1000.0));
  vec2 gx = (gL + dg) * uEx * lowBoost;
  tN = normalize(vec3(-gx.x, 1.0, -gx.y));

  // ---- lowland land cover (sRGB references from true-colour satellite mosaics, converted to linear)
  float n0 = vnoise(p * 0.08).z, nA = vnoise(p * 0.35 + 3.0).z, nB = vnoise(p * 1.7 + 9.0).z;
  vec3 cGrass = mix(lin(vec3(0.53, 0.58, 0.33)), lin(vec3(0.46, 0.53, 0.29)), n0);
  // farmland patchwork (wheat/rice green, mustard / fallow ochre) - fields visible only close up
  float fieldId = h21(floor((p + vec2(nA * 0.6)) * 2.2));
  float fsel = mix(n0, fieldId, det * 0.8);
  vec3 cCrop = mix(lin(vec3(0.47, 0.55, 0.28)), lin(vec3(0.62, 0.60, 0.40)), smoothstep(0.35, 0.8, fsel));
  cCrop = mix(cCrop, lin(vec3(0.36, 0.47, 0.22)), smoothstep(0.75, 0.95, fieldId) * det * 0.6);
  vec3 cForest = mix(lin(vec3(0.30, 0.40, 0.20)), lin(vec3(0.15, 0.30, 0.14)), smoothstep(0.55, 1.0, tree));
  vec3 cSand = mix(lin(vec3(0.80, 0.69, 0.52)), lin(vec3(0.74, 0.62, 0.46)), nA);
  vec3 cScrub = lin(vec3(0.62, 0.56, 0.40));
  vec3 cSalt = mix(lin(vec3(0.92, 0.91, 0.87)), lin(vec3(0.80, 0.78, 0.72)), nA * 0.7);
  // Deccan Traps basalt: darker brown-ochre soils
  float dk = 1.0 - smoothstep(0.6, 1.1, length((vec2(lon, lat) - vec2(76.3, 19.6)) / vec2(4.4, 3.6)));
  cScrub = mix(cScrub, lin(vec3(0.55, 0.46, 0.33)), dk * 0.6);
  cCrop = mix(cCrop, lin(vec3(0.50, 0.47, 0.32)), dk * 0.35);
  // windward Western Ghats coast (Konkan, Malabar): monsoon-green paddies, coconut groves and laterite
  float crestLon = 73.5 + max(0.0, 16.0 - lat) * 0.45;
  float wetW = (1.0 - smoothstep(21.0, 22.0, lat)) * (1.0 - smoothstep(-0.25, 0.35, lon - crestLon)) * step(66.0, lon);
  cGrass = mix(cGrass, lin(vec3(0.33, 0.45, 0.22)), wetW * 0.8);
  cCrop = mix(cCrop, lin(vec3(0.36, 0.48, 0.23)), wetW * 0.7);
  float wA = arid * arid * 1.6, wS = arid * (1.0 - arid) * 1.6, wC = crop, wT = tree * 1.4, wG = 0.18;
  vec3 col = (cGrass * wG + cCrop * wC + cScrub * wS + cSand * wA + cForest * wT) / (wG + wC + wS + wA + wT);
  // regional mottling (soil / moisture patches) and greener irrigated valley floors
  float mot = vnoise(p * 0.045 + 21.0).z * 0.6 + vnoise(p * 0.16 + 5.0).z * 0.4;
  col *= mix(1.0, 0.82 + 0.36 * mot, clamp(arid + crop, 0.0, 1.0) * (1.0 - tree));
  col = mix(col, lin(vec3(0.40, 0.50, 0.25)), clamp(lap * 25.0, 0.0, 0.35) * (1.0 - arid) * (1.0 - smoothstep(800.0, 1500.0, hm)));
  // canopy speckle close up (crowns and clearings)
  float canopy = vnoise(p * 9.0).z;
  col *= mix(1.0, 0.78 + 0.4 * canopy, clamp(tree * 1.3, 0.0, 1.0) * det);
  // mangroves: dense tree cover on the delta flats
  col = mix(col, lin(vec3(0.13, 0.25, 0.15)), smoothstep(0.55, 0.85, tree) * (1.0 - smoothstep(6.0, 18.0, hm)));
  col = mix(col, cSalt, smoothstep(0.35, 0.7, salt));

  // ---- elevation zones (Himalaya & other ranges)
  float east = clamp((lon - 78.0) / 14.0, 0.0, 1.0);
  float hima = smoothstep(26.0, 28.5, lat);                    // Himalayan latitude belt (conifer zone exists)
  float dry = clamp(arid * 1.2, 0.0, 1.0);
  float dryS = smoothstep(0.55, 0.95, arid);                  // truly arid (Ladakh, Tibet, Karakoram rain shadow)
  float T = mix(3700.0, 4100.0, east) - dry * 300.0;          // treeline
  float S = mix(4950.0, 4700.0, east) + dryS * mix(650.0, 950.0, smoothstep(79.0, 82.0, lon)); // Ladakh/Zanskar vs Tibet         // permanent snowline
  // montane forest: broadleaf below ~2200 m, conifer belt up to the treeline (only where the climate is not arid)
  float fpot = (1.0 - dry) * max(tree, 0.55) * hima;
  vec3 cBroad = lin(vec3(0.27, 0.36, 0.20));
  vec3 cConifer = mix(lin(vec3(0.16, 0.25, 0.15)), lin(vec3(0.20, 0.29, 0.17)), nA);
  vec3 cMont = mix(cBroad, cConifer, smoothstep(1800.0, 2700.0, hm));
  // terraced villages / grazing clearings on the lower and middle slopes
  float clear = smoothstep(0.5, 0.72, nA + (nB - 0.5) * 0.3) * (1.0 - smoothstep(2300.0, 2900.0, hm));
  cMont = mix(cMont, lin(vec3(0.50, 0.47, 0.33)), clear * 0.55);
  col = mix(col, cMont, fpot * smoothstep(900.0, 1600.0, hm));
  // alpine meadow above treeline, then bare rock / scree
  vec3 cMeadow = mix(lin(vec3(0.42, 0.45, 0.29)), lin(vec3(0.56, 0.51, 0.41)), dry);
  vec3 cRock = mix(lin(vec3(0.44, 0.42, 0.40)), lin(vec3(0.56, 0.50, 0.42)), dry);    // grey / ochre-grey (Ladakh, Tibet)
  cRock *= 0.85 + 0.3 * nB;
  // cold desert: ochre-grey with geological banding (purple-grey, rust, khaki screes) and pale valley floors
  float geo = vnoise(p * 0.12 + vec2(nA * 1.5, 0.0)).z;
  vec3 cColdDesert = mix(lin(vec3(0.60, 0.53, 0.44)), lin(vec3(0.47, 0.43, 0.42)), smoothstep(0.3, 0.7, geo));
  cColdDesert = mix(cColdDesert, lin(vec3(0.58, 0.44, 0.36)), smoothstep(0.62, 0.85, nB) * 0.5);
  cColdDesert = mix(cColdDesert, lin(vec3(0.68, 0.63, 0.53)), smoothstep(0.05, 0.25, lap) * (1.0 - smoothstep(0.15, 0.35, slope)));
  float alp = smoothstep(T - 150.0, T + 150.0, hm);
  col = mix(col, mix(cMeadow, cColdDesert, dry), alp);
  col = mix(col, mix(cRock, cColdDesert, dry * 0.5), smoothstep(T + 500.0, T + 1100.0, hm));
  // steep slopes: exposed rock everywhere (escarpments, gorges); basalt darker in the Deccan
  vec3 cCliff = mix(cRock, lin(vec3(0.33, 0.30, 0.27)), dk * 0.7 + (1.0 - hima) * 0.25);
  col = mix(col, cCliff, smoothstep(0.42, 0.85, slope + (nB - 0.5) * 0.15) * (0.55 + 0.45 * smoothstep(1500.0, 3500.0, hm)));

  // ---- snow & glaciers: lower on north faces and in hollows (cirques, valley glaciers); sheds off steep faces
  float north = clamp(g.y / max(slope, 1e-3), -1.0, 1.0) * smoothstep(0.05, 0.3, slope); // +1 = faces north (height rises southward)
  float sEff = S - north * 250.0 - clamp(lap * 1000.0, -300.0, 600.0) * 0.9 + (nB - 0.5) * 220.0;
  float snow = smoothstep(sEff - 120.0, sEff + 200.0, hm);
  snow *= 1.0 - smoothstep(0.7, 1.3, slope + (nB - 0.5) * 0.4) * 0.8;   // dark rock faces show through
  vec3 cSnow = mix(lin(vec3(0.95, 0.96, 0.98)), lin(vec3(0.84, 0.88, 0.93)), smoothstep(0.0, 0.25, lap) * 0.8); // glacier ice in hollows
  col = mix(col, cSnow, snow);

  // ---- lakes (water level surface) and sea floor (hidden under the water plane)
  vec3 cLake = mix(lin(vec3(0.13, 0.30, 0.40)), lin(vec3(0.20, 0.50, 0.58)), smoothstep(3500.0, 4500.0, hm));
  col = mix(col, cLake, smoothstep(0.35, 0.65, lake));
  tN = normalize(mix(tN, vec3(0.0, 1.0, 0.0), smoothstep(0.35, 0.65, lake)));
  col = mix(lin(vec3(0.55, 0.52, 0.45)), col, smoothstep(0.2, 0.5, landF));

  // ---- ambient occlusion from curvature (valleys darker, ridges catch skylight)
  tAO = clamp(1.0 - lap * uEx * 0.55, 0.45, 1.12);

  // ---- hex lookups: India mask (neighbours slightly muted), lens tint, grid lines
  vec2 hl; vec2 cr = hexOf(p, hl);
  vec2 huv = (cr + 0.5) / uHexDims;
  float inG = step(0.0, cr.x) * step(cr.x, uHexDims.x - 1.0) * step(0.0, cr.y) * step(cr.y, uHexDims.y - 1.0);
  float india = texture(tHexInfo, huv).r * inG;
  float lum = dot(col, vec3(0.30, 0.59, 0.11));
  col = mix(col, vec3(lum), 0.22 * (1.0 - india));
  if (uLensOn > 0.5) {
    vec4 lc = texture(tLens, huv) * inG;
    col = mix(col, lin(lc.rgb) * (0.85 + 0.3 * lum / max(lum + 0.2, 0.01)), lc.a * 0.78);
  }
  if (uHexGrid > 0.5) {
    float ed = uHex.w * 0.5 - max(abs(hl.x), abs(hl.x) * 0.5 + abs(hl.y) * 0.8660254); // km to the hex edge
    float wpx = px * 0.9;
    float line = 1.0 - smoothstep(wpx * 0.6, wpx * 1.6, ed);
    line *= 1.0 - smoothstep(uHex.z * 0.12, uHex.z * 0.35, px);            // fade out when hexes get small on screen
    col = mix(col, col * 0.55 + vec3(0.02), line * 0.55);
  }
  // diorama cut faces (skirts at the map edge): earth section
  vec2 eUV = min(ruv, 1.0 - ruv) / (uRUV.zw * uPx);           // texels to the raster edge
  col = mix(col, lin(vec3(0.36, 0.30, 0.24)), smoothstep(0.0, 0.02, vSk) * step(min(eUV.x, eUV.y), 2.0));
  diffuseColor.rgb = col;
}
`;

/** replaces <normal_fragment_begin> */
export const FRAG_NORMAL = /* glsl */`
float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
vec3 normal = normalize((viewMatrix * vec4(tN, 0.0)).xyz);
vec3 nonPerturbedNormal = normal;
`;
/** after <lights_fragment_end>: occlusion on sky light, a little on sun */
export const FRAG_AO = /* glsl */`
reflectedLight.indirectDiffuse *= tAO;
reflectedLight.directDiffuse *= mix(1.0, tAO, 0.35);
`;
