// Morning valley mist (0065): radiation fog. On a calm, clear night the ground cools, the air
// against it cools with it and condenses, and the cold, heavy air drains downhill: by dawn a soft
// white layer lies in the hollows and along the creeks and ponds, with the trees and the higher
// ground standing out of it. The sun burns it off by mid-morning, the slopes first and the
// bottoms last. Drawing only: nothing in the simulation knows about it.
//
// How it is drawn: no particles and no extra pass. One small texture over the land's corner grid
// holds, for each corner, the mist's floor (the lowest ground round about, smoothed) and how
// thick the layer is there (thicker in hollows and next to water). Every lit material already
// goes through withClouds (atmosphere.js), whose fragment patch measures how far the view ray
// runs through the layer below its top and mixes toward the mist's lit colour by that much.
// Off (uMistOn 0) on every morning without mist, so the patch costs one uniform test then.

import * as THREE from 'three';
import { LEVEL, BORDER, isWater } from '../config.js';
import { hash2 } from '../rng.js';

export const mist = {
  uMistOn: { value: 0 },
  uMistMap: { value: null },
  uMistGrid: { value: new THREE.Vector4(0, 0, 1, 1) }, // corner grid: x0, z0, 1/width, 1/height
  uMistLift: { value: 0 },    // 0..1: how much of the layer stands (it sinks into the bottoms as it burns off)
  uMistDensity: { value: 0.8 },
  uMistMax: { value: 0.85 },  // never quite opaque: a deer in the mist still shows as a shape
  uMistT: { value: 0 },       // seconds of drift
  uMistColor: { value: new THREE.Color(1, 1, 1) },
};

// Tune here.
// The layer's thickness in scene units (a tile is 1, a height level LEVEL = 0.3): a thin base
// everywhere it can lie, more over and beside water, more in hollows below the land round about.
export const MIST_BASE = 0.3, MIST_WATER = 0.6, MIST_HOLLOW = 0.6;
// how far round (in corners) the floor looks for low ground, and how far the hollows are judged
const FLOOR_R = 4, MEAN_R = 7, WATER_R = 3;
// the drawn day (scene.js timeOfDay, 0 = dawn): it gathers through the night, lies thickest at
// sunrise and is gone by mid-morning (the day key at 0.12 has the sun at 52 degrees)
export const MIST_FORM = [0.88, 0.985], MIST_BURN = [0.02, 0.11];
// view-ray density per scene unit from above, and at eye level (where the rays run flat along
// the layer, so a thinner density still closes the view in a few tiles)
const DENSITY = 0.75, DENSITY_EYE = 0.12, MAX = 0.72, MAX_EYE = 0.94;
// how bright the lit mist is against a white sheet lying face up under the same light
const MIST_LIGHT = 1.3;

// How much mist the morning carries at time of day u, for a morning that has it (0..1).
export function mistEnvelope(u) {
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  if (u >= MIST_FORM[0]) return ss(MIST_FORM[0], MIST_FORM[1], u);
  return 1 - ss(MIST_BURN[0], MIST_BURN[1], u);
}

// The chance a morning is misty: the map's look.morningMist for the season, on a clear night;
// a cloudy night keeps the ground warm (much less likely); rain, snow and their wind, never.
export function mistChance(def, season, weather) {
  const p = def?.look?.morningMist?.[season] || 0;
  if (def?.look?.underwater) return 0;
  return weather === 'clear' ? p : weather === 'cloud' ? p * 0.35 : 0;
}

const boxBlur = (src, W, H, r) => {
  // separable box blur, clamped at the edges
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const xx = x + k; if (xx < 0 || xx >= W) continue; s += src[y * W + xx]; n++; }
    tmp[y * W + x] = s / n;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const yy = y + k; if (yy < 0 || yy >= H) continue; s += tmp[yy * W + x]; n++; }
    out[y * W + x] = s / n;
  }
  return out;
};
const minFilter = (src, W, H, r) => {
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let m = Infinity;
    for (let k = Math.max(0, x - r); k <= Math.min(W - 1, x + r); k++) m = Math.min(m, src[y * W + k]);
    tmp[y * W + x] = m;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let m = Infinity;
    for (let k = Math.max(0, y - r); k <= Math.min(H - 1, y + r); k++) m = Math.min(m, tmp[k * W + x]);
    out[y * W + x] = m;
  }
  return out;
};

// The mist's floor and thickness at every corner of the land (heights in scene units). h: corner
// heights in levels (world.vh), W x H corners; wet: 1 where a corner touches water. Pure, for checks.
export function mistField(h, W, H, wet) {
  const y = new Float32Array(W * H);
  for (let i = 0; i < y.length; i++) y[i] = h[i] * LEVEL;
  // the floor: the lowest ground within a few tiles, smoothed so the layer's top is a soft,
  // level-ish sheet over a valley rather than a copy of the ground
  const floor = boxBlur(boxBlur(minFilter(y, W, H, FLOOR_R), W, H, 2), W, H, 2);
  const mean = boxBlur(y, W, H, MEAN_R), near = boxBlur(wet, W, H, WATER_R);
  const hollowRaw = new Float32Array(W * H);
  for (let i = 0; i < y.length; i++) hollowRaw[i] = Math.min(1, Math.max(0, mean[i] - y[i]) / 1.2);
  const hollow = boxBlur(hollowRaw, W, H, 2);
  const thick = new Float32Array(W * H);
  for (let i = 0; i < y.length; i++) thick[i] = MIST_BASE + MIST_WATER * Math.min(1, near[i] * 2) + MIST_HOLLOW * hollow[i];
  return { floor, thick };
}

// In every lit material's fragment patch (atmosphere.js, after CLOUD_NOISE): how much of the
// mist's colour a point p (world) takes. The view ray from p toward the eye (in the usual
// orthographic view, the camera's own back direction) runs a length through the layer below its
// top; the mist takes 1 - exp(-density x length), capped. The top drifts with soft noise so the
// banks look lumpy, and sinks toward the floor as uMistLift falls.
export const MIST_GLSL = `
  uniform float uMistOn, uMistLift, uMistDensity, uMistMax, uMistT;
  uniform sampler2D uMistMap;
  uniform vec4 uMistGrid;
  uniform vec3 uMistColor;
  float valleyMist(vec3 p) {
    vec2 f = texture2D(uMistMap, (p.xz - uMistGrid.xy + 0.5) * uMistGrid.zw).rg;
    float n = clN(p.xz * 0.33 + uMistT * vec2(0.05, 0.018)) * 0.65 + clN(p.xz * 0.95 - uMistT * vec2(0.025, 0.06) + 5.3) * 0.35;
    float top = f.x + f.y * uMistLift * (0.55 + 0.9 * n);
    vec3 toEye = isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) * 400.0 : cameraPosition - p;
    float yc = p.y + toEye.y, lo = min(p.y, yc), hi = max(p.y, yc);
    float len = length(toEye) * clamp((top - lo) / max(hi - lo, 1e-3), 0.0, 1.0);
    return min(uMistMax, 1.0 - exp(-uMistDensity * len));
  }
`;

// Owns the field's texture and the morning's mist; scene.js calls update once a frame.
export class ValleyMist {
  constructor() {
    this.lift = 0; this.goal = 0; this.prevU = null; this.rolls = 0;
    this.force = null; // (checks and shots: a number 0..1 holds the mist there, null lets the mornings decide)
    this.world = null; this.hv = -1; this.tex = null;
    this.buildMs = 0; this.builtAt = -Infinity;
  }

  // Each dusk decides whether the coming morning is misty, by the map, the season and the weather.
  roll(game) {
    this.rolls++;
    const p = mistChance(game.catalog.definition, game.season, game.weather);
    const r = hash2(this.rolls, (game.day | 0) + (game.runSeed | 0), 64);
    this.goal = r < p ? 0.7 + 0.3 * hash2(this.rolls, game.day | 0, 65) : 0;
  }

  // The texture for this world's land, rebuilt when the ground's heights change (w.hv).
  ensureField(game, terrain) {
    const w = game.world;
    // (water that comes and goes without the ground moving, a beaver pond filling, a flood, a cut-off
    // loop, changes the layer too: a cheap tally of the farm's water tiles, looked at once a second)
    const now = performance.now();
    if (this.world === w && now - (this.wetAt || 0) > 1000) {
      this.wetAt = now; let sig = 0;
      for (let i = 0; i < w.n; i++) if (isWater(w.terrain[i])) sig = (sig + i * 2654435761) % 4294967291;
      if (sig !== this.wetSig) { this.wetSig = sig; if (this.wetSigSet) this.hv = -1; this.wetSigSet = true; }
    }
    if (this.world === w && this.hv === w.hv && this.tex) return;
    // (while the player reshapes the land on a misty morning, at most twice a second: a build is a
    // few milliseconds, and the layer a beat behind the brush doesn't show)
    const t0 = performance.now();
    if (this.world === w && this.tex && t0 - this.builtAt < 500) return;
    this.builtAt = t0;
    if (this.world !== w) { this.wetSigSet = false; this.wetAt = 0; }
    this.world = w; this.hv = w.hv;
    const W = w.VW, H = w.VH, wet = new Float32Array(W * H);
    for (let ty = 0; ty < H - 1; ty++) for (let tx = 0; tx < W - 1; tx++) {
      if (!isWater(terrain.terrainAt(tx - BORDER, ty - BORDER))) continue;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) wet[(ty + dy) * W + tx + dx] = 1;
    }
    const { floor, thick } = mistField(w.vh, W, H, wet);
    const data = new Uint16Array(W * H * 2);
    for (let i = 0; i < W * H; i++) { data[i * 2] = THREE.DataUtils.toHalfFloat(floor[i]); data[i * 2 + 1] = THREE.DataUtils.toHalfFloat(thick[i]); }
    if (this.tex && (this.tex.image.width !== W || this.tex.image.height !== H)) { this.tex.dispose(); this.tex = null; }
    if (!this.tex) {
      this.tex = new THREE.DataTexture(data, W, H, THREE.RGFormat, THREE.HalfFloatType);
      this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
      this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping;
    } else this.tex.image.data = data;
    this.tex.needsUpdate = true;
    mist.uMistMap.value = this.tex;
    mist.uMistGrid.value.set(-BORDER, -BORDER, 1 / W, 1 / H);
    this.buildMs = performance.now() - t0;
  }

  // R: the renderer (scene.js), for its lights, clock and modes; u: the drawn time of day; tint: haze.uLightTint.
  update(game, R, dt, u, tint) {
    const on = R.weatherOn !== false && R.dayCycleOn !== false;
    if (game.world !== this.rollWorld) { this.rollWorld = game.world; this.prevU = null; this.lift = 0; } // (a new farm decides afresh)
    if (this.prevU == null || (this.prevU < 0.86 && u >= 0.86) || (this.prevU > u + 0.5 && this.prevU < 0.86)) this.roll(game);
    this.prevU = u;
    const wx = game.weather, wet = wx === 'rain' || wx === 'snow';
    if (wet) this.goal = 0; // (the rain or its wind clears it at once, and no mist forms under it)
    let to = on ? this.goal * mistEnvelope(u) : 0;
    if (this.force != null) to = this.lift = this.force;
    this.lift += (to - this.lift) * Math.min(1, dt * (to < this.lift && wet ? 0.8 : 2));
    if (this.lift < 0.004 && to === 0) this.lift = 0;
    mist.uMistOn.value = this.lift > 0 ? 1 : 0;
    if (!this.lift) return;
    this.ensureField(game, R.terrain);
    mist.uMistLift.value = this.lift;
    mist.uMistT.value = R.time;
    const opacity = game.catalog.definition.look?.mistOpacity ?? 1;
    mist.uMistDensity.value = (R.eyeOn ? DENSITY_EYE : DENSITY) * opacity;
    mist.uMistMax.value = (R.eyeOn ? MAX_EYE : MAX) * opacity;
    // lit as a bright, white, scattering layer: the sky's light from all round and some of the low
    // sun's, a little dimmer than a white sheet facing up; carried by the light's tint like the
    // land under it (haze.uLightTint), so it goes rosy at dawn and blue by moonlight
    const c = mist.uMistColor.value, sun = R.sun, hemi = R.hemi;
    c.copy(hemi.color).multiplyScalar(hemi.intensity * 0.95);
    c.r += sun.color.r * sun.intensity * 0.32; c.g += sun.color.g * sun.intensity * 0.32; c.b += sun.color.b * sun.intensity * 0.32;
    c.multiplyScalar(MIST_LIGHT / Math.PI).multiply(tint);
  }
}
