// Shader patches + custom materials for the 3D view.
// Every mesh in the scene stores its *unexaggerated* relief height in an `aH` attribute (per vertex, or per
// instance for InstancedMesh); the vertex shader lifts it by `aH * uEx`, so the relief slider is a uniform
// change only (no geometry rebuild).
import * as THREE from "three";
import { heightTexture, maskTexture, RASTER_UV } from "./relief";

export interface SharedUniforms {
  uEx: { value: number }; uNight: { value: number }; uLineW: { value: number }; uTime: { value: number };
  /** km per screen pixel per km of distance (2 tan(fov/2) / viewport height): ribbons keep a minimum pixel width */
  uPxK: { value: number };
  /** view-dependent lift (km) of draped overlays above the terrain (hides LOD / interpolation mismatch) */
  uDrape: { value: number };
  tH: { value: THREE.Texture | null }; tM: { value: THREE.Texture | null }; uRUV: { value: THREE.Vector4 }; uLandBase: { value: number };
}
export const makeShared = (): SharedUniforms => ({
  uEx: { value: 1 }, uNight: { value: 0 }, uLineW: { value: 1 }, uTime: { value: 0 }, uPxK: { value: 0.001 }, uDrape: { value: 0.002 },
  tH: { value: null }, tM: { value: null }, uRUV: { value: RASTER_UV.clone() }, uLandBase: { value: 0.003 },
});
/** fill the drape textures (shared with the terrain) */
export function initDrape(U: SharedUniforms, landBase: number) { U.tH.value = heightTexture(); U.tM.value = maskTexture(); U.uLandBase.value = landBase; }

export interface PatchOpts {
  key: string;
  side?: boolean;    // ribbons: aSide = perpendicular * true half width (km), aMinPx = minimum half width in screen px
  drape?: boolean;   // y comes from the DEM height texture at the vertex (exactly like the terrain), + uDrape lift
  vcol?: boolean;    // terrain: aCol (sRGB rgba8, a = hex-edge factor) multiplies diffuse, darkened at hex edges
  windows?: boolean; // city buildings: procedural lit windows at night + aGlow towers
  grow?: boolean;    // footprint grows with camera distance (uLineW), e.g. night glow pools
  hole?: { value: THREE.Vector3 }; // instanced: hide instances whose origin is within z of (x, y) (xz plane)
  night?: number;    // floodlit at night: emissive += diffuse * uNight * night
  lamp?: boolean;    // self-lit lamps: dim by day, bright at night
}

const PROJECT = /* glsl */`
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition.y += aH * uEx;
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`;
const WORLDPOS = /* glsl */`
vec4 worldPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  worldPosition = instanceMatrix * worldPosition;
#endif
worldPosition.y += aH * uEx;
worldPosition = modelMatrix * worldPosition;
`;

export function patch<M extends THREE.Material>(m: M, U: SharedUniforms, o: PatchOpts): M {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uEx = U.uEx; sh.uniforms.uNight = U.uNight; sh.uniforms.uLineW = U.uLineW; sh.uniforms.uPxK = U.uPxK;
    sh.uniforms.uDrape = U.uDrape; sh.uniforms.tH = U.tH; sh.uniforms.tM = U.tM; sh.uniforms.uRUV = U.uRUV; sh.uniforms.uLandBase = U.uLandBase;
    let decl = "attribute float aH;\nuniform float uEx;\nuniform float uLineW;\nuniform float uNight;\n";
    let begin = "vec3 transformed = vec3( position );\n";
    let proj = PROJECT, wp = WORLDPOS;
    if (o.grow) begin += "transformed.xz *= 0.6 + 0.4 * uLineW;\n";
    if (o.hole) { sh.uniforms.uHole = o.hole; decl += "uniform vec3 uHole;\n"; begin += "#ifdef USE_INSTANCING\nif (distance(vec2(instanceMatrix[3][0], instanceMatrix[3][2]), uHole.xy) < uHole.z) transformed = vec3(0.0);\n#endif\n"; }
    if (o.drape) {
      decl += "uniform sampler2D tH;\nuniform sampler2D tM;\nuniform vec4 uRUV;\nuniform float uLandBase;\nuniform float uDrape;\n"
        + "float drapeY(vec2 p) { vec2 du = (p - uRUV.xy) * uRUV.zw; float lf = textureLod(tM, du, 0.0).r; return lf >= 0.5 ? uLandBase + max(textureLod(tH, du, 0.0).r, 0.0) * uEx : 0.0; }\n";
      begin += "float yC = drapeY(position.xz);\n";
    } else begin += "float yC = position.y;\n";
    if (o.side) {
      decl += "attribute vec2 aSide;\nattribute float aMinPx;\nuniform float uPxK;\n";
      begin += `{ float hw = length(aSide); vec2 sd = aSide / max(hw, 1e-9);
        float dc = max(distance(cameraPosition, vec3(position.x, yC, position.z)), 1e-3);
        transformed.xz += sd * max(hw, aMinPx * dc * uPxK); }\n`;
    }
    if (o.drape) begin += "transformed.y = max(yC, drapeY(transformed.xz)) + uDrape + position.y;\n";
    if (o.vcol) { decl += "attribute vec4 aCol;\nvarying vec4 vCol;\n"; begin += "vCol = aCol;\n"; }
    if (o.windows) {
      decl += "attribute float aGlow;\nvarying float vGlow;\nvarying vec3 vWP;\nvarying vec3 vWN;\n";
      begin += "vGlow = aGlow;\n";
      proj += "\n#ifdef USE_INSTANCING\n vWN = normalize((instanceMatrix * vec4(objectNormal, 0.0)).xyz);\n#else\n vWN = objectNormal;\n#endif\n";
      wp += "\nvWP = worldPosition.xyz;\n";
    }
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\n" + decl)
      .replace("#include <begin_vertex>", begin)
      .replace("#include <project_vertex>", proj)
      .replace("#include <worldpos_vertex>", wp);
    let fdecl = "uniform float uNight;\n";
    if (o.vcol) {
      fdecl += "varying vec4 vCol;\n";
      sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        float eFade = 1.0 - smoothstep(0.08, 0.3, fwidth(vCol.a));
        diffuseColor.rgb *= pow(vCol.rgb, vec3(2.2)) * mix(1.0, 0.66, smoothstep(0.78, 1.0, vCol.a) * eFade);`);
    }
    if (o.windows) {
      fdecl += "varying float vGlow;\nvarying vec3 vWP;\nvarying vec3 vWN;\n";
      sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        {
          float sideF = 1.0 - smoothstep(0.25, 0.6, abs(vWN.y));
          // true-scale windows: ~3.6 m bays, 3.2 m storeys (world units are km); faded out where they would alias
          vec2 g = vec2((vWP.x + vWP.z) * 277.0, vWP.y * 312.5);
          float aaW = 1.0 - smoothstep(0.35, 0.8, max(fwidth(g.x), fwidth(g.y)));
          float win = mix(0.35, step(0.38, fract(g.x)) * step(0.42, fract(g.y)), aaW); // far away: the average of a facade
          float rnd = fract(sin(dot(floor(g), vec2(12.9898, 78.233))) * 43758.5453);
          float lit = mix(0.55, step(0.38 - 0.25 * vGlow, rnd), aaW);
          diffuseColor.rgb *= mix(1.0, 0.72, win * sideF * (1.0 - uNight));
          totalEmissiveRadiance += vec3(1.0, 0.72, 0.38) * win * lit * sideF * uNight * (1.3 + vGlow);
          totalEmissiveRadiance += mix(vec3(0.9, 0.62, 0.2), vec3(0.35, 0.85, 1.0), uNight) * vGlow * (0.18 + 0.7 * uNight) * (1.0 - sideF * 0.5);
        }`);
    }
    if (o.night || o.lamp) {
      const k = o.lamp ? "(0.12 + 2.2 * uNight)" : `(uNight * ${(o.night ?? 0).toFixed(3)})`;
      sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * ${k};`);
    }
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + fdecl);
  };
  m.customProgramCacheKey = () => "v3d-" + o.key;
  return m;
}

/** depth material for shadow casting with the same vertex lift */
export function depthMat(U: SharedUniforms, key: string) {
  return patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), U, { key: "depth-" + key });
}

// ---------- water ----------
export interface GridInfo { ox: number; oy: number; hw: number; rs: number; cols: number; rows: number }
export function waterMaterial(U: SharedUniforms, _coast: THREE.Texture, _g?: GridInfo) {
  // sea surface at y = 0; colour from the real bathymetry / shoreline raster (relief.ts): turquoise over shelves and
  // reefs, deep blue offshore, a faint surf line along the anti-aliased Natural Earth coast
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
    uDeep: { value: new THREE.Color("#163f66") }, uShallow: { value: new THREE.Color("#3f9cb5") },
    uSky: { value: new THREE.Color("#9cc4e4") }, uFoam: { value: new THREE.Color("#e8f2f2") },
    uRUV: { value: RASTER_UV.clone() }, tH: { value: null }, tM: { value: null },
  }]);
  uniforms.uTime = U.uTime; uniforms.uNight = U.uNight;
  uniforms.tH.value = heightTexture(); uniforms.tM.value = maskTexture();
  const m = new THREE.ShaderMaterial({
    uniforms, fog: true,
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uSunDir, uSunCol, uDeep, uShallow, uSky, uFoam;
      uniform vec4 uRUV; uniform sampler2D tH; uniform sampler2D tM; uniform float uTime, uNight;
      varying vec3 vW;
      vec2 wave(vec2 p, vec2 d, float k, float sp, float a) {
        float ph = dot(p, d) * k + uTime * sp; return d * cos(ph) * a * k;
      }
      void main() {
        vec2 uv = (vW.xz - uRUV.xy) * uRUV.zw;
        float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        float depth = max(-texture2D(tH, uv).r, 0.0) * inside + (1.0 - inside) * 1.0; // km
        float land = texture2D(tM, uv).r * inside;
        if (land > 0.5) discard; // land (terrain draws the exact shoreline)
        float sh = 1.0 - smoothstep(0.003, 0.05, depth);           // reef flats, lagoons, river mouths
        float shelf = 1.0 - smoothstep(0.06, 0.4, depth);          // continental shelf: a little lighter than the deep
        float dist = length(cameraPosition - vW);
        float fade = 1.0 - smoothstep(150.0, 2200.0, dist);
        vec2 p = vW.xz;
        vec2 s = wave(p, normalize(vec2(1.0, 0.37)), 0.93, 1.6, 0.3) + wave(p, normalize(vec2(-0.31, 1.0)), 1.71, 2.1, 0.2)
               + wave(p, normalize(vec2(0.69, -0.83)), 0.317, 0.9, 0.5) + wave(p, normalize(vec2(-1.0, -0.23)), 0.131, 0.6, 0.8)
               + wave(p, normalize(vec2(0.45, 0.89)), 2.93, 2.7, 0.12) + wave(p, normalize(vec2(-0.86, 0.5)), 4.1, 3.1, 0.08);
        vec3 n = normalize(vec3(-s.x * 0.18 * fade, 1.0, -s.y * 0.18 * fade));
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(n, V), 0.0), 4.0);
        vec3 base = mix(uDeep, mix(uDeep, uShallow, 0.45), shelf);
        base = mix(base, uShallow, sh * 0.8);
        base = mix(base, uShallow * vec3(1.05, 1.12, 1.0), smoothstep(0.75, 1.0, sh) * 0.35); // turquoise lagoons / reefs
        // surf line along the real shoreline, gently pulsing
        float foam = smoothstep(0.2, 0.48, land) * (0.6 + 0.4 * sin(uTime * 1.3 + (p.x + p.y) * 0.21));
        base = mix(base, uFoam * (1.0 - 0.75 * uNight), foam * 0.35);
        vec3 col = mix(base, uSky, fres * 0.22);
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(n, H), 0.0), 160.0) * 0.5 + pow(max(dot(n, H), 0.0), 24.0) * 0.06;
        col += uSunCol * spec * smoothstep(-0.05, 0.1, uSunDir.y);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  return m;
}

// ---------- sky dome ----------
export function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color("#3d6fb0") }, uHorizon: { value: new THREE.Color("#c9dcea") },
      uBottom: { value: new THREE.Color("#7f9bb3") }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunCol: { value: new THREE.Color("#fff3d8") }, uNight: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() { vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop, uHorizon, uBottom, uSunDir, uSunCol; uniform float uNight;
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = h > 0.0 ? mix(uHorizon, uTop, pow(smoothstep(0.0, 0.6, h), 0.8)) : mix(uHorizon, uBottom, smoothstep(0.0, -0.2, h));
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunCol * (pow(sd, 600.0) * 3.0 + pow(sd, 12.0) * 0.25) * step(0.0, h + 0.02);
        // stars at night
        vec3 q = floor(d * 380.0);
        float st = step(0.9965, hash(q)) * smoothstep(0.05, 0.3, h) * uNight;
        col += vec3(st);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
