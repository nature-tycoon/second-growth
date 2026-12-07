// Cloud shadows: soft patches of shade drifting across the valley with the wind. One set of
// shared uniforms drives every lit material; only direct sunlight is blocked, so the shaded
// ground keeps its sky light (as real cloud shadows do). Few and small on clear days, large
// and frequent under a cloudy sky.

import { Vector2, Vector4, Color } from 'three';
import { mist, MIST_GLSL } from './valley-mist.js';

export const haze = {
  uHazeOrigin: { value: new Vector2() },
  uHazeDir: { value: new Vector2() },
  uHazeSpan: { value: 1 },
  uHazeColor: { value: new Color('#b9cdcf') },
  uHazeAmount: { value: 0 },
  // The far edge of the drawn land melts into the haze, which is also the backdrop behind the
  // canvas (backdrop.js): the land's rectangle (x0, z0, x1, z1) and how many tiles the melt takes
  // (0 turns it off: eye level, which has its own fog and sky). Only the edges facing away from
  // the camera melt, so the near soil walls of the diorama stay.
  uLand: { value: new Vector4(0, 0, 1, 1) },
  uMelt: { value: 0 },
  uMeltColor: { value: new Color() }, // (the haze nudged toward the land's own tone: scene.js)
  // The season's tint, the savanna's dry glare, the golden hour's warmth and the night's darker,
  // bluer light, as one multiplier on every lit material's diffuse light (scene.js WASH_*). They
  // used to be washes painted over the whole picture on the 2D layer, which greyed the highlights;
  // as light, highlights stay bright and the water's sparkle (specular) keeps through the night.
  // (1, 1, 1) at eye level, which never had the washes. The haze and melt colours carry it too.
  uLightTint: { value: new Color(1, 1, 1) },
};

// How far into the haze a point near the far edge has melted (0..1), in JS for checks: the same
// sum the shaders do (MELT_GLSL). dir: the haze direction, away from the camera.
export function meltAt(x, z, land, melt, dir) {
  if (!(melt > 0)) return 0;
  const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const e = [x - land.x, z - land.y, land.z - x, land.w - z], f = [-dir.x, -dir.y, dir.x, dir.y];
  let m = 0;
  for (let k = 0; k < 4; k++) m = Math.max(m, ss(0.2, 0.6, f[k]) * (1 - ss(0, melt, e[k])));
  return m;
}

export const sky = {
  uCloudT: { value: 0 },       // seconds of drift
  uCloudCover: { value: 0.25 }, // 0 = clear sky .. 1 = overcast
  uCloudAmt: { value: 0 },     // how much sun a cloud blocks (0 turns the effect off)
};

// Under the sea (the reef map): everything below the surface is seen through water. Sunlight on
// the seabed ripples into a moving net of caustics, and the deeper it is, the more the water
// soaks up the reds and veils it in blue-green. Off (uSeaOn 0) on every other map.
export const sea = {
  uSeaOn: { value: 0 },
  uSeaY: { value: 0 },                  // height of the sea surface, in scene units
  uSeaShallow: { value: [0.1, 0.42, 0.42] }, // the colour the water scatters over the shallows...
  uSeaDeep: { value: [0.02, 0.16, 0.3] },   // ...and in deep water
  uSeaLight: { value: [1, 1, 1] },          // how bright the daylight is (the water's own colour dims at dusk)
  uSeaMurk: { value: 0 },                   // a flood plume clouding the water (0 clear .. 1 murky green-brown)
};

// The cloud field itself, shared with the eye-level sky (eye-sky.js), so the clouds overhead are
// the ones whose shadows drift over the ground below them.
export const CLOUD_NOISE = `
  float clH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float clN(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(clH(i), clH(i + vec2(1.0, 0.0)), f.x), mix(clH(i + vec2(0.0, 1.0)), clH(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float cloudNoise(vec2 xz, float t) {
    vec2 p = xz / 9.0 + t * vec2(0.04, 0.016); // clouds a few tiles to a dozen across, drifting ~0.4 tiles/s
    return clN(p) * 0.58 + clN(p * 2.07 + 3.7) * 0.28 + clN(p * 4.3 + 9.1) * 0.14;
  }
  float cloudEdge(float cover) { return 0.76 - cover * 0.42; }
`;

// (needs uHazeDir declared before it)
export const MELT_GLSL = `
  uniform vec4 uLand;
  uniform float uMelt;
  uniform vec3 uMeltColor;
  // (meltAt above is this in JS)
  float landMelt(vec2 xz) {
    if (uMelt <= 0.0) return 0.0;
    vec4 e = vec4(xz.x - uLand.x, xz.y - uLand.y, uLand.z - xz.x, uLand.w - xz.y);
    vec4 m = smoothstep(0.2, 0.6, vec4(-uHazeDir, uHazeDir)) * (1.0 - smoothstep(0.0, uMelt, e));
    return max(max(m.x, m.y), max(m.z, m.w));
  }
`;

const CLOUD_GLSL = `
  uniform float uCloudT, uCloudCover, uCloudAmt;
  uniform float uSeaOn, uSeaY, uSeaMurk;
  uniform vec3 uSeaShallow, uSeaDeep, uSeaLight;
  uniform vec2 uHazeOrigin, uHazeDir;
  uniform float uHazeSpan, uHazeAmount;
  uniform vec3 uHazeColor, uLightTint;
  ${MELT_GLSL}
  varying vec2 vCloudXZ;
  varying float vSeaY;
  // caustics: two warped interference patterns, kept where they're brightest, so the light gathers
  // into thin bright lines that drift and re-knot
  float seaCaustic(vec2 p, float t) {
    p *= 1.35;
    vec2 q = p + vec2(sin(p.y * 1.3 + t * 0.6), cos(p.x * 1.1 - t * 0.5)) * 0.7;
    float a = abs(sin(q.x * 2.1 + t * 0.8) + sin(q.y * 2.3 - t * 0.7));
    float b = abs(sin((q.x + q.y) * 1.7 - t * 0.9) + sin((q.x - q.y) * 1.9 + t * 0.6));
    return pow(1.0 - min(a, b) * 0.5, 7.0);
  }
  ${CLOUD_NOISE}
  ${MIST_GLSL}
  float cloudShade(vec2 xz) {
    float n = cloudNoise(xz, uCloudT), edge = cloudEdge(uCloudCover);
    return smoothstep(edge - 0.05, edge + 0.05, n);
  }
`;

export function withClouds(mat) {
  const prev = mat.onBeforeCompile;
  const baseKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(mat, shader, renderer);
    Object.assign(shader.uniforms, sky);
    Object.assign(shader.uniforms, sea);
    Object.assign(shader.uniforms, haze);
    Object.assign(shader.uniforms, mist);
    shader.vertexShader = 'varying vec2 vCloudXZ;\nvarying float vSeaY;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 clW = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        clW = instanceMatrix * clW;
      #endif
      clW = modelMatrix * clW;
      vCloudXZ = clW.xz; vSeaY = clW.y;`);
    shader.fragmentShader = CLOUD_GLSL + shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directDiffuse *= uLightTint;
      reflectedLight.indirectDiffuse *= uLightTint;
      if (uCloudAmt > 0.001) {
        float clS = 1.0 - uCloudAmt * cloudShade(vCloudXZ);
        reflectedLight.directDiffuse *= clS;
        reflectedLight.directSpecular *= clS;
      }
      float seaD = uSeaOn * max(0.0, uSeaY - vSeaY);
      if (seaD > 0.0) {
        float ca = seaCaustic(vCloudXZ, uCloudT);
        // fading with depth, and as the lines shrink toward a pixel (zoomed out, or far off), where
        // they'd only draw a bright, busy mesh over the floor
        float caPx = length(fwidth(vCloudXZ));
        reflectedLight.directDiffuse *= 0.85 + ca * 0.9 * exp(-seaD * 0.75) * (1.0 - 0.7 * smoothstep(0.015, 0.08, caPx));
        reflectedLight.directSpecular *= 0.3;
      }`).replace('#include <opaque_fragment>', `if (seaD > 0.0) {
        // the water drinks the reds first, then the greens, and scatters its own colour back in
        vec3 absorb = exp(-seaD * vec3(0.36, 0.1, 0.07));
        float scat = 1.0 - exp(-seaD * (0.26 + uSeaMurk * 0.7));
        vec3 seaCol = mix(mix(uSeaShallow, uSeaDeep, clamp(seaD * 0.3, 0.0, 1.0)), vec3(0.26, 0.36, 0.26), uSeaMurk * 0.7);
        outgoingLight = outgoingLight * absorb + seaCol * uSeaLight * scat;
      }
      // morning valley mist in the hollows (valley-mist.js), under the haze and the far edge's melt,
      // so the backdrop still matches the land's edge (0058)
      if (uMistOn > 0.0) outgoingLight = mix(outgoingLight, uMistColor, valleyMist(vec3(vCloudXZ.x, vSeaY, vCloudXZ.y)));
      // Orthographic views have no perspective falloff: veil only scenery beyond the focus.
      float hzDepth = dot(vCloudXZ - uHazeOrigin, uHazeDir) / max(1.0, uHazeSpan);
      float hzAmount = smoothstep(0.1, 1.0, hzDepth) * uHazeAmount;
      outgoingLight = mix(outgoingLight, uHazeColor, hzAmount);
      outgoingLight = mix(outgoingLight, uMeltColor, landMelt(vCloudXZ));
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => baseKey + '|clouds:haze';
  return mat;
}

// The blob and contact shadows on the ground are unlit (MeshBasicMaterial) and drawn over the
// misted ground, so they fade with the mist there (valley-mist.js, 0065), or every deer and shrub
// would sit on a crisp dark pool in a white bank.
export function withMistFade(mat) {
  const prev = mat.onBeforeCompile;
  const baseKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(mat, shader, renderer);
    Object.assign(shader.uniforms, mist);
    shader.vertexShader = 'varying vec3 vMistW;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 mfW = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mfW = instanceMatrix * mfW;
      #endif
      vMistW = (modelMatrix * mfW).xyz;`);
    shader.fragmentShader = 'varying vec3 vMistW;\n' + CLOUD_NOISE + MIST_GLSL + shader.fragmentShader.replace('#include <alphatest_fragment>', `if (uMistOn > 0.0) diffuseColor.a *= 1.0 - valleyMist(vMistW);
      #include <alphatest_fragment>`);
  };
  mat.customProgramCacheKey = () => baseKey + '|mistFade';
  return mat;
}
