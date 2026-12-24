// Red-tailed hawk: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/hawk-studio.
import levels from './hawk-data.js';

const K = 0.0385, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [926.8, 569.3, 52.1];
export const hawk = {
  key: 'hawk', levels,
  rig: {
    tilt: 36 * Math.PI / 180, pivot: at(700, 300), hip: at(705, 205), neck: at(866, 492), mouth: [...at(1009, 521), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(754, 15), tip: 0.8, legTuck: 0.95, legLift: 0, footFold: 1.15, legIn: 0.34, laden: 0.42, skyward: true, leg: [0.31, 8.28], toes: at(775, 9), wingSpan: 894 * K, flap: 1, tail: 0.04,
    thighFlat: { from: at(600, 0)[0], to: at(815, 0)[0], x: at(590, 0)[0], y: 190 * K, along: 0.0014 / K, across: 0.0115 / K },
  },
  // Adult, light western bird: streaked belly band, pale mottled shoulders, brick tail with one thin dark band, and from
  // below the dark bar along the front of the inner wing, the dark wrist mark, barred pale flight feathers with dark tips.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF; varying float birdUp;
float hawkHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// soft drops running along u, one lane apart in v: 1 inside a drop. Each has its own size and place.
float hawkDrops(vec2 p, float share, float px) {
  vec2 c = floor(p), f = fract(p) - 0.5; float h = hawkHash(c);
  f += vec2(hawkHash(c + 7.0) - 0.5, hawkHash(c + 13.0) - 0.5) * vec2(0.3, 0.3);
  float d = length(f * vec2(1.35, 2.7 - 1.0 * h));
  return step(h, share) * (1.0 - smoothstep(0.34, 0.50 + px, d)) * clamp(0.75 / max(px, 0.01), 0.0, 1.0);
}
// uneven soft patches, 0 to 1
float hawkNoise(vec2 p) {
  vec2 c = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hawkHash(c), hawkHash(c + vec2(1.0, 0.0)), f.x), mix(hawkHash(c + vec2(0.0, 1.0)), hawkHash(c + 1.0), f.x), f.y);
}
vec3 hawkWing(vec3 base) {
  float along = birdF.x, wide = birdF.y, sheet = abs(birdF.z), open = birdF.w;
  if (birdF.z < 0.0 && open > 0.02 && sheet < 3.5) { // from below
    vec3 dark = ${ink('#33271f')};
    if (sheet < 2.5) {
      float far = (sheet - 2.0) / 0.4, w = max(fwidth(along), 0.0005), bars = along * 11.0;
      base = mix(base, ${ink('#8d857b')}, 0.50 * smoothstep(0.22, 0.42, abs(fract(bars) - 0.5)) * clamp(0.05 / w, 0.0, 1.0) * smoothstep(0.2, 0.35, along) * (1.0 - smoothstep(0.55, 0.8, far)));
      float edge = mix(0.90, 0.70, smoothstep(0.55, 0.85, far)); // (a dark hind edge to the inner wing, wholly dark fingertips)
      base = mix(base, mix(dark, vec3(0.012, 0.010, 0.010), smoothstep(0.55, 0.8, far)), 0.9 * smoothstep(edge, edge + 0.03 + w, along));
    } else {
      float bar = smoothstep(0.02, 0.08, along) * (1.0 - smoothstep(0.62, 0.72, along)); // the dark bar no other hawk here has, wide at the shoulder and tapering out
      float reach = mix(0.40, 0.14, smoothstep(0.1, 0.7, along)) + 0.03 * sin(along * 46.0);
      bar *= 1.0 - smoothstep(reach, reach + 0.05, wide);
      float curl = length((vec2(along, wide) - vec2(0.845, 0.45)) / vec2(0.115, 0.62)); // the dark comma round the wrist
      float wrist = smoothstep(0.62, 0.72, curl) * (1.0 - smoothstep(0.98, 1.08, curl)) * smoothstep(0.855, 0.885, along);
      base = mix(base, dark, 0.92 * max(bar, wrist));
    }
    base = mix(base * mix(vec3(4.6, 2.7, 6.0), vec3(3.4, 2.75, 3.0), smoothstep(-1.0, -0.45, birdUp)), min(base * vec3(1.7, 1.5, 1.6), vec3(0.50, 0.43, 0.36)), smoothstep(-0.55, 0.15, birdUp)); // (the underwing hangs in its own shade over green ground, and drew black unlifted; a raised one turned to the sun needs no lift)
    return mix(${ink('#55453a')}, base, smoothstep(0.35, 0.95, open));
  }
  if (sheet > 3.5) { // the tail: brick above with one thin dark band, a washed pink below
    float w = max(fwidth(along), 0.001), line = smoothstep(0.850, 0.850 + w + 0.008, along) * (1.0 - smoothstep(0.905, 0.905 + w + 0.008, along));
    if (birdF.z < 0.0) base = mix(${ink('#c08f7c')}, ${ink('#a27664')}, smoothstep(0.3, 1.0, abs(wide))) * mix(0.8, 2.2, open) * mix(vec3(1.7, 1.3, 1.6), vec3(0.8), smoothstep(-0.8, 0.0, birdUp));
    base *= 1.0 - 0.22 * smoothstep(0.55, 1.0, abs(wide));
    base = mix(base, ${ink('#2f211a')}, (birdF.z > 0.0 ? 0.85 : 0.35) * line);
    return mix(base, ${ink('#cbb096')}, 0.6 * smoothstep(0.955, 0.985, along));
  }
  ${feathers('#55453a', '#69554a')}
  return base;
}
vec3 hawkFeather(vec3 base) {
  vec3 c = hawkWing(base);
  if (birdF.z < -1.5 && birdF.z > -3.5) c *= mix(vec3(0.55, 0.44, 0.36), vec3(1.0), smoothstep(0.35, 0.9, birdF.w)); // (a folded wing's hidden face caught the sky and shone lavender)
  if (birdF.z > 2.5 && birdF.z < 3.5) { // a loose pale patch over each shoulder
    float fleck = 1.0 - smoothstep(0.45, 1.0, length((birdF.xy - vec2(0.17, 0.50)) / vec2(0.17, 0.38)));
    float n = 0.65 * hawkNoise(vec2(birdF.x * 40.0, birdF.y * 17.0)) + 0.35 * hawkNoise(vec2(birdF.x * 95.0, birdF.y * 34.0) + 9.0);
    c = mix(c, ${ink('#b39d84')}, 0.70 * smoothstep(0.54, 0.80, n + 0.42 * fleck - 0.20) * smoothstep(0.0, 0.25, fleck));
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
  // the belly band: dark drops in lanes across the lower breast, thickest in the middle; none on the feathered thighs
  float leg = smoothstep(14.0, 26.0, q.z) * (1.0 - smoothstep(0.92, 1.06, length((q.xy - vec2(722.0, 170.0)) / vec2(86.0, 100.0))));
  base = mix(base, ${ink('#d8ccb8')}, 0.85 * leg * birdF.w); // (a thigh pressed to the belly in flight takes the belly's colour)
  float low = 1.0 - smoothstep(-52.0, -22.0, td);
  float band = low * (1.0 - leg) * smoothstep(192.0, 206.0, q.y) * smoothstep(-34.0, 26.0, ta) * (1.0 - smoothstep(140.0, 185.0, ta));
  vec2 lane = vec2(ta / 36.0 + 0.5 * mod(floor(side / 19.0), 2.0), side / 19.0);
  base = mix(base, ${ink('#4a3528')}, 0.88 * smoothstep(0.1, 0.5, band) * hawkDrops(lane, 0.45 + 0.5 * band, px / 19.0));
  // the brown hood comes down the sides of the neck in soft points; the throat and chest stay pale
  if (q.y < 410.0 || q.x < 820.0) return base;
  float line = q.x < 860.0 ? 432.0 : q.x < 915.0 ? mix(432.0, 468.0, (q.x - 860.0) / 55.0) : q.x < 932.0 ? mix(468.0, 504.0, (q.x - 915.0) / 17.0) : q.x < 962.0 ? mix(504.0, 530.0, (q.x - 932.0) / 30.0) : 530.0;
  float hood = q.y - line + 26.0 * (hawkNoise(vec2(side / 9.0 + q.x / 11.0, q.y / 60.0)) - 0.5) * (1.0 - smoothstep(500.0, 525.0, q.y));
  float near = (1.0 - smoothstep(16.0, 46.0, abs(hood))) * (1.0 - smoothstep(958.0, 966.0, q.x));
  base = mix(base, mix(${ink('#ddd3c1')}, ${ink('#8a6c54')}, smoothstep(-4.0 - px, 5.0 + px, hood)), near);
  if (q.y < 490.0) return base;
  // pale lores, then the yellow cere and mouth line, and the bill grey at its base and black at its tip
  base = mix(base, ${ink('#b7a48e')}, 0.75 * (1.0 - smoothstep(0.35, 1.0, length((q.xy - vec2(955.0, 556.0)) / vec2(17.0, 15.0)))));
  // the closing line of the bill, the nostril in the cere
  float gape = q.x < 975.0 ? 542.0 : q.x < 990.0 ? mix(542.0, 539.0, (q.x - 975.0) / 15.0) : mix(539.0, 527.0, (q.x - 990.0) / 14.0);
  float beyond = q.x + 0.30 * (q.y - 556.0) - 978.0, upper = smoothstep(gape - 2.0, gape + 1.0, q.y);
  vec3 horn = mix(${ink('#747b81')}, ${ink('#232426')}, smoothstep(4.0, 26.0, (q.x - 980.0) * 0.6 + (552.0 - q.y) * 0.5));
  base = mix(base, horn, max(smoothstep(-1.5 - px, 1.5 + px, beyond), smoothstep(964.0, 968.0, q.x) * (1.0 - upper)));
  float cere = smoothstep(963.0, 967.0 + px, q.x) * (1.0 - smoothstep(-1.5 - px, 1.5 + px, beyond)) * upper;
  float lip = smoothstep(934.0, 942.0, q.x) * (1.0 - smoothstep(970.0, 978.0, q.x)) * (1.0 - smoothstep(3.0, 5.0 + px, abs(q.y - gape + 0.5)));
  base = mix(base, ${ink('#c9ac58')}, max(cere, 0.9 * lip));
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
