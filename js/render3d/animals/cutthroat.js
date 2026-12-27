// Coastal cutthroat trout: one continuous skin from Blender (tools/cutthroat-studio). The body wave is the shared swim
// (uWave); this adds the paired fins' own motion and draws the spots, eye, throat slashes and fin rays per pixel.
import * as THREE from 'three';
import { model } from '../models.js';

const K = 0.0119, OX = 783, OH = 50.3; // game units per reference pixel, and the origin in reference pixels (form.py)
const EYE = [1172.8, 273.6, 61.4];
const at = (x, h, z = 0) => [(x - OX) * K, (h - OH) * K, z * K];
// where each middle fin's rays fan out from (x, h): tail, dorsal, anal
const fan = (x, h) => x < 330 ? Math.atan2(h - 252, 345 - x) * 1.6 : h > 340 ? Math.atan2(h - 330, 790 - x) : Math.atan2(222 - h, 500 - x);

export function cutthroat(m, sprite) {
  sculptedFish(m, sprite, model('cutthroat').default, K, (x, y) => fan(x / K + OX, y / K + OH));
  m.mouthAt = at(1268, 248);
  m.eyeSpot = at(...EYE);
  m.eyePivot = at(1020, 252);
  return { troutSkin: 'cutthroat', troutCoat: CUTTHROAT_COAT, bend: sprite.size * 0.14 }; // (its motion: animal-model.js)
}

// Any fish from tools/cutthroat-studio: one of its three levels as geometry. K: game units per reference pixel;
// ray: which way a middle fin's rays run at (x, y).
export function sculptedFish(m, sprite, levels, K, ray) {
  const [xyz, nor, rgb, fins, roots, along, tris] = levels[sprite.far ? 0 : m.close ? 2 : 1];
  const n = fins.length, geo = m.sculpt = new THREE.BufferGeometry(), c = new THREE.Color();
  const attr = (name, size, get) => {
    const a = new THREE.Float32BufferAttribute(new Float32Array(n * size), size);
    for (let i = 0; i < n; i++) a.set(get(i), i * size);
    geo.setAttribute(name, a);
  };
  const three = (list, i, k) => [list[i * 3] * k, list[i * 3 + 1] * k, list[i * 3 + 2] * k];
  const normal = i => new THREE.Vector3(...three(nor, i, 1)).normalize().toArray();
  geo.setIndex(tris);
  attr('position', 3, i => three(xyz, i, 1 / 1000));
  attr('normal', 3, normal); // (the full sculpt's, so the body stays smooth on few triangles)
  attr('aExtN', 3, normal);
  attr('color', 3, i => c.setRGB(...three(rgb, i, 1 / 255), THREE.SRGBColorSpace).toArray());
  attr('aPart', 1, () => [0]);
  attr('aPivot', 3, i => three(roots, i, 1 / 100));
  attr('aExt', 3, i => { // which fin (0 body, 1 middle, 2 pectoral, 3 pelvic), how far out along it, and its ray
    const [x, y, z] = three(xyz, i, 1 / 1000), [rx, ry] = three(roots, i, 1 / 100);
    return [fins[i], along[i] / 100, fins[i] > 1 ? Math.atan2(y - ry + 0.76 * (rx - x), Math.abs(rx - x) + 0.7 * K / 0.0119) : ray(x, y)];
  });
  geo.userData.gloss = [];
}

// Holding still it sculls with its pectorals spread; at speed the paired fins fold back along the body. The body
// wave only shifts the skin sideways (animal-material.js), so the light is turned with it here.
export const FISH_FINS = `
  troutP = vec4(position, aExt.x); troutF = aExt.yz;
  {
    float ph = animPhase(), gait = clamp(aAnim.y, 0.0, 1.0);
    if (aExt.x > 1.5) {
      float side = position.z < 0.0 ? -1.0 : 1.0, front = aExt.x < 2.5 ? 1.0 : 0.45;
      float w = smoothstep(0.0, 0.3, aExt.y) * front;
      float back = (0.42 * gait - 0.2 * (1.0 - gait)) * w, beat = sin(ph * 1.4 + side * 0.9 - aExt.y * 0.8) * 0.26 * (1.0 - 0.75 * gait) * w;
      vec3 d = faunaPosition - aPivot;
      float ca = cos(back), sa = sin(back) * side, cb = cos(beat), sb = sin(beat) * side;
      d = vec3(ca * d.x - sa * d.z, d.y, sa * d.x + ca * d.z);
      objectNormal = vec3(ca * objectNormal.x - sa * objectNormal.z, objectNormal.y, sa * objectNormal.x + ca * objectNormal.z);
      d = vec3(d.x, cb * d.y - sb * d.z, sb * d.y + cb * d.z);
      objectNormal = vec3(objectNormal.x, cb * objectNormal.y - sb * objectNormal.z, sb * objectNormal.y + cb * objectNormal.z);
      faunaPosition = aPivot + d;
    }
    float t = clamp((uWaveHead - faunaPosition.x) / uWaveLen, 0.0, 1.0);
    float slope = cos(faunaPosition.x * uWaveK - ph * 1.4) * uWaveK * uWave * mix(uWaveMin, 1.0, pow(t, uWavePow)) * (uWaveRest + aAnim.y);
    if (uBend > 0.0) slope -= aAnim.w * uBend * 2.0 * t / uWaveLen;
    objectNormal = normalize(vec3(objectNormal.x - slope * objectNormal.z, objectNormal.yz));
  }`;

export const line = pts => `vec2[${pts.length}](${pts.map(([x, row]) => `vec2(${x.toFixed(1)}, ${(640 - row).toFixed(1)})`).join(', ')})`;
const GILL = [[1062, 322], [1045, 330], [1028, 344], [1011, 374], [1005, 402], [1012, 429], [1031, 456], [1060, 478], [1092, 491]];
const MOUTH = [[1278, 391], [1243, 395], [1213, 403], [1190, 413], [1166, 424], [1144, 433]];
export const FISH_HELPERS = `float toLine(vec2 p, vec2 a, vec2 b) { vec2 u = b - a; return length(p - a - u * clamp(dot(p - a, u) / dot(u, u), 0.0, 1.0)); }
vec3 dice(float i, float j) { return fract(sin(vec3(i * 127.1 + j * 311.7, i * 269.5 + j * 183.3, i * 419.2 + j * 371.9)) * 43758.5453); }
`;
const CUTTHROAT_COAT = `
varying vec4 troutP; varying vec2 troutF;
const vec2 GILL[${GILL.length}] = ${line(GILL)};
const vec2 GAPE[${MOUTH.length}] = ${line(MOUTH)};
${FISH_HELPERS}vec3 cutthroatCoat(vec3 base) {
  vec3 q = vec3(troutP.x / ${K} + ${OX}.0, troutP.y / ${K} + ${OH}, abs(troutP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001), kind = troutP.w;
  vec3 ink = vec3(0.012, 0.013, 0.007);
  // Black spots, one to a cell at most: crowded on the tail, thinning toward the head and below.
  if (kind < 1.5) {
    float fin = step(0.5, kind), c = mix(25.0, 21.0, fin), about = atan(q.z, q.y - 252.0);
    float X = q.x + 8.0 * sin(about * 5.0 + sign(troutP.z)), i = floor(X / c), mid = (i + 0.5) * c;
    float r = mid < 780.0 ? 122.0 - 82.0 * pow((780.0 - mid) / 510.0, 1.4) : 122.0 - 75.0 * pow((mid - 780.0) / 490.0, 2.0);
    float n = max(4.0, floor(3.1416 * r / c)), lane = fin > 0.5 ? (q.y + 5.0 * sin(q.x * 0.06)) / c : about / 3.1416 * n;
    float lag = fract(i * 0.618); lane += lag; float j = floor(lane); vec3 h = dice(i + 40.0 * sign(troutP.z) * (1.0 - fin), j);
    float size = mix(5.2, 8.6, h.x) * mix(1.0, 0.85, fin), room = c * 0.5 - size;
    vec2 off = vec2(X - mid - (h.y - 0.5) * 2.0 * room, (lane - j - 0.5) * (fin > 0.5 ? c : 3.1416 * length(vec2(q.z, q.y - 252.0)) / n) - (h.z - 0.5) * 2.0 * room);
    // (whether a cell has a spot goes by its middle, so no spot is ever cut)
    float turn = fin > 0.5 ? 0.0 : (j + 0.5 - lag) / n * 3.1416, low = smoothstep(1.35, 2.2, turn), fore = smoothstep(380.0, 800.0, mid);
    float chance = mix(0.94, 0.66, fore) * (1.0 - low * mix(0.35, 0.85, fore)) * (1.0 - smoothstep(2.2, 2.6, turn));
    chance *= 1.0 - smoothstep(990.0, 1030.0, mid) * (0.35 + 0.65 * smoothstep(0.5, 0.95, turn));
    if (j < lag) chance = 0.0; // (none cut in half along the ridge of the back)
    chance *= 1.0 - smoothstep(1150.0, 1190.0, mid);
    if (fin > 0.5) chance = q.y > 215.0 || q.x < 320.0 ? 0.72 : 0.0;
    chance *= smoothstep(0.12, 0.4, abs(kind - 0.5)); // (where a fin joins the skin)
    float there = step(fract(h.x * 7.3 + h.y * 3.1), chance), d = length(off * vec2(0.92, 1.0 + 0.16 * h.y));
    float spot = there * (1.0 - smoothstep(size - max(0.9, px * 0.6), size + max(0.9, px * 0.6), d));
    // Too small to see one by one, they only darken the skin.
    base = mix(base, ink, 0.9 * mix(spot, chance * 0.24, smoothstep(5.0, 11.0, px)));
  }
  if (kind > 0.5) { // soft fin rays
    float ray = 0.5 + 0.5 * cos(troutF.y * (kind > 1.5 ? 46.0 : 52.0));
    base *= 1.0 - 0.26 * ray * smoothstep(0.08, 0.5, troutF.x) * (1.0 - smoothstep(2.0, 5.0, px));
    return base;
  }
  float lateral = abs(q.y - mix(258.0, 283.0, smoothstep(300.0, 1000.0, q.x)));
  base *= 1.0 - 0.16 * (1.0 - smoothstep(1.0, 2.6 + px, lateral)) * smoothstep(260.0, 330.0, q.x) * (1.0 - smoothstep(985.0, 1005.0, q.x));
  if (q.x < 990.0) return base;
  float gill = 1e3, gape = 1e3;
  for (int k = 0; k < ${GILL.length - 1}; k++) gill = min(gill, toLine(q.xy, GILL[k], GILL[k + 1]));
  for (int k = 0; k < ${MOUTH.length - 1}; k++) gape = min(gape, toLine(q.xy, GAPE[k], GAPE[k + 1]));
  base *= 1.0 - 0.5 * (1.0 - smoothstep(1.0, 6.0 + px, gill)) * step(20.0, q.z);
  // the slash: a red fold under each side of the jaw, bare skin between them
  float fold = 170.0 + 29.0 * smoothstep(1140.0, 1235.0, q.x), ends = smoothstep(1096.0, 1124.0, q.x) * (1.0 - smoothstep(1206.0, 1232.0, q.x));
  float slash = ends * smoothstep(0.0, 9.0, q.z - 8.0 - 18.0 * smoothstep(1195.0, 1110.0, q.x)) * (1.0 - smoothstep(fold + 5.0 * ends - 2.0, fold + 5.0 * ends + 2.0, q.y));
  base = mix(base, vec3(0.92, 0.095, 0.022), 0.94 * slash);
  base = mix(base, vec3(0.045, 0.036, 0.018), 0.85 * (1.0 - smoothstep(1.2, 3.6 + px * 0.5, gape)));
  base *= 1.0 - 0.75 * (1.0 - smoothstep(2.4, 5.0, length(q.xy - vec2(1225.0, 281.0)))) * step(12.0, q.z);
  if (q.z > 25.0) {
    vec2 e = q.xy - vec2(${EYE[0]}, ${EYE[1]}); float r = length(e) / 24.0, s = 0.03 + px / 40.0;
    base = mix(base, base * 0.5, (1.0 - smoothstep(1.0, 1.3, r)));
    base = mix(base, vec3(0.20, 0.145, 0.045), 1.0 - smoothstep(0.95 - s, 0.95 + s, r));
    base = mix(base, vec3(0.66, 0.44, 0.11), (1.0 - smoothstep(0.66 - s, 0.72 + s, r)));
    base = mix(base, vec3(0.006), 1.0 - smoothstep(0.5 - s, 0.5 + s, r));
    base = mix(base, vec3(0.8), 1.0 - smoothstep(2.4, 4.2 + px * 0.4, length(e - vec2(5.0, 6.5))));
  }
  return base;
}`;
