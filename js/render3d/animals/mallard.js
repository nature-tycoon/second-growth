// Mallard, hen and drake: one body, two coats, for the shared bird builder (sculpted-bird.js). Built by tools/mallard-studio.
import levels from './mallard-data.js';

const K = 0.028, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [927.4, 549.8, 44.2], CURL = 6; // CURL: the kind number of the drake's curled tail feathers
const line = (x, pts) => pts.slice(1).reduce((s, [b, v], i) => `mix(${s}, ${v.toFixed(1)}, clamp((${x} - ${pts[i][0].toFixed(1)}) / ${(b - pts[i][0]).toFixed(1)}, 0.0, 1.0))`, pts[0][1].toFixed(1));
const rig = {
  tilt: 10 * Math.PI / 180, pivot: at(700, 235), hip: at(672, 122), neck: at(862, 360), mouth: [...at(1062, 482), 0],
  eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(674, 13), tip: 0.52, legTuck: 0.24, legLift: 34 * K, wingSpan: 722 * K, flap: 2, cocked: 1,
  sink: 182 * K, step: { lift: 26 * K, leg: 148 * K, swing: 0.5 },
  stretch: { root: at(846, 335), nape: at(862, 462), neck: [-25 * K, 62 * K], head: [50 * K, 130 * K], turn: 1.1, reach: 62 * K }, footBack: 1.25, thighFlat: { from: at(590, 0)[0], to: at(770, 0)[0], x: at(668, 0)[0], y: 123 * K, along: 0.0012 / K, across: 0.0033 / K },
};
// Shared by both: where a pixel lies on the resting bird, the blue wing patch, the eye and the bill.
const common = ink => `
varying vec3 birdP; varying vec4 birdF;
vec3 duckAt() { return vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K}); }
#define EDGE(d) smoothstep(-soft, soft, d)
// the blue patch, black then white along both sides: d is the distance outside the blue, w a pixel
vec3 duckPatch(vec3 base, float d, float black, float white, float w) {
  base = mix(base, ${ink('#cfcbc0')}, 1.0 - smoothstep(white - w, white + w, d));
  base = mix(base, ${ink('#1b1c20')}, 1.0 - smoothstep(black - w, black + w, d));
  return mix(base, ${ink('#30427c')}, 1.0 - smoothstep(-w, w, d));
}
vec3 duckWing(vec3 base, float fine, bool under) {
  float open = smoothstep(0.25, 0.6, birdF.w), u = birdF.x, v = birdF.y, id = (fine - 2.0) / 0.4;
  if (under) return base;
  if (fine < 2.5) { // the inner flight feathers, spread: blue across their middles, then black, then white tips
    float w = max(fwidth(u), 0.012), ends = max(0.13 - id, id - 0.53);
    if (ends < 0.0) base = mix(base, duckPatch(base, abs(u - 0.58) - 0.20, 0.07, 0.24, w), open);
  } else { // the white bar and black line at the back edge of the coverts, in front of the blue
    float w = max(fwidth(v), 0.012), along = smoothstep(0.30, 0.33, u) * (1.0 - smoothstep(0.74, 0.77, u));
    base = mix(base, ${ink('#cfcbc0')}, open * along * smoothstep(0.84 - w, 0.84 + w, v));
    base = mix(base, ${ink('#1b1c20')}, open * along * smoothstep(0.94 - w, 0.94 + w, v));
  }
  // folded, a slip of the patch shows low on the wing
  vec3 q = duckAt(); vec2 e = q.xy - vec2(592.0, 262.0); e = vec2(0.93 * e.x + 0.37 * e.y, 0.93 * e.y - 0.37 * e.x);
  float w = max(length(fwidth(e)) * 0.6, 1.0);
  if (e.y < 16.0 && e.y > -40.0) base = mix(base, duckPatch(base, abs(e.x) - 44.0, 7.0, 15.0, w), (1.0 - open) * (1.0 - smoothstep(15.0 - w, 15.0 + w, e.y)));
  return base;
}
vec3 duckFace(vec3 coat, vec3 q, float px, vec3 bill, vec3 ridge) {
  float soft = max(1.6, px * 0.7), face = EDGE(q.x - 964.0 - 0.42 * (q.y - 505.0)) * step(468.0, q.y);
  vec3 b = mix(bill, ridge, smoothstep(3.0, 9.0, q.y - (505.0 - 0.36 * (q.x - 1000.0))) * smoothstep(978.0, 990.0, q.x) * (1.0 - smoothstep(1036.0, 1046.0, q.x)));
  float gape = ${line('q.x', [[957, 499], [975, 493], [1000, 488], [1040, 484], [1062, 482]])};
  b *= 1.0 - 0.18 * (1.0 - smoothstep(gape - 3.0, gape, q.y));
  b = mix(b, vec3(0.03, 0.025, 0.015), 0.7 * (1.0 - smoothstep(0.6, 1.9 + px * 0.4, abs(q.y - gape))) * (1.0 - smoothstep(1052.0, 1060.0, q.x)));
  b = mix(b, vec3(0.03, 0.028, 0.024), 0.85 * (1.0 - smoothstep(0.7, 1.1, length((q.xy - vec2(996.0, 512.0)) / vec2(6.5, 2.6)))) * step(5.0, q.z)); // the nostril
  b = mix(b, vec3(0.035, 0.032, 0.028), 0.85 * smoothstep(1056.0, 1059.0, q.x) * (1.0 - smoothstep(7.0, 10.0, q.z))); // the nail
  coat = mix(coat, b, face);
  if (q.z > 20.0) {
    vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)}); float d = length(e);
    coat = mix(coat, vec3(0.012, 0.009, 0.007), 1.0 - smoothstep(9.0, 10.6, d));
    coat = mix(coat, vec3(0.030, 0.015, 0.009), (1.0 - smoothstep(7.0, 8.6, d)) * smoothstep(4.8, 6.2, d));
    coat = mix(coat, vec3(0.85), 1.0 - smoothstep(1.5, 2.9, length(e - vec2(2.8, 3.8))));
  }
  return coat;
}`;
const drake = (ink, feathers) => common(ink) + `
vec3 drakeWing(vec3 base) {
  ${feathers('#655c53', '#7d766d')}
  return base;
}
vec3 birdCoat(vec3 base) {
  float fine = abs(birdF.z); vec3 q = duckAt();
  if (fine > 5.0) return ${ink('#17191a')}; // the curled feathers
  if (fine > 3.5) { // the tail: white, its middle pair dusky
    float w = max(fwidth(q.z), 1.0);
    return mix(${ink('#c9c6bc')} * (1.0 - 0.22 * smoothstep(0.5, 1.0, abs(birdF.y))), ${ink('#33312e')}, 1.0 - smoothstep(9.0 - w, 10.0 + w, q.z));
  }
  if (fine > 1.5) {
    bool under = birdF.z < 0.0 && birdF.w > 0.5;
    vec3 wing = mix(drakeWing(base), base, 0.35);
    if (under) return base * 2.1; // (the pale underwing hangs in its own shade)
    if (fine > 2.5) wing = mix(wing, ${ink('#a19c93')} * (1.0 + 0.10 * sin(birdF.x * 26.0 + 2.0 * sin(birdF.y * 5.0))), (1.0 - birdF.w) * 0.75 * (1.0 - smoothstep(0.35, 0.95, birdF.x))); // folded, the long pale shoulder feathers lie over it
    return duckWing(wing, fine, under);
  }
  if (q.y < 104.0 && base.r > base.b * 3.0) return base; // the feet
  float px = max(length(fwidth(q)), 0.001), soft = max(1.8, px * 0.7);
  float rag = 2.2 * sin(q.z * 0.13 + q.y * 0.11 + 1.7 * sin(q.y * 0.05)) + 1.6 * sin(q.y * 0.27 + q.z * 0.21);
  // pale grey, with waves too fine to count, browner on the back
  vec3 coat = ${ink('#a7a59f')} * (1.0 + 0.05 * sin(q.y * 0.9 + 2.0 * sin(q.x * 0.11)) * clamp(1.5 / px, 0.0, 1.0));
  coat = mix(coat, ${ink('#7c746a')}, smoothstep(300.0, 345.0, q.y + 0.08 * (q.x - 700.0)));
  coat = mix(coat, ${ink('#543731')} * (1.0 + 0.05 * sin(q.y * 0.21 + 1.6 * sin(q.z * 0.13))), EDGE(q.x - (${line('q.y', [[110, 842], [152, 858], [230, 876], [330, 860], [378, 833]])}) + rag));
  float rump = max(412.0 + 0.6 * (q.y - 160.0) - q.x, (560.0 - q.x) * 0.34 - q.z - 40.0 * step(q.y, 250.0)); // black under the tail and in a wedge up the back
  coat = mix(coat, ${ink('#1c201f')}, EDGE(rump + rag));
  float ring = q.y - 380.0 - 0.24 * (q.x - 835.0) + 0.5 * rag, neck = step(800.0, q.x);
  coat = mix(coat, ${ink('#d5d2c8')}, neck * EDGE(ring));
  vec3 green = mix(${ink('#173f2e')}, ${ink('#235a40')}, smoothstep(0.0, 1.0, 1.0 - length((q.xy - vec2(900.0, 540.0)) / vec2(62.0, 44.0))));
  green = mix(green, ${ink('#1f3547')}, 0.45 * smoothstep(850.0, 822.0, q.x));
  coat = mix(coat, green, neck * EDGE(ring - 13.0));
  return duckFace(coat, q, px, ${ink('#b09d48')}, ${ink('#b09d48')});
}`;
const hen = (ink, feathers) => common(ink) + `
vec3 henWing(vec3 base) {
  ${feathers('#5b4c3c', '#66543f')}
  return base;
}
// rows of round-tipped feathers, dark in the middle with buff edges; they melt into one brown once too fine to draw
vec3 henScale(vec2 at, vec3 dark, vec3 buff, float keep) {
  float row = floor(at.x), px = max(max(fwidth(at.x), fwidth(at.y)), 0.001), y = at.y + 0.5 * row + 0.22 * sin(row * 2.4), s = fract(y) - 0.5, own = fract(sin(row * 12.99 + floor(y) * 78.23) * 437.5), r = fract(at.x) - 1.0 + 1.5 * s * s;
  float rim = max(smoothstep(-0.34, -0.20, r) * (1.0 - smoothstep(0.02, 0.10, r)), 0.0), inner = 0.55 * (1.0 - smoothstep(0.05, 0.12, abs(r + 0.62)));
  return mix(mix(dark, buff, 0.52), mix(dark, buff, max(rim * (0.70 + 0.45 * own), inner * own)) * (0.84 + 0.30 * own), keep * (1.0 - smoothstep(0.22, 0.55, px)));
}
vec3 birdCoat(vec3 base) {
  float fine = abs(birdF.z); vec3 q = duckAt(), dark = ${ink('#493a2b')}, buff = ${ink('#957d5b')};
  if (fine > 3.5) { // the tail: brown, its outer feathers pale
    float out0 = smoothstep(14.0, 44.0, q.z);
    return mix(mix(dark, buff, 0.35 + 0.45 * smoothstep(0.35, 0.9, abs(birdF.y))), ${ink('#bfb29a')}, 0.7 * out0);
  }
  if (fine > 1.5) {
    bool under = birdF.z < 0.0 && birdF.w > 0.5;
    if (under) return base * 2.0;
    vec3 wing = mix(henWing(base), base, 0.25);
    if (fine < 2.5) wing = mix(wing, buff, 0.55 * (1.0 - birdF.w) * smoothstep(0.62, 0.80, birdF.y));
    else wing = mix(wing, henScale(vec2(birdF.y * 4.2, birdF.x * 8.0), dark, buff, 0.85), 1.0 - 0.6 * birdF.w);
    return duckWing(wing, fine, under);
  }
  if (q.y < 104.0 && base.r > base.b * 3.0) return base; // the feet
  float px = max(length(fwidth(q)), 0.001), soft = max(2.5, px * 0.7);
  // mottled all over, the feathers smaller up the breast and neck
  float up = q.y - 380.0 - 0.24 * (q.x - 835.0), high = smoothstep(795.0, 835.0, q.x) * smoothstep(-80.0, 20.0, up);
  float around = atan(q.z, q.y - 235.0) * 104.0;
  vec2 lie = vec2(-(q.x * 0.86 + q.y * 0.34) / 27.0, around / 23.0) + 0.16 * vec2(sin(around * 0.09), sin(q.x * 0.07));
  vec3 coat = henScale(lie, dark, buff, 0.95);
  coat = mix(coat, henScale(vec2(-(q.y + 0.25 * q.x) / 23.0, (q.z - 0.85 * q.x) / 21.0) + 0.14 * vec2(sin(q.z * 0.08), sin(q.y * 0.07)), dark, buff, 0.95), smoothstep(800.0, 846.0, q.x)); // (the breast, its rows across the front)
  coat = mix(coat, mix(dark, buff, 0.72), 0.45 * smoothstep(170.0, 120.0, q.y)); // paler, plainer below
  // neck and head: buff with fine dark streaks
  float streak = smoothstep(0.1, 0.9, sin(q.z * 0.62 + q.x * 0.36 + 2.2 * sin(q.y * 0.06)) * sin(q.y * 0.21 + q.x * 0.13)) * clamp(1.4 / px, 0.0, 1.0);
  vec3 head = mix(${ink('#a18c6d')}, ${ink('#5a4735')}, 0.55 * streak);
  head = mix(head, ${ink('#b09b7b')}, 0.7 * smoothstep(0.0, 1.0, 1.0 - length((q.xy - vec2(935.0, 505.0)) / vec2(48.0, 26.0)))); // plain cheek and throat
  coat = mix(coat, head, high);
  // the dark crown, the pale brow, the dark line through the eye
  if (high > 0.5) {
    float brow = 571.0 - 0.0016 * (q.x - 925.0) * (q.x - 925.0), wob = 1.4 * sin(q.x * 0.19);
    coat = mix(coat, ${ink('#403124')}, 0.88 * EDGE(q.y - brow + wob) );
    float mid = 552.0 - 0.0010 * (q.x - 940.0) * (q.x - 940.0), wide = 5.6 * smoothstep(838.0, 875.0, q.x);
    coat = mix(coat, ${ink('#3b2c20')}, 0.9 * (1.0 - smoothstep(wide - 1.0, wide + 2.0 + px * 0.5, abs(q.y - mid + wob))) * smoothstep(836.0, 868.0, q.x) * smoothstep(20.0, 30.0, q.z)); // (not across the forehead)
  }
  return duckFace(coat, q, px, ${ink('#a9652f')}, ${ink('#4a3a2c')});
}`;
export const mallard = { key: 'mallard', levels, rig: { ...rig, omit: CURL }, coat: hen };
export const mallardDrake = { key: 'mallard-drake', levels, rig, coat: drake };
