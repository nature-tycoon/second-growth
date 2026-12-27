// The simulation owns the pack. Only the renderer distinguishes new snow from thaw.
import { Float32BufferAttribute, Vector4 } from 'three';

export const snow = {
  uSnow: { value: 0 }, uThaw: { value: 0 },
  uSnowSite: { value: null }, uSnowBounds: { value: new Vector4() }, uSnowNoise: { value: null },
};

let lastWorld;
export function updateSnow(game, dt) {
  const pack = game.snow || 0;
  // Saved weather identifies the phase even if no previous frame exists. Ease both
  // continuously, so new snow fills bare ground without switching masks in one frame.
  const thaw = game.weather !== 'snow' ? 1 : 0;
  const k = game.world === lastWorld ? Math.min(1, dt * 1.5) : 1;
  lastWorld = game.world;
  // Keep the thaw mask until the last snow is invisible. Reset it before
  // the next storm so the first flakes never reproduce the old patches.
  snow.uSnow.value += (pack - snow.uSnow.value) * k;
  if (!pack && snow.uSnow.value <= .01) snow.uThaw.value = 0;
  else snow.uThaw.value += (thaw - snow.uThaw.value) * k;
}

// RG at tile centres. Winter canopy includes the tree itself and its neighbours.
// Neighbouring crowns shade gaps, but a closed stand intercepts most of the fall.
export function snowSite(data, k, canopy, neighbours, elevation, south) {
  const dense = Math.max(0, (canopy - .35) / .65);
  const shade = neighbours * (1 - dense);
  const sun = Math.max(-1, Math.min(1, south * 1.4));
  const exposure = .44 + .29 * sun - .3 * shade - .07 * elevation;
  data[2 * k] = Math.round(255 * (.95 + .05 * elevation - .55 * dense));
  data[2 * k + 1] = Math.round(255 * Math.max(.07, exposure + (.81 - exposure) * dense));
}

// One world-space pattern across the ground, plant meshes and distant tree cards.
// Rotate the fine field against the broad one. Warp the sample point to keep the
// outlines from tracing tile edges. None of this variation affects a fresh fall.
export const SNOW_GLSL = `
uniform float uSnow, uThaw;
uniform sampler2D uSnowSite, uSnowNoise;
uniform vec4 uSnowBounds;
vec2 snowSiteAt(vec2 p) {
  if (uThaw < 0.001) return vec2(texture2D(uSnowSite, (p - uSnowBounds.xy) * uSnowBounds.zw).r, 1.0);
  vec3 drift = texture2D(uSnowNoise, p * 0.037).rgb - 0.5;
  vec2 uv = (p - uSnowBounds.xy + drift.gb * (0.65 * uThaw)) * uSnowBounds.zw;
  vec2 site = texture2D(uSnowSite, uv).rg;
  vec2 q = mat2(0.093, 0.051, -0.051, 0.093) * p;
  vec3 edge = texture2D(uSnowNoise, q + drift.gb * 0.06).rgb - 0.5;
  float threshold = clamp(site.g + dot(drift.rb, vec2(0.29, 0.12))
                         + dot(edge.rb, vec2(0.19, 0.075)), 0.095, 0.89);
  float left = smoothstep(threshold - 0.085, threshold + 0.085, uSnow);
  return vec2(site.r, mix(1.0, left, uThaw));
}
`;

export function crownSnow(xz, up, height, strength = .95) {
  return `
    vec2 site = snowSiteAt(${xz});
    float load = uSnow * site.y;
    float dust = load * ${strength.toFixed(2)} * smoothstep(0.25, 0.8, ${up}) * 0.85 * (0.75 + 0.4 * ${height});
    float deep = smoothstep(0.6, 1.0, load) * smoothstep(0.1, 0.6, ${up}) * 0.57 * (0.8 + 0.25 * ${height});
    diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW_RGB}, min(max(dust * 1.15, deep), 0.8));`;
}

export const SNOW_RGB = 'vec3(0.99, 1.0, 1.04)';

// Normalize each crown separately: a short cedar and a tall fir share the same gradient.
export function snowCrown(geometry) {
  geometry.computeBoundingBox();
  const pos = geometry.attributes.position, { min, max } = geometry.boundingBox;
  const span = Math.max(.001, max.y - min.y), height = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) height[i] = (pos.getY(i) - min.y) / span;
  geometry.setAttribute('aSnowHeight', new Float32BufferAttribute(height, 1));
  return geometry;
}

// Everything catches snow on its upward-facing surfaces; tree crowns hold a little more up high.
export function withSnowTops(mat, strength = 1, { crown = false } = {}) {
  const prev = mat.onBeforeCompile;
  const baseKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(mat, shader, renderer);
    Object.assign(shader.uniforms, snow);
    shader.vertexShader = 'varying float vSnowUp;\nvarying vec2 vSnowXZ;\n' + shader.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec3 snN = objectNormal;
      #ifdef USE_INSTANCING
        snN = mat3(instanceMatrix) * snN;
      #endif
      vSnowUp = normalize(mat3(modelMatrix) * snN).y;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vSnowXZ = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xz;
      #else
        vSnowXZ = (modelMatrix * vec4(transformed, 1.0)).xz;
      #endif`);
    if (crown) shader.vertexShader = 'attribute float aSnowHeight;\nvarying float vSnowHeight;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSnowHeight = aSnowHeight;');
    shader.fragmentShader = `${SNOW_GLSL}\nvarying float vSnowUp;\nvarying vec2 vSnowXZ;\n` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (uSnow > 0.01) {
        ${crown ? crownSnow('vSnowXZ', 'vSnowUp', 'vSnowHeight', strength) : `
        vec2 site = snowSiteAt(vSnowXZ);
        float snCover = uSnow * site.x * site.y * ${strength.toFixed(2)} * smoothstep(0.25, 0.8, vSnowUp);
        diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW_RGB}, min(snCover, 0.9));`}
      }`);
    if (crown) shader.fragmentShader = 'varying float vSnowHeight;\n' + shader.fragmentShader;
  };
  mat.customProgramCacheKey = () => baseKey + '|snow' + strength + (crown ? ':crown-gradient' : '');
  return mat;
}
