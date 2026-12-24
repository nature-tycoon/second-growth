// Red-tailed hawk: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/hawk-studio.
import levels from './hawk-data.js';

const K = 0.0385, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [926.8, 569.3, 52.1];
export const hawk = {
  key: 'hawk', levels,
  rig: {
    tilt: 36 * Math.PI / 180, pivot: at(700, 300), hip: at(705, 205), neck: at(866, 492), mouth: [...at(1012, 518), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(754, 15), tip: 0.8, legTuck: 0.65, legLift: 40 * K, wingSpan: 894 * K, flap: 1, tail: 0.04,
    thighFlat: { from: at(600, 0)[0], to: at(800, 0)[0], x: at(600, 0)[0], y: 175 * K, along: 0.00105 / K, across: 0.0075 / K },
  },
  // Adult, light western bird: streaked belly band, pale mottled shoulders, brick tail with one thin dark band, and from
  // below the dark bar along the front of the inner wing, the dark wrist mark, barred pale flight feathers with dark tips.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF;
float hawkHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// soft drops running along u, one lane apart in v: 1 inside a drop. Each has its own size and place.
float hawkDrops(vec2 p, float share, float px) {
  vec2 c = floor(p), f = fract(p) - 0.5; float h = hawkHash(c);
  f += vec2(hawkHash(c + 7.0) - 0.5, hawkHash(c + 13.0) - 0.5) * vec2(0.3, 0.3);
  float d = length(f * vec2(1.35, 2.7 - 1.0 * h));
  return step(h, share) * (1.0 - smoothstep(0.34, 0.50 + px, d)) * clamp(0.75 / max(px, 0.01), 0.0, 1.0);
}
vec3 hawkWing(vec3 base) {
  float along = birdF.x, wide = birdF.y, sheet = abs(birdF.z), open = birdF.w;
  if (birdF.z < 0.0 && open > 0.02) { // from below
    vec3 dark = ${ink('#33271f')};
    if (sheet < 2.5) {
      float far = (sheet - 2.0) / 0.4, w = max(fwidth(along), 0.0005), bars = along * 15.0;
      base = mix(base, dark, 0.22 * smoothstep(0.05, 0.45, abs(fract(bars) - 0.5)) * clamp(0.04 / w, 0.0, 1.0) * smoothstep(0.15, 0.3, along));
      float edge = mix(0.90, 0.62, smoothstep(0.55, 0.85, far)); // (dark hind edge to the inner wing, wholly dark fingertips)
      base = mix(base, dark, 0.82 * smoothstep(edge, edge + 0.05 + w, along));
    } else if (sheet < 3.5) {
      float px = max(fwidth(wide) * 9.0, fwidth(along) * 16.0);
      base = mix(base, dark, 0.35 * hawkDrops(vec2(wide * 9.0, along * 16.0), 0.45, px) * smoothstep(0.2, 0.4, wide));
      float bar = smoothstep(0.07, 0.12, along) * (1.0 - smoothstep(0.66, 0.74, along)) * (1.0 - smoothstep(0.24, 0.32, wide)); // the mark no other hawk here has
      float wrist = (1.0 - smoothstep(0.7, 1.0, length((vec2(along, wide) - vec2(0.90, 0.80)) / vec2(0.055, 0.24))));
      base = mix(base, dark, 0.92 * max(bar, wrist));
    }
    base = mix(${ink('#4c3b2e')}, base, smoothstep(0.02, 0.5, open));
    return base;
  }
  if (sheet > 3.5) { // the tail: brick above with one thin dark band, a washed pink below
    float w = max(fwidth(along), 0.001), line = smoothstep(0.850, 0.850 + w + 0.008, along) * (1.0 - smoothstep(0.905, 0.905 + w + 0.008, along));
    if (birdF.z < 0.0) base = mix(${ink('#b58d77')}, ${ink('#9a7a68')}, smoothstep(0.3, 1.0, abs(wide))) * 0.8;
    base *= 1.0 - 0.22 * smoothstep(0.55, 1.0, abs(wide));
    base = mix(base, ${ink('#2f211a')}, (birdF.z > 0.0 ? 0.85 : 0.35) * line);
    return mix(base, ${ink('#cbb096')}, 0.6 * smoothstep(0.955, 0.985, along));
  }
  ${feathers('#4c3b2e', '#5c4736')}
  return base;
}
vec3 hawkFeather(vec3 base) {
  vec3 c = hawkWing(base);
  if (abs(birdF.z) > 2.5 && abs(birdF.z) < 3.5 && birdF.z > 0.0) { // pale mottling over the shoulders
    float px = max(fwidth(birdF.y) * 6.0, fwidth(birdF.x) * 13.0);
    c = mix(c, ${ink('#b9a68c')}, 0.55 * hawkDrops(vec2(birdF.y * 6.0, birdF.x * 13.0), 0.5, px) * (1.0 - smoothstep(0.22, 0.42, birdF.x)) * smoothstep(0.12, 0.3, birdF.y));
  }
  return c;
}
vec3 birdCoat(vec3 base) {
  if (abs(birdF.z) > 1.5) return hawkFeather(base);
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001);
  // the body's own axis: tailward and toward the back
  vec2 o = q.xy - vec2(777.0, 366.0); float ta = -(o.x * 0.80902 + o.y * 0.58779), td = o.y * 0.80902 - o.x * 0.58779;
  float under = 1.0 - smoothstep(-34.0, 6.0, td), side = birdP.z / ${K};
  // the belly band: dark drops in lanes across the lower breast, thickest in the middle of the band
  float band = under * smoothstep(48.0, 96.0, ta) * (1.0 - smoothstep(150.0, 200.0, ta)) * step(200.0, q.y);
  vec2 lane = vec2(ta / 24.0 + 0.5 * mod(floor(side / 11.0), 2.0), side / 11.0);
  base = mix(base, ${ink('#4f3a2c')}, 0.80 * band * hawkDrops(lane, 0.85, px / 11.0));
  base = mix(base, ${ink('#7a604b')}, 0.30 * band);
  // a few fine streaks above it, and faint bars on the feathered thighs
  float chest = under * smoothstep(-60.0, -20.0, ta) * (1.0 - smoothstep(40.0, 70.0, ta));
  base = mix(base, ${ink('#76583f')}, 0.35 * chest * hawkDrops(lane * vec2(0.8, 1.0) + 31.0, 0.3, px / 11.0));
  // pale mottling down either side of the back
  float scap = smoothstep(30.0, 60.0, td) * smoothstep(16.0, 34.0, q.z) * smoothstep(-40.0, 10.0, ta) * (1.0 - smoothstep(150.0, 220.0, ta));
  base = mix(base, ${ink('#b9a68c')}, 0.45 * scap * hawkDrops(vec2(ta / 30.0, side / 17.0) + 5.0, 0.5, px / 17.0));
  if (q.y < 490.0 || q.x < 830.0) return base;
  // the closing line of the bill, the nostril in the cere
  float gape = q.x < 975.0 ? 542.0 : q.x < 990.0 ? mix(542.0, 539.0, (q.x - 975.0) / 15.0) : mix(539.0, 527.0, (q.x - 990.0) / 14.0);
  base = mix(base, vec3(0.012, 0.010, 0.009), 0.7 * smoothstep(938.0, 950.0, q.x) * (1.0 - smoothstep(1000.0, 1005.0, q.x)) * (1.0 - smoothstep(0.7, 2.2 + px * 0.5, abs(q.y - gape))));
  base = mix(base, vec3(0.02, 0.017, 0.012), 0.85 * step(4.0, q.z) * (1.0 - smoothstep(0.7, 1.15, length((q.xy - vec2(976.0, 562.0)) / vec2(3.4, 4.6)))));
  // the dark adult eye under its brow
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)});
  if (q.z > 26.0) {
    float d = length(e);
    base *= 1.0 - 0.35 * (1.0 - smoothstep(0.4, 1.0, length((e - vec2(4.0, 10.0)) / vec2(26.0, 9.0))));
    base = mix(base, vec3(0.012, 0.009, 0.007), 1.0 - smoothstep(11.6, 13.2, d));
    base = mix(base, vec3(0.085, 0.042, 0.020), (1.0 - smoothstep(9.6, 11.2, d)) * smoothstep(5.6, 7.2, d) * (1.0 - 0.6 * smoothstep(1.0, 9.0, e.y)));
    base = mix(base, vec3(0.85), 1.0 - smoothstep(1.8, 3.4, length(e - vec2(3.6, 4.4))));
  }
  return base;
}`,
};
