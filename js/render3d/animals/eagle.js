// Bald eagle: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/eagle-studio.
import levels from './eagle-data.js';

const K = 0.0525, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [926.3, 561.0, 51.0];
export const eagle = {
  key: 'eagle', levels,
  rig: {
    tilt: 36 * Math.PI / 180, pivot: at(700, 300), hip: at(695, 200), neck: at(856, 480), mouth: [...at(1007, 508), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(712, 15), tip: 0.8, legTuck: 0.95, legLift: 0, footFold: 1.15, legIn: 0.34, laden: 0.42, skyward: true, leg: at(690, 215), toes: at(735, 9), wingSpan: 1001 * K, flap: 1, tail: 0.04, step: { lift: 38 * K, leg: 200 * K, swing: 0.5 },
    thighFlat: { from: at(570, 0)[0], to: at(800, 0)[0], x: at(600, 0)[0], y: 178 * K, along: 0.0014 / K, across: 0.0115 / K },
  },
  // Adult: white head with a ragged edge, white tail, plain dark brown above (Cole's choice for the hawk's wings too), and from
  // below a dark lining with slightly paler grey-brown flight feathers.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF; varying float birdUp;
float eagleHash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec3 eagleWing(vec3 base) {
  float along = birdF.x, wide = birdF.y, sheet = abs(birdF.z), open = birdF.w;
  if (birdF.z < 0.0 && open > 0.02 && sheet < 3.5) { // from below
    if (sheet < 2.5) {
      float w = max(fwidth(wide), 0.001);
      base *= 1.0 - 0.30 * (1.0 - smoothstep(0.05, 0.05 + max(0.09, w * 1.5), abs(wide))) * min(1.0, 0.25 / w);
      base = mix(base, ${ink('#40362f')}, 0.75 * smoothstep(0.55, 0.95, along)); // (dark fingertips and hind edge)
    }
    base = mix(base * mix(vec3(4.1, 3.05, 3.7), vec3(3.0, 2.6, 2.2), smoothstep(-1.0, -0.5, birdUp)), min(base * vec3(1.25, 1.2, 1.2), vec3(0.30, 0.26, 0.23)), smoothstep(-0.55, 0.0, birdUp)); // (the underwing hangs in its own shade over green ground, and drew black unlifted; a raised one turned to the sun needs no lift)
    return mix(${ink('#453a34')}, base, smoothstep(0.35, 0.95, open));
  }
  if (sheet > 3.5) { // the tail, white on both faces, its feathers parted by soft lines
    base = ${ink('#d8d4ca')} * (1.0 - 0.24 * smoothstep(0.55, 1.0, abs(wide)));
    if (birdF.z < 0.0) base *= mix(vec3(3.2, 2.4, 3.5), vec3(0.9), smoothstep(-0.9, 0.0, birdUp)); // (lifted like the wing)
    return base;
  }
  ${feathers('#453a34', '#54473f')}
  return base;
}
vec3 eagleFeather(vec3 base) {
  vec3 c = eagleWing(base);
  if (birdF.z < -1.5 && birdF.z > -3.5) c *= mix(vec3(0.22, 0.17, 0.14), vec3(1.0), smoothstep(0.35, 0.9, birdF.w)); // (a folded wing's hidden face caught the sky and shone lavender)
  return c;
}
float eagleLine(float x) { // the head's white edge, by x, half way down its points (HOOD in form.py)
  return x < 789.0 ? mix(501.0, 484.0, (x - 760.0) / 29.0) : x < 811.0 ? mix(484.0, 468.0, (x - 789.0) / 22.0) : x < 854.0 ? mix(468.0, 444.0, (x - 811.0) / 43.0) : x < 890.0 ? mix(444.0, 419.0, (x - 854.0) / 36.0) : mix(419.0, 411.0, min(1.0, (x - 890.0) / 22.0));
}
vec3 birdCoat(vec3 base) {
  if (abs(birdF.z) > 1.5) return eagleFeather(base);
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001);
  if (q.y < 215.0 && base.r < 0.16) base *= mix(vec3(1.0), vec3(0.55, 0.45, 0.36), smoothstep(0.05, 0.6, birdUp)); // (a thigh swung forward shows its hidden back to the sky, and shone grey)
  if (q.y < 380.0 || q.x < 745.0) return base;
  // the white head and neck end in uneven points, all the way round
  float turn = atan(q.z, q.x - 795.0) * 5.1 + 0.5, one = floor(turn), f = abs(fract(turn) - 0.5) * 2.0;
  float deep = 8.0 + 15.0 * eagleHash(one + 3.0), hood = q.y - eagleLine(q.x) + deep * (0.55 - f);
  vec3 dark = mix(${ink('#4d413a')}, ${ink('#51453e')}, smoothstep(860.0, 800.0, q.x)), white = ${ink('#d9d6cd')};
  white *= 1.0 - 0.10 * (1.0 - smoothstep(0.0, 40.0, q.y - eagleLine(q.x))) * f; // (soft furrows running down into the points)
  base = mix(base, mix(dark, white, smoothstep(-1.5 - px, 1.5 + px, hood)), smoothstep(745.0, 760.0, q.x) * (1.0 - smoothstep(560.0, 580.0, q.y) * step(960.0, q.x)));
  // soft pointed feathers laid down the neck, or the white is one smooth ball
  float fall = (q.y - eagleLine(q.x)) / 21.0, tier = floor(fall), lay = fract(fall);
  float col = turn * 1.7 + 0.5 * mod(tier, 2.0), who = eagleHash(floor(col) + tier * 17.0), vane = abs(fract(col) - 0.5) * 2.0, tipped = lay - 0.15 - 0.55 * vane - 0.25 * who;
  base *= 1.0 - 0.13 * step(0.45, who) * smoothstep(-0.10, 0.0, -tipped) * smoothstep(-0.30, 0.0, tipped + 0.02) * (1.0 - smoothstep(0.35, 0.8, vane)) * smoothstep(0.0, 0.5, fall) * (1.0 - smoothstep(2.4, 4.4, fall)) * min(1.0, 2.5 / px) * step(0.0, hood); // (only some, each a soft tip)
  if (q.y < 490.0) return base;
  // grey lores under the brow, and the shade of the brow itself
  base *= 1.0 - 0.16 * (1.0 - smoothstep(0.3, 1.0, length((q.xy - vec2(952.0, 556.0)) / vec2(18.0, 15.0))));
  // the bill and cere, one deep yellow; the fleshy corner of the mouth runs back under the eye
  float gape = q.x < 942.0 ? mix(533.5, 536.0, (q.x - 921.0) / 21.0) : q.x < 960.0 ? mix(536.0, 534.0, (q.x - 942.0) / 18.0) : q.x < 983.0 ? mix(534.0, 526.0, (q.x - 960.0) / 23.0) : mix(526.0, 519.0, min(1.0, (q.x - 983.0) / 20.0));
  float horn = smoothstep(-1.5 - px, 1.5 + px, q.x - 966.5 - 0.10 * (q.y - 545.0));
  horn = max(horn, smoothstep(944.0, 950.0, q.x + 0.5 * (q.y - 524.0)) * smoothstep(0.0, 3.0, gape - q.y) * smoothstep(515.0, 519.0, q.y));
  float up = mix(0.8, 3.0, smoothstep(920.0, 932.0, q.x)) + 8.0 * smoothstep(936.0, 966.0, q.x), low = mix(0.8, 2.8, smoothstep(920.0, 932.0, q.x)), lip = smoothstep(919.0, 923.0, q.x) * (1.0 - smoothstep(up, up + 2.0 + px, q.y - gape)) * (1.0 - smoothstep(low, low + 1.5 + px, gape - q.y));
  vec3 yellow = mix(${ink('#dcae3f')}, ${ink('#d39a26')}, smoothstep(976.0, 1004.0, q.x));
  yellow = mix(yellow, ${ink('#b98a35')}, 0.55 * smoothstep(516.0, 504.0, q.y)); // (a horn-coloured tip)
  base = mix(base, yellow, max(horn, lip));
  base *= 1.0 - 0.18 * (1.0 - smoothstep(0.8, 2.6 + px, abs(q.x - 985.0 - 0.18 * (q.y - 545.0)))) * smoothstep(538.0, 546.0, q.y); // (where the cere meets the bill)
  base = mix(base, ${ink('#3a2508')}, 0.75 * smoothstep(923.0, 932.0, q.x) * (1.0 - smoothstep(1001.0, 1006.0, q.x)) * (1.0 - smoothstep(0.7, 2.2 + px * 0.5, abs(q.y - gape))));
  vec2 slit = mat2(0.90, 0.44, -0.44, 0.90) * (q.xy - vec2(978.5, 556.0));
  base = mix(base, vec3(0.030, 0.015, 0.004), 0.85 * step(4.0, q.z) * (1.0 - smoothstep(0.7, 1.15, length(slit / vec2(5.8, 2.6)))));
  // the pale eye, set under a brow that slants down to the bill and shades it
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)});
  if (q.z > 24.0) {
    float d = length(e), brow = e.y - 5.4 + 0.19 * e.x, under = smoothstep(0.5 + px * 0.5, -0.5 - px * 0.5, brow);
    base *= 1.0 - 0.62 * under * smoothstep(-13.0, 0.0, brow) * smoothstep(-40.0, -14.0, e.x) * (1.0 - smoothstep(26.0, 40.0, e.x)) * (1.0 - max(horn, lip)) * smoothstep(24.0, 38.0, q.z); // (its shadow, from behind the eye to the bill)
    vec3 eye = mix(${ink('#cbbd86')}, base, smoothstep(12.2, 13.6, d)); // (a thin pale lid)
    eye = mix(eye, vec3(0.040, 0.030, 0.020), 1.0 - smoothstep(10.4, 11.4, d));
    eye = mix(eye, ${ink('#ded3a0')} * (1.0 - 0.5 * smoothstep(-2.0, 7.0, e.y)), 1.0 - smoothstep(9.2, 10.2, d));
    eye = mix(eye, vec3(0.010, 0.008, 0.007), 1.0 - smoothstep(4.4, 5.4, d));
    eye = mix(eye, vec3(0.80), 1.0 - smoothstep(0.7, 1.7, length(e - vec2(2.2, 1.4))));
    base = mix(base, eye, under * (1.0 - smoothstep(13.0, 14.0, d)));
  }
  return base;
}`,
};
