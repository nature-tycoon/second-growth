// Pacific chorus frog: green, with the dark mask from nostril to shoulder. Its shape is in treefrog-data.js
// (tools/treefrog-studio), its movement in sculpted-frog.js; this draws its markings per pixel.
import levels, { RIG } from './treefrog-data.js';
import { frogAt, frogMotion, sculptedFrog } from './sculpted-frog.js';

const EYE = [953, 462, 91], EAR = [862, 397]; // (form.py's, in reference pixels: change both together)

export function treefrog(m, sprite) {
  sculptedFrog(m, sprite, levels, RIG);
  m.mouthAt = frogAt(RIG, [1092, 405, 0]);
  m.eyeSpot = frogAt(RIG, EYE);
  m.eyePivot = frogAt(RIG, [...RIG.hip.slice(0, 2), 0]);
  return { frogSkin: 'treefrog', frogMotion: frogMotion(RIG), frogCoat: COAT, kicks: true, hops: true, leg: 0.3, bob: 3, stride: 14, sink: 2.7 };
}

const COAT = `
vec3 treefrogCoat(vec3 base) {
  vec3 q = vec3(frogP.x / ${RIG.k} + ${RIG.x}.0, frogP.y / ${RIG.k}, abs(frogP.z) / ${RIG.k});
  float px = max(length(fwidth(q)), 0.001), edge = max(4.0, px), fade = clamp(26.0 / px, 0.0, 1.0);
  vec3 bark = vec3(0.105, 0.075, 0.028), ink = vec3(0.038, 0.023, 0.012), cream = vec3(0.80, 0.70, 0.46);
  float wob = 5.0 * sin(q.x * 0.071 + q.z * 0.05) + 4.0 * sin(q.x * 0.033 - q.y * 0.062 + 1.7);
  float leg = abs(frogW.x);
  if (leg > 0.45) {
    // soft bars across the thigh, shin and forearm, on their upper sides
    float along = frogW.x < 0.0 ? 99.0 : frogW.y > 0.5 ? (frogW.z > 0.5 ? 99.0 : dot(q.xz - vec2(556.0, 222.0), vec2(-0.886, -0.463))) : dot(q.xz - vec2(365.0, 52.0), vec2(0.747, 0.665));
    float bar = 0.0;
    if (along < 98.0 || frogW.x > 0.0 && frogW.z < 0.5) {
      float t = (along + wob) / 88.0;
      bar = (1.0 - smoothstep(0.17, 0.17 + max(0.08, px / 90.0), abs(fract(t) - 0.5))) * smoothstep(8.0, 30.0, along);
    } else if (frogW.x < 0.0) bar = 1.0 - smoothstep(0.75, 1.1, length(vec2(q.x - 792.0 + wob, q.y - 106.0) / vec2(30.0, 26.0)));
    return mix(base, bark, 0.52 * bar * fade * smoothstep(-0.35, 0.1, frogN));
  }
  if (frogW.x != 0.0 && q.x < 700.0) return base;
  // long broken patches down the back, one row along the spine and one each side
  float mid = abs(frogP.z) / ${RIG.k}, row = mid < 34.0 ? 0.0 : 1.0;
  if (q.x < 850.0 && frogN > 0.12) {
    vec2 c = vec2(118.0, 66.0), g = vec2(q.x + row * 57.0, row < 0.5 ? mid : mid - 70.0), id = vec2(floor(g.x / c.x), row);
    float r = fract(sin(id.x * 12.99 + row * 78.2) * 43758.5), size = 0.6 + 0.4 * r;
    vec2 d = vec2((fract(g.x / c.x) - 0.5) * c.x + (r - 0.5) * 22.0, g.y - (row < 0.5 ? 0.0 : (r - 0.5) * 22.0));
    float spot = length(d / (vec2(47.0, 13.0) * size)) + 0.10 * sin(q.x * 0.11 + r * 9.0) + 0.08 * sin(q.z * 0.25);
    base = mix(base, bark, 0.72 * fade * (1.0 - smoothstep(0.82, 0.82 + max(0.3, px / 14.0), spot)) * smoothstep(330.0, 400.0, q.x));
  }
  if (q.x < 690.0) return base;
  // the mask: snout to eye, over the eardrum, down to the shoulder, with a pale line above and below
  float top = q.x > 1000.0 ? mix(477.0, 468.0, clamp((q.x - 1000.0) / 60.0, 0.0, 1.0)) : q.x > 905.0 ? 474.0 : mix(300.0, 452.0, pow(clamp((q.x - 742.0) / 163.0, 0.0, 1.0), 0.72));
  float low = q.x > 1000.0 ? mix(449.0, 462.0, clamp((q.x - 1000.0) / 60.0, 0.0, 1.0)) : q.x > 900.0 ? mix(382.0, 448.0, clamp((q.x - 900.0) / 95.0, 0.0, 1.0)) : mix(286.0, 382.0, smoothstep(748.0, 880.0, q.x));
  top += wob * 0.35; low += wob * 0.3;
  float ends = smoothstep(738.0, 756.0, q.x) * (1.0 - smoothstep(1066.0, 1082.0, q.x)) * smoothstep(18.0, 28.0, q.z);
  float mask = smoothstep(low - edge, low + edge, q.y) * (1.0 - smoothstep(top - edge, top + edge, q.y)) * ends;
  float rim = (1.0 - smoothstep(4.0, 10.0 + px, abs(q.y - top - 6.0))) * ends * (1.0 - smoothstep(880.0, 905.0, q.x));
  float lip = 355.0 + 50.0 * pow(clamp((q.x - 870.0) / 215.0, 0.0, 1.1), 2.0);
  float jaw = smoothstep(800.0, 850.0, q.x) * (1.0 - smoothstep(1040.0, 1090.0, q.x));
  float pale = smoothstep(lip - 8.0, lip, q.y) * (1.0 - smoothstep(lip + 20.0, lip + 34.0, q.y)) * jaw;
  base = mix(base, cream, max(0.85 * pale, 0.7 * rim * fade));
  // (it thins and softens to the nostril: a full dark bar reads as a shut eye from the front)
  base = mix(base, mix(ink, bark, smoothstep(1000.0, 1050.0, q.x)), mix(0.94, 0.45, smoothstep(1000.0, 1056.0, q.x)) * mask);
  if (q.x < 820.0) return base;
  float drum = length(q.xy - vec2(${EAR.map(v => v.toFixed(1)).join(', ')}));
  base = mix(base, vec3(0.135, 0.075, 0.045), (1.0 - smoothstep(21.0, 24.0 + px, drum)) * step(90.0, q.z));
  float line = 1.0 - smoothstep(1.6, 4.4 + px, abs(q.y - lip));
  base = mix(base, vec3(0.13, 0.065, 0.032), 0.8 * line * smoothstep(862.0, 885.0, q.x) * clamp(9.0 / px, 0.0, 1.0));
  base = mix(base, vec3(0.012, 0.008, 0.005), 1.0 - smoothstep(4.0, 7.0 + px, length(q - vec3(1057.0, 465.0, 33.0))));
  // the eye: bronze, with a level oval pupil
  vec3 e = q - vec3(${EYE.map(v => v.toFixed(1)).join(', ')});
  if (e.z > -14.0) {
    float r = length(e.xy) / 43.0, soft = max(0.06, px / 43.0);
    base = mix(base, vec3(0.010, 0.008, 0.005), 1.0 - smoothstep(1.02, 1.02 + soft, r));
    float pupil = length(vec2(e.x / 27.0, e.y / 19.0));
    vec3 iris = mix(vec3(0.66, 0.40, 0.12), vec3(0.24, 0.115, 0.035), smoothstep(0.45, 0.95, r));
    iris = mix(iris, vec3(0.85, 0.60, 0.24), 0.7 * (1.0 - smoothstep(0.02, 0.22, abs(pupil - 1.14))));
    base = mix(base, iris, 1.0 - smoothstep(0.92, 0.92 + soft, r));
    base = mix(base, vec3(0.006, 0.005, 0.004), max(1.0 - smoothstep(0.96, 0.96 + max(0.08, px / 22.0), pupil), 0.55 * smoothstep(20.0, 38.0, e.y) * step(r, 0.96)));
    base = mix(base, vec3(0.85), (1.0 - smoothstep(4.0, 6.5, length(e.xy - vec2(-9.0, 13.0)))) * step(r, 1.0) * step(px, 5.0));
  }
  return base;
}`;
