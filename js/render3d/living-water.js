// How clear water looks: creeks, rivers, ponds and marshes (floodwater has its own look, terrain-materials.js
// floodLook). Drawing only. Two layers share the water's one mesh (water-build.js):
//   the bed layer, drawn straight after the ground, multiplies it: each colour of light is taken up with
//     depth by the map's own water colour (reds first in clear water, blues first in Sumatra's tea-brown peat
//     water), and sunlight gathers into moving lines on the bottom of clear shallows;
//   the surface, on the game's lit material (so night, weather, clouds, mist and haze reach it as they do the
//     land), adds the water's own colour, silt, and a reflected sky broken up by ripples worked out per pixel.
// Ripples ride the current: two copies half a cycle apart, each unseen as it starts over (Vlachos, "Water Flow in
// Portal 2", 2010). They're laid on the map, not along the channel, so confluences and pond mouths have no seam.
// Decision 0075.

import { RAIN_RIPPLES } from './rain-ripples.js';
import * as THREE from 'three';
import { haze, MELT_GLSL, CLOUD_NOISE } from './atmosphere.js';
import { mist, MIST_GLSL } from './valley-mist.js';

const N = 256;
let shared = null;
// Ripple slopes in red and green, the web of light in blue. It tiles, so every wave runs a whole number of times.
export function rippleTexture() {
  if (shared) return shared;
  let s = 7; const rand = () => (s = s * 16807 % 2147483647) / 2147483647; // (its own fixed stream: never the game's)
  const sin = new Float32Array(N), D = new Uint8Array(N * N * 4), H = new Float32Array(N * N);
  for (let i = 0; i < N; i++) sin[i] = Math.sin(i / N * Math.PI * 2);
  for (let i = 0; i < 44; i++) {
    const k = 2 + rand() ** 1.6 * 17, a = rand() * Math.PI * 2;
    const kx = Math.round(k * Math.cos(a)), ky = Math.round(k * Math.sin(a)), p = Math.floor(rand() * N), h = 1 / k ** 1.15;
    for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) H[o] += h * sin[(kx * x + ky * y + p) & (N - 1)];
  }
  const pts = Array.from({ length: 30 }, () => [rand(), rand()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4, at = (i, j) => H[(j & (N - 1)) * N + (i & (N - 1))];
    D[o] = Math.max(0, Math.min(255, 127.5 + (at(x + 1, y) - at(x - 1, y)) * 230));
    D[o + 1] = Math.max(0, Math.min(255, 127.5 + (at(x, y + 1) - at(x, y - 1)) * 230));
    // (the lines between cells, bent a little so none runs straight)
    const u = x / N + 0.03 * sin[y * 2 & (N - 1)], v = y / N + 0.03 * sin[x * 2 & (N - 1)];
    let a = 9, b = 9;
    for (const [px, py] of pts) {
      let i = Math.abs(u - px) % 1, j = Math.abs(v - py) % 1;
      i = Math.min(i, 1 - i); j = Math.min(j, 1 - j);
      const d = Math.sqrt(i * i + j * j);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    D[o + 2] = 255 * (1 - Math.min(1, (b - a) / 0.13)) ** 2.2;
    D[o + 3] = 255;
  }
  shared = new THREE.DataTexture(D, N, N);
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping;
  shared.minFilter = THREE.LinearMipmapLinearFilter; shared.magFilter = THREE.LinearFilter;
  shared.generateMipmaps = true; shared.anisotropy = 4; shared.needsUpdate = true;
  return shared;
}

const VERT = `
attribute float aDepth; attribute vec2 aFlow; attribute vec2 aCurrent; attribute float aQual;
attribute float aRound; attribute float aRibbon; attribute float aWhite; attribute float aMarsh;
varying float vDepth; varying vec2 vFlow; varying vec2 vCurrent; varying float vQual;
varying float vRound; varying float vRibbon; varying float vWhite; varying float vMarsh; varying vec2 vWXZ;
`;
const VERT_SET = 'vDepth = aDepth; vFlow = aFlow; vCurrent = aCurrent; vQual = aQual; vRound = aRound; vRibbon = aRibbon; vWhite = aWhite; vMarsh = aMarsh; vWXZ = position.xz;';
// Marsh water (aMarsh, 1 over a marsh, 0 over every other water) stands still among its stems and is steeped in
// their dead leaves: brown to look into, dull on top, with hardly a glint. Everything here falls away at 0.
const FRAG = `
const vec3 MARSH_STAIN = vec3(1.6, 2.4, 4.6);
uniform float uTime; uniform sampler2D uRipple; uniform sampler2D uNoiseW;
varying float vDepth; varying vec2 vFlow; varying vec2 vCurrent; varying float vQual;
varying float vRound; varying float vRibbon; varying float vWhite; varying float vMarsh; varying vec2 vWXZ;
// Depth measured from the waterline as drawn: rounded where the tiles would step (at most 0.07 of depth, past which
// the ground hides it), and a one-tile creek's own ribbon edge (creek-ribbon.js, 0055).
float shoreDepth() {
  float d = min(max(min(vDepth, vRound), vDepth - 0.07), vRibbon);
  // Break up straight facets with the same small coves and fine indentations
  // on the bed and the reflection. Fixed to the bank, never carried by flow.
  // Keep a continuous wet fringe even at a narrow mouth or shallow crossing.
  if (d > 0.0 && d < 0.16) {
    vec3 bank = texture2D(uNoiseW, vWXZ * 0.105).rgb;
    float inset = 0.065 * smoothstep(0.16, 0.84, bank.r * 0.74 + bank.b * 0.26);
    d -= min(d * 0.86, inset) * (1.0 - smoothstep(0.055, 0.16, d));
  }
  return d;
}
float murkOf() { return 1.0 - smoothstep(0.2, 0.56, vQual); } // (the simulation's waterQ: 0.6 and up runs clear)
// How far the water carries a ripple in a cycle, in tiles: a creek's middle runs, its edges drag.
vec2 drift(float d) { return vFlow * (0.35 + 1.15 * smoothstep(0.02, 0.35, d)) + vec2(0.05, 0.03); }
// Ripple slopes (xy) and the web (z) riding the current. sc: tiles to texture.
vec3 riding(vec2 p, vec2 move, float sc, float rate, float off) {
  float t = uTime * rate + off, a = fract(t), b = fract(t + 0.5);
  vec3 m = texture2D(uRipple, (p - move * (a - 0.5)) * sc + floor(t) * vec2(0.37, 0.61)).xyz;
  vec3 n = texture2D(uRipple, (p - move * (b - 0.5)) * sc + floor(t + 0.5) * vec2(0.37, 0.61) + 0.43).xyz;
  float w = abs(1.0 - 2.0 * a);
  vec3 r = mix(m, n, w);
  // (half of each is flatter than all of either: evened out, or the whole surface would pulse)
  return vec3((r.xy * 2.0 - 1.0) / sqrt(w * w + (1.0 - w) * (1.0 - w)), r.z);
}
`;

// Light taken up by the water, by colour, for each unit of depth: least for the water's own hue.
export const ABSORB = 5.5;

export function bedMaterial(time, noise, sun) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uNoiseW: { value: noise }, uRipple: { value: rippleTexture() }, uSunny: sun, ...haze, ...mist },
    // (not `transparent`, so it's drawn among the solid things, straight after the ground (renderOrder, water-build.js):
    // it stains the bed only. Drawn later it stained lily pads, fish and wading legs by the whole depth below them)
    vertexColors: true, transparent: false, depthWrite: false, toneMapped: false,
    // (what's already drawn, times twice this: so gathered sunlight can brighten the bed as well as shade it)
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: VERT + `varying vec3 vTint; varying vec3 vAt;
      void main() { ${VERT_SET} vTint = color.rgb; vAt = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec2 uHazeDir; uniform float uSunny; varying vec3 vTint; varying vec3 vAt;
      ${FRAG} ${CLOUD_NOISE} ${MIST_GLSL} ${MELT_GLSL}
      void main() {
        float d = shoreDepth();
        if (d <= 0.0) discard;
        float murk = murkOf();
        vec3 hue = vTint / max(max(vTint.r, vTint.g), max(vTint.b, 0.001));
        vec3 through = exp(-d * ((1.15 - hue) * ${ABSORB.toFixed(1)} + murk * vec3(3.0, 5.0, 9.0) + vMarsh * MARSH_STAIN));
        // (morning mist and the melting far edge lie over the bed: leave them be, 0058, 0065)
        float veil = landMelt(vWXZ);
        if (uMistOn > 0.0) veil = max(veil, valleyMist(vAt));
        #ifndef LIGHT_DETAIL
          // At full night the sun contributes exactly zero. Keep the depth tint, skip the web.
          if (uSunny > 0.0) {
            // two webs sliding across each other, brightest where they cross: lines that knot and part
            float t = uTime * 0.011;
            vec2 g = vec2(0.0);
            #ifndef WATER_FAST
              g = riding(vWXZ, drift(d), 0.13, 0.3, 0.0).xy * 0.16;
            #endif
            float c1 = texture2D(uRipple, (vWXZ + g) * 0.27 + vec2(t, t * 0.6)).b, c2 = texture2D(uRipple, (vWXZ.yx - g) * 0.225 + vec2(-t * 0.8, t) + 0.37).b, c = (c1 + c2) * 0.4 + c1 * c2 * 1.6;
            // (fading as the lines shrink toward a pixel)
            float seen = smoothstep(0.02, 0.12, d) * exp(-d * 1.3) * (1.0 - murk * 0.85) * (1.0 - vMarsh) * uSunny * (1.0 - smoothstep(0.03, 0.09, fwidth(vWXZ.x) + fwidth(vWXZ.y)));
            seen *= 1.0 - 0.85 * smoothstep(0.9, 1.8, vTint.r / max(vTint.b, 0.001)); // (nor does much sun reach the bottom of brown water)
            seen *= pow(1.0 - min(veil, 1.0), 3.0); // (mist scatters the beams that make the lines)
            through *= mix(vec3(1.0), vec3(0.72, 0.75, 0.77) + c * vec3(2.3, 2.4, 2.3) * (0.3 + texture2D(uNoiseW, vWXZ * 0.09 + t).r), seen);
          }
        #endif
        // (this multiplies the picture as shown, after its display curve, so it takes the curve too)
        gl_FragColor = vec4(0.5 * pow(max(mix(through, vec3(1.0), veil), 0.0), vec3(0.6)), 1.0);
      }`,
  });
  return mat;
}

// The surface, over a lit material whose vertices already bob (waves). sky: the colour of the sky's light.
export function surfaceLook(mat, time, noise, rain) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    Object.assign(shader.uniforms, { uTime: time, uNoiseW: { value: noise }, uRipple: { value: rippleTexture() }, uRain: rain });
    shader.vertexShader = VERT + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_SET}`)
      // (still at the bank, so the waterline doesn't wander)
      .replace('transformed.y +=', 'transformed.y += smoothstep(0.0, 0.16, aDepth) *');
    shader.fragmentShader = 'uniform float uRain;\n' + RAIN_RIPPLES + FRAG + shader.fragmentShader
      .replace('#include <color_fragment>', `
      float shoreD = shoreDepth(), murk = murkOf(), speed = length(vFlow);
      if (shoreD <= 0.0) discard;
      // Overhead, a partially silty pond can read as a brown patch in the middle of the sky.
      // Keep the silt attenuation, but let more of the water colour through at intermediate quality.
      float still = isOrthographic ? (1.0 - min(1.0, speed * 1.6)) * (1.0 - vMarsh) : 0.0;
      float pigment = mix(murk, murk * murk, still);
      float silt = texture2D(uNoiseW, vWXZ * 0.3 + uTime * vec2(0.005, 0.003)).r;
      // the water's own colour: dark and clear, or warm with silt, so a creek visibly clears as its banks grow back
      diffuseColor.rgb = mix(vColor.rgb * mix(vec3(0.36, 0.5, 0.5), vec3(0.75), smoothstep(0.9, 1.8, vColor.r / max(vColor.b, 0.001))), vec3(0.26, 0.185, 0.08) * (0.8 + 0.4 * silt), pigment * 0.85);
      // (a marsh: tea-brown, a little thicker here than there with rotting leaves)
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.034, 0.031, 0.014) * (0.55 + 0.8 * silt), vMarsh * 0.92 * (1.0 - murk * 0.2));
      float body = 1.0 - exp(-shoreD * mix(0.6 + 1.9 * vColor.a * vColor.a + 4.0 * vMarsh, 13.0, murk));`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      vec2 glitter = vec2(0.0); float sheen = 0.0;
      {
        vec2 move = drift(shoreD);
        // gusts: still water is glassy here and ruffled there; running water is broken everywhere
        sheen = smoothstep(0.36, 0.64, texture2D(uNoiseW, vWXZ * 0.031 + uTime * vec2(0.006, 0.004)).r);
        float gust = mix(0.22 + 1.45 * sheen, 1.0, min(1.0, speed * 1.6)) * (1.0 - 0.5 * vMarsh);
        // Leave small ripples between gusts, even where the sun doesn't catch them.
        gust += 0.8 * still * (1.0 - sheen);
        vec3 big = riding(vWXZ, move * 1.6, 0.115, 0.22, silt * 0.25);
        vec2 slope = big.xy * 0.62;
        #ifndef LIGHT_DETAIL
          vec3 fine = riding(vWXZ.yx * vec2(1.0, -1.0), vec2(move.y, -move.x), 0.41, 0.4, 0.3 + silt * 0.25);
          slope += vec2(-fine.y, fine.x) * 0.38;
          #ifndef WATER_FAST
          if (speed > 0.0) {
            // threads drawn out along the current. Where the channel's own coordinates bunch up (a pond's mouth,
            // the end of a stretch) they'd squeeze into stripes, so they go
            vec2 q = vCurrent * vec2(0.5, 1.0);
            float bunch = (length(dFdx(vCurrent)) + length(dFdy(vCurrent))) / max(1e-5, length(dFdx(vWXZ)) + length(dFdy(vWXZ)));
            float w = smoothstep(0.25, 0.6, speed) * (1.0 - smoothstep(1.25, 1.8, bunch));
            vec2 s = riding(q, vec2(length(move) * 0.5, 0.0), 0.3, 0.3, 0.6).xy;
            vec2 f = vFlow / max(speed, 0.01);
            slope = mix(slope, slope * 0.75 + (f * s.x * 0.5 + vec2(-f.y, f.x) * s.y) * 0.5, w);
          }
          #endif
        #endif
        // (riffles: a current running thin over its bed stands up in steeper ripples)
        slope *= 1.0 + 0.9 * smoothstep(0.3, 0.7, speed) * (1.0 - smoothstep(0.12, 0.32, shoreD));
        glitter = slope * 0.45 * gust;
        #ifndef LIGHT_DETAIL
          glitter += vec2(-fine.y, fine.x) * 0.42 * gust;
        #endif
        slope *= (0.21 + 0.15 * speed + 0.06 * uRain) * gust * smoothstep(0.0, 0.07, shoreD);
        if (uRain > 0.01) slope += rainSlope(vWXZ + 0.012 * big.xy, uTime) * uRain * smoothstep(0.0, 0.045, shoreD);
        normal = normalize((viewMatrix * vec4(-slope.x, 1.0, -slope.y, 0.0)).xyz);
      }`)
      .replace('#include <opaque_fragment>', `
      {
        vec3 eye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition), up = viewMatrix[1].xyz;
        float fres = 0.02 + 0.98 * pow(1.0 - clamp(dot(normal, eye), 0.0, 1.0), 5.0);
        float high = clamp(dot(reflect(-eye, normal), up), 0.0, 1.0);
        // The light the land gets here (night, weather, golden hour), read back from the shading, lights the sky seen
        // in the water: pale toward the skyline, deep overhead, and near a bank the dark of what grows there.
        vec3 own = max(diffuseColor.rgb, vec3(0.002));
        vec3 skyLit = reflectedLight.indirectDiffuse / own, sunLit = reflectedLight.directDiffuse / own;
        vec3 air = (skyLit + sunLit * 0.12) * 2.1;
        vec3 image = air * mix(vec3(0.58, 0.74, 0.84), vec3(0.07, 0.19, 0.29), smoothstep(0.3, 0.82, high));
        image = mix(image, air * vec3(0.10, 0.13, 0.08), 0.6 * (1.0 - smoothstep(0.04, 0.3, shoreD)) * smoothstep(0.95, 0.5, high));
        // (silt and peat colour what comes back off the water too: a brown river stays brown under a blue sky)
        float stained = max(murk, smoothstep(0.9, 1.8, vColor.r / max(vColor.b, 0.001)));
        vec3 stain = mix(vColor.rgb / max(max(vColor.r, vColor.g), max(vColor.b, 0.001)), vec3(1.0, 0.8, 0.5), murk);
        image = mix(image, dot(image, vec3(0.3, 0.5, 0.2)) * (stain * 0.75 + 0.35), stained * 0.75);
        // (a marsh gives back a dull, greyed sky, soft and uneven: black water here, a pale bloom on it there)
        image = mix(image, dot(image, vec3(0.3, 0.5, 0.2)) * vec3(0.94, 0.97, 0.86) * (0.4 + 0.6 * sheen + 0.3 * silt), vMarsh * 0.8);
        float mirror = clamp(fres * 2.2 + 0.24, 0.0, 0.9) * (1.0 - 0.1 * vMarsh);
        vec3 col = (skyLit + sunLit) * own * body * (1.0 - mirror) + image * mirror + min(reflectedLight.directSpecular, vec3(1.4)) * 0.6 * (1.0 - 0.9 * vMarsh);
        // the sun caught on the steepest little faces: a glitter that comes and goes as the ripples pass
        #if NUM_DIR_LIGHTS > 0 && !defined(LIGHT_DETAIL)
        {
          vec3 face = normalize((viewMatrix * vec4(-glitter.x * 1.5, 1.0, -glitter.y * 1.5, 0.0)).xyz);
          float g = pow(clamp(dot(face, normalize(directionalLights[0].direction + eye)), 0.0, 1.0), 420.0);
          col += sunLit * g * 1.3 * smoothstep(0.03, 0.12, shoreD) * (1.0 - murk * 0.5) * (1.0 - 0.95 * vMarsh);
        }
        #endif
        float alpha = clamp(body * 0.92 * (1.0 - mirror) + mirror, 0.0, 1.0);
        float broken = 0.0;
        // falling water (a waterfall's lip and pool, a steep cascade): white streaks and boiling foam
        if (vWhite > 0.01) {
          vec2 p = vCurrent;
          float s1 = texture2D(uNoiseW, vec2(p.x * 0.5 - uTime * 0.8, p.y * 2.2)).r;
          float s2 = texture2D(uNoiseW, vec2(p.x * 1.1 - uTime * 1.3, p.y * 4.6 + 0.37)).r;
          float boil = texture2D(uNoiseW, vWXZ * 1.6 + vec2(uTime * 0.05, -uTime * 0.04)).r;
          broken = max(broken, vWhite * (0.5 + 0.45 * smoothstep(0.35, 0.75, (s1 + s2) * 0.5 + (boil - 0.5) * 0.3)));
        }
        col = mix(col / max(alpha, 0.05), (skyLit + sunLit) * 0.72, broken);
        alpha = max(alpha, broken);
        outgoingLight = col;
        diffuseColor.a = alpha * smoothstep(0.0, 0.05, shoreD);
      }
      #include <opaque_fragment>`);
  };
  const key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '-water-surface';
  return mat;
}
