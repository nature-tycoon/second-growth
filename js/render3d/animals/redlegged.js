// Northern red-legged frog: brown, flecked with black, a ridge down each side of the back, a dark mask over a pale
// jaw stripe, and red under the hind legs. Its shape is in redlegged-data.js (tools/redlegged-studio), its movement
// in sculpted-frog.js; this draws its markings per pixel.
import levels, { RIG } from './redlegged-data.js';
import { frogAt, frogMotion, sculptedFrog } from './sculpted-frog.js';

const EYE = [955, 464, 74], EAR = [868, 407], NOSTRIL = [1056, 466, 47]; // (form.py's, in reference pixels: change both together)
const v = l => l.map(n => n.toFixed(1)).join(', ');

export function redlegged(m, sprite) {
  sculptedFrog(m, sprite, levels, RIG);
  m.mouthAt = frogAt(RIG, [1099, 408, 0]);
  m.eyeSpot = frogAt(RIG, EYE);
  m.eyePivot = frogAt(RIG, [...RIG.hip.slice(0, 2), 0]);
  return { frogSkin: 'redlegged', frogMotion: frogMotion(RIG), frogCoat: COAT, kicks: true, hops: true, leg: 0.3, bob: 4, stride: 18, sink: 3.4 };
}

const COAT = `
// one rough-edged dot in most cells of a loose grid, never crossing its cell
float inkFleck(vec2 g, float cell, float size, float keep, float px) {
  g += vec2(sin(g.y * 0.047), sin(g.x * 0.041)) * 9.0;
  vec2 id = floor(g / cell);
  float r = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5), t = fract(r * 57.3), a = size * (0.6 + 0.4 * t);
  vec2 d = (fract(g / cell) - 0.5) * cell - (vec2(fract(r * 91.7), fract(r * 23.1)) - 0.5) * max(cell - 2.6 * size, cell * 0.12);
  d *= vec2(1.0, 1.0 + 0.5 * fract(r * 7.7));
  float rim = length(d) + a * 0.16 * (sin(d.x * 0.27 + r * 30.0) + sin(d.y * 0.31 + t * 30.0));
  return step(r, keep) * (1.0 - smoothstep(a - 1.5, a + max(2.0, px), rim));
}
vec3 redleggedCoat(vec3 base) {
  vec3 q = vec3(frogP.x / ${RIG.k} + ${RIG.x}.0, frogP.y / ${RIG.k}, abs(frogP.z) / ${RIG.k});
  float px = max(length(fwidth(q)), 0.001), edge = max(4.0, px), fade = clamp(26.0 / px, 0.0, 1.0);
  vec3 bark = vec3(0.095, 0.052, 0.026), ink = vec3(0.022, 0.016, 0.012), cream = vec3(0.82, 0.72, 0.48);
  float wob = 5.0 * sin(q.x * 0.071 + q.z * 0.05) + 4.0 * sin(q.x * 0.033 - q.y * 0.062 + 1.7);
  float leg = abs(frogW.x);
  if (leg > 0.45) {
    // broad soft bars across the thigh, shin, foot and forearm, on their upper sides
    float along = frogW.x < 0.0 ? 99.0 : frogW.y > 0.5 ? (frogW.z > 0.5 ? dot(q.xz - vec2(290.0, 90.0), vec2(0.787, 0.616)) : dot(q.xz - vec2(572.0, 240.0), vec2(-0.883, -0.470))) : dot(q.xz - vec2(380.0, 58.0), vec2(0.726, 0.688));
    float bar = 0.0;
    if (frogW.x > 0.0) bar = (1.0 - smoothstep(0.20, 0.20 + max(0.09, px / 80.0), abs(fract((along + wob * 1.3) / 78.0) - 0.5))) * smoothstep(8.0, 30.0, along) * (1.0 - smoothstep(190.0, 230.0, along) * step(0.5, frogW.z));
    else {
      bar = 1.0 - smoothstep(0.72, 1.1, length(vec2(q.x - 790.0 + wob, q.y - 112.0) / vec2(24.0, 30.0)));
      bar = max(bar, 1.0 - smoothstep(0.72, 1.1, length(vec2(q.x - 752.0 + wob, q.y - 172.0) / vec2(15.0, 22.0))));
    }
    return mix(base, bark, 0.70 * bar * fade * smoothstep(-0.30, 0.1, frogN));
  }
  if (frogW.x != 0.0 && q.x < 700.0) return base;
  if (q.x < 900.0) {
    // small inky flecks over the back and sides, larger blots where the flank turns yellow-green
    float seen = clamp(12.0 / px, 0.0, 1.0), up = smoothstep(-0.15, 0.1, frogN), side = frogP.z < 0.0 ? 31.0 : 0.0;
    float low = q.x < 620.0 ? mix(166.0, 204.0, clamp((q.x - 400.0) / 220.0, 0.0, 1.0)) : mix(204.0, 320.0, clamp((q.x - 620.0) / 190.0, 0.0, 1.0));
    float flank = smoothstep(low - 12.0, low + 8.0, q.y) * (1.0 - smoothstep(low + 70.0, low + 100.0, q.y)) * smoothstep(440.0, 500.0, q.x) * (1.0 - smoothstep(740.0, 775.0, q.x));
    float fleck = inkFleck(vec2(q.x + side, q.z + 7.0), 44.0, 10.0, 0.7, px) * smoothstep(0.35, 0.6, frogN);
    fleck = max(fleck, inkFleck(vec2(q.x + side, q.y), 46.0, 11.5, 0.6, px) * (1.0 - smoothstep(0.35, 0.6, frogN)) * smoothstep(low + 60.0, low + 90.0, q.y));
    base = mix(base, ink, 0.86 * seen * up * fleck * smoothstep(350.0, 390.0, q.x));
    base = mix(base, ink, 0.82 * clamp(20.0 / px, 0.0, 1.0) * flank * inkFleck(vec2(q.x + side + 9.0, q.y + 5.0), 36.0, 12.8, 0.92, px));
  }
  // the ridge down each side of the back: a lit edge with soft shade beneath
  float out1 = q.z - (mix(62.0, 80.0, smoothstep(440.0, 560.0, q.x)) - 5.0 * smoothstep(650.0, 880.0, q.x));
  float along = smoothstep(430.0, 520.0, q.x) * (1.0 - smoothstep(880.0, 925.0, q.x)) * smoothstep(0.0, 0.2, frogN) * fade;
  base *= 1.0 + along * (0.28 * exp(-out1 * out1 / 60.0) - 0.26 * exp(-(out1 - 15.0) * (out1 - 15.0) / 90.0));
  if (q.x < 690.0) return base;
  // the mask: a thin line from the nostril, wide over the eardrum, down to the shoulder
  float top = q.x > 1000.0 ? mix(479.0, 472.0, clamp((q.x - 1000.0) / 60.0, 0.0, 1.0)) : q.x > 905.0 ? 477.0 : mix(318.0, 456.0, pow(clamp((q.x - 786.0) / 119.0, 0.0, 1.0), 0.62));
  float low = q.x > 1000.0 ? mix(453.0, 464.0, clamp((q.x - 1000.0) / 60.0, 0.0, 1.0)) : q.x > 900.0 ? mix(391.0, 452.0, clamp((q.x - 900.0) / 95.0, 0.0, 1.0)) : mix(322.0, 391.0, smoothstep(786.0, 890.0, q.x));
  top += wob * 0.3; low += wob * 0.25;
  float ends = smoothstep(784.0, 798.0, q.x) * (1.0 - smoothstep(1064.0, 1082.0, q.x)) * smoothstep(18.0, 28.0, q.z);
  float mask = smoothstep(low - edge, low + edge, q.y) * (1.0 - smoothstep(top - edge, top + edge, q.y)) * ends;
  // the pale stripe along the upper jaw, from the snout under the eye to the shoulder
  float lip = 360.0 + 48.0 * pow(clamp((q.x - 870.0) / 215.0, 0.0, 1.1), 1.6);
  float under = q.x < 880.0 ? mix(314.0, 366.0, smoothstep(796.0, 880.0, q.x)) : lip + mix(6.0, 9.0, clamp((q.x - 880.0) / 150.0, 0.0, 1.0));
  float over = q.x < 880.0 ? mix(338.0, 389.0, smoothstep(796.0, 880.0, q.x)) : lip + mix(29.0, 20.0, clamp((q.x - 880.0) / 170.0, 0.0, 1.0));
  float pale = smoothstep(under - 5.0, under + 3.0, q.y) * (1.0 - smoothstep(over - 3.0, over + 5.0 + px * 0.5, q.y)) * smoothstep(790.0, 808.0, q.x) * (1.0 - smoothstep(1050.0, 1090.0, q.x));
  // (the mask thins and softens to the nostril: a full dark bar reads as a shut eye from the front)
  base = mix(base, mix(ink, bark, smoothstep(1000.0, 1050.0, q.x)), mix(0.90, 0.52, smoothstep(985.0, 1045.0, q.x)) * mask);
  base = mix(base, cream, 0.92 * pale);
  if (q.x < 820.0) return base;
  float drum = length(q.xy - vec2(${v(EAR)}));
  base = mix(base, mix(vec3(0.23, 0.135, 0.065), vec3(0.115, 0.066, 0.038), smoothstep(5.0, 15.0, drum)), (1.0 - smoothstep(25.0, 28.0 + px, drum)) * step(78.0, q.z));
  float line = 1.0 - smoothstep(1.6, 4.4 + px, abs(q.y - lip));
  base = mix(base, vec3(0.13, 0.055, 0.030), 0.8 * line * smoothstep(866.0, 888.0, q.x) * clamp(9.0 / px, 0.0, 1.0));
  base = mix(base, vec3(0.012, 0.008, 0.005), 1.0 - smoothstep(6.0, 9.0 + px, length(q - vec3(${v(NOSTRIL)}))));
  // the eye: gold flecked with brown, with a level oval pupil
  vec3 e = q - vec3(${v(EYE)});
  if (e.z > -10.0) {
    float r = length(e.xy) / 40.0, soft = max(0.06, px / 40.0);
    base = mix(base, vec3(0.010, 0.008, 0.005), 1.0 - smoothstep(1.02, 1.02 + soft, r));
    float pupil = length(vec2(e.x / 25.0, e.y / 18.5));
    vec3 iris = mix(vec3(0.50, 0.32, 0.10), vec3(0.17, 0.085, 0.03), smoothstep(0.45, 0.95, r) * (0.75 + 0.25 * smoothstep(8.0, -8.0, e.y)));
    iris = mix(iris, vec3(0.80, 0.60, 0.26), 0.7 * (1.0 - smoothstep(0.02, 0.22, abs(pupil - 1.14))));
    base = mix(base, iris, 1.0 - smoothstep(0.92, 0.92 + soft, r));
    base = mix(base, vec3(0.006, 0.005, 0.004), max(1.0 - smoothstep(0.96, 0.96 + max(0.08, px / 20.0), pupil), 0.55 * smoothstep(19.0, 36.0, e.y) * step(r, 0.96)));
    base = mix(base, vec3(0.85), (1.0 - smoothstep(4.0, 6.5, length(e.xy - vec2(-8.0, 12.0)))) * step(r, 1.0) * step(px, 5.0));
  }
  return base;
}`;
