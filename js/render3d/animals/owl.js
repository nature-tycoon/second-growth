// Great horned owl: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/owl-studio.
import levels from './owl-data.js';

const K = 0.043, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const BALL = [810, 543, 45], LOOK = [0.86, 0.02, 0.51]; // the middle of an eyeball (x, h, side), and the way it looks: mostly ahead
export const owl = {
  key: 'owl', levels,
  rig: {
    tilt: 48 * Math.PI / 180, pivot: at(700, 300), hip: at(690, 200), neck: at(724, 476), mouth: [...at(880, 474), 0],
    eye: [...at(831, 544), 54 * K], ankle: at(684, 15), tip: 0.8, legTuck: 0.64, legLift: 0, footFold: 1.15, legIn: 0.34, laden: 0.42, skyward: true, leg: at(684, 205), toes: at(712, 9), wingSpan: 756 * K, flap: 1, tail: 0.04, step: { lift: 30 * K, leg: 190 * K, swing: 0.5 },
    thighFlat: { from: at(560, 0)[0], to: at(790, 0)[0], x: at(620, 0)[0], y: 119 * K, along: 0.0046 / K, across: 0.0065 / K },
    crest: { back: 0.95, from: 600 * K, to: 636 * K, root: at(800, 600) }, // (its ear tufts lie back as it flies)
  },
  // Dark coastal bird: soft mottling above, dark blotches on the breast turning to fine bars on the belly, a white bib, and a face of two
  // shallow tawny dishes, each with a dark rim, under pale brows.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF; varying float birdUp;
float owlHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float owlNoise(vec2 p) { // uneven soft patches, 0 to 1
  vec2 c = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(owlHash(c), owlHash(c + vec2(1.0, 0.0)), f.x), mix(owlHash(c + vec2(0.0, 1.0)), owlHash(c + 1.0), f.x), f.y);
}
vec3 owlMottle(vec3 base, vec2 p, float px) { // dark and pale flecks, soft, and gone before they could sparkle far away
  float on = clamp(0.55 / max(px, 0.01), 0.0, 1.0), n = owlNoise(p), m = owlNoise(p * 1.7 + 31.0);
  base *= 1.0 - 0.30 * on * smoothstep(0.42, 0.80, n);
  return mix(base, ${ink('#8d8070')}, 0.34 * on * smoothstep(0.55, 0.90, m) * (1.0 - smoothstep(0.45, 0.7, n)));
}
float owlBars(float along, float wide, float far) { // (slanted across each feather, or neighbours' bars sit half a step apart and the wing looks like a checkerboard)
  return (along - 0.10 * wide * smoothstep(0.0, 0.2, far) * (1.0 - smoothstep(0.6, 0.85, far))) * 6.0 + 0.2;
}
vec3 owlVane(vec3 base) { // (the shared feather shading, which returns early)
  ${feathers('#4f463e', '#534a42')}
  return base;
}
vec3 owlWing(vec3 base) {
  float along = birdF.x, wide = birdF.y, sheet = abs(birdF.z), open = birdF.w;
  if (birdF.z < 0.0 && open > 0.02 && sheet < 3.5) { // from below
    vec3 dark = ${ink('#4a3d32')};
    if (sheet < 2.5) {
      float far = (sheet - 2.0) / 0.4, w = max(fwidth(along), 0.0005), bars = owlBars(along, wide, far);
      base = mix(base, dark, mix(0.42, 0.68, smoothstep(0.4, 0.8, far)) * smoothstep(0.20, 0.34, abs(fract(bars) - 0.5)) * clamp(0.09 / w, 0.0, 1.0) * smoothstep(0.24, 0.36, along));
    } else {
      float curl = length((vec2(along, wide) - vec2(0.86, 0.42)) / vec2(0.10, 0.60)); // the small dark comma at the wrist
      base = mix(base, dark, 0.8 * smoothstep(0.60, 0.74, curl) * (1.0 - smoothstep(0.98, 1.10, curl)) * smoothstep(0.865, 0.895, along));
      base *= 1.0 - 0.14 * smoothstep(0.45, 0.75, owlNoise(vec2(along * 22.0, wide * 10.0)));
    }
    base = mix(base * mix(vec3(3.5, 2.6, 3.1), vec3(3.0, 2.6, 2.2), smoothstep(-1.0, -0.5, birdUp)), min(base * vec3(1.6, 1.5, 1.5), vec3(0.42, 0.37, 0.30)), smoothstep(-0.55, 0.0, birdUp)); // (the underwing hangs in its own shade and drew nearly black unlifted; a raised one turned to the sun needs no lift. Judged on the live map: redder and bluer than this went purple, less went olive)
    return mix(${ink('#4f463e')}, base, smoothstep(0.35, 0.95, open));
  }
  if (sheet > 3.5) { // the short tail: soft dark bars on both faces
    float w = max(fwidth(along), 0.001);
    base = mix(base, ${ink('#7a6d5d')}, 0.36);
    base *= 1.0 - 0.45 * smoothstep(0.16, 0.32, abs(fract(along * 5.0 + 0.35 + 0.06 * abs(wide)) - 0.5)) * clamp(0.09 / w, 0.0, 1.0);
    base *= 1.0 - 0.18 * smoothstep(0.6, 1.0, abs(wide));
    if (birdF.z < 0.0) base *= mix(1.0, 2.0, open) * mix(vec3(1.6, 1.4, 1.2), vec3(0.85), smoothstep(-0.8, 0.0, birdUp));
    return base;
  }
  base = mix(base, owlVane(base), sheet < 2.5 ? 0.25 : 0.6);
  float w = max(fwidth(along), 0.0005);
  if (sheet < 2.5) { // broad soft bars across the flight feathers
    base = mix(base, ${ink('#7d705f')}, 0.38);
    base *= 1.0 - 0.42 * smoothstep(0.16, 0.34, abs(fract(owlBars(along, wide, (sheet - 2.0) / 0.4)) - 0.5)) * clamp(0.09 / w, 0.0, 1.0);
  } else base = owlMottle(base, vec2(along * 26.0, wide * 13.0), max(w * 26.0, fwidth(wide) * 13.0));
  return base;
}
vec3 owlFeather(vec3 base) {
  vec3 c = owlWing(base);
  if (birdF.z < -1.5 && birdF.z > -3.5) c *= mix(vec3(0.24, 0.19, 0.16), vec3(1.0), smoothstep(0.05, 0.40, birdF.w)); // (a folded wing's hidden face caught the sky and shone lavender)
  return c;
}
vec3 birdCoat(vec3 base) {
  if (abs(birdF.z) > 1.5) return owlFeather(base);
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001), side = birdP.z / ${K};
  // the body's own axis: tailward and toward the back; round: the way round it
  vec2 o = q.xy - vec2(715.0, 365.0); float ta = -(o.x * 0.66913 + o.y * 0.74314), td = o.y * 0.66913 - o.x * 0.74314, round = atan(q.z, -td - 20.0) * 100.0;
  float low = 1.0 - smoothstep(-30.0, 25.0, td), body = 1.0 - smoothstep(452.0, 470.0, q.y), leg = smoothstep(150.0, 105.0, q.y);
  low = max(low, smoothstep(588.0, 602.0, q.x) * (1.0 - smoothstep(192.0, 222.0, q.y)));
  // the breast's dark blotches, thinning into fine wavy bars down the belly; none on the pale feathered legs
  float blot = 0.68 * owlNoise(vec2(ta / 21.0, side / 13.0)) + 0.32 * owlNoise(vec2(ta / 8.0 + 9.0, side / 6.0)), blotch = smoothstep(0.50, 0.62 + 0.02 * px, blot) * clamp(9.0 / px, 0.0, 1.0);
  float chest = smoothstep(75.0, 5.0, ta);
  float wave = ta + 5.0 * sin(round / 13.0) + 4.0 * owlNoise(vec2(round / 17.0, ta / 30.0)), bar = smoothstep(0.20, 0.38, abs(fract(wave / 17.0) - 0.5)) * clamp(6.0 / px, 0.0, 1.0);
  base = mix(base, ${ink('#4a3b2f')}, low * body * (1.0 - leg) * max(0.74 * chest * blotch, 0.46 * (1.0 - chest) * bar * (0.45 + 0.8 * owlNoise(vec2(round / 19.0 + 5.0, ta / 11.0)))));
  if (low < 1.0 || q.y > 452.0) {
    vec3 coat = owlMottle(base, vec2(ta / 12.0, (q.z - td) / 8.0), px / 8.0);
    if (q.x > 730.0 && q.y > 480.0) coat = mix(coat, owlMottle(base, vec2(side / 6.5, (q.x - q.y) / 8.0), px / 6.5), smoothstep(735.0, 770.0, q.x) * smoothstep(480.0, 510.0, q.y)); // (over the crown and down the forehead)
    base = mix(base, coat, max(1.0 - low, 1.0 - body) * (1.0 - leg));
  }
  if (q.y < 230.0 || q.x < 730.0) return base;
  // the white bib, running down the middle of the breast in a ragged stripe
  float rag = owlNoise(vec2(side / 9.0, q.y / 15.0)) - 0.5, bib = (1.0 - smoothstep(58.0, 80.0, q.z + 16.0 * rag)) * smoothstep(-9.0, 9.0, q.y - 410.0 - 0.42 * q.z + 46.0 * rag) * (1.0 - smoothstep(-5.0, 5.0, q.y - 447.0 - 0.38 * q.z - 12.0 * rag));
  float stripe = (1.0 - smoothstep(0.0, 7.0, q.z - mix(3.0, 34.0, smoothstep(280.0, 420.0, q.y)) + 22.0 * rag)) * smoothstep(262.0, 330.0, q.y) * (1.0 - smoothstep(430.0, 445.0, q.y));
  base = mix(base, ${ink('#d6d1c7')}, max(bib * smoothstep(775.0, 800.0, q.x), 0.62 * stripe * smoothstep(780.0, 800.0, q.x)));
  if (q.y < 452.0) return base;
  // --- the face: each dish is mostly a circle seen along its own axis, about 42 degrees out, and partly one seen from the front, so its rim reads round from both
  float tall = (q.y - 534.0) * (q.y < 534.0 ? 1.17 : 1.0); vec3 out3 = vec3(q.x - 816.0, tall, q.z - 50.0); float rim = 0.7 * length(out3 - dot(out3, vec3(0.74, 0.0, 0.67)) * vec3(0.74, 0.0, 0.67)) + 0.3 * length(vec2(1.04 * (q.z - 41.0), tall)), ahead = smoothstep(756.0, 772.0, q.x), line = 538.0 + 0.78 * (q.z - 8.0), over = q.y - line;
  float dish = ahead * (1.0 - smoothstep(mix(50.0, 40.0, smoothstep(810.0, 838.0, q.x)), 54.0 + px, rim)) * (1.0 - smoothstep(-2.0, 2.0 + px, over));
  vec3 tawny = mix(${ink('#a18360')}, ${ink('#84694c')}, smoothstep(18.0, 50.0, rim));
  tawny *= 1.0 - 0.10 * smoothstep(0.35, 0.7, owlNoise(vec2(atan(q.y - 530.0, q.z - 40.0) * 7.0, rim / 30.0))) * clamp(5.0 / px, 0.0, 1.0); // (faint rays)
  tawny = mix(tawny, ${ink('#aaa196')}, 0.85 * smoothstep(50.0, 22.0, q.z + 0.35 * (q.y - 526.0) + 16.0 * (owlNoise(vec2(atan(q.y - 520.0, q.z - 8.0) * 9.0, 3.0)) - 0.5))); // (greyer bristles round the bill)
  base = mix(base, tawny, dish);
  // pale bristles over and inside the eye, soft
  float halo = length(vec2(q.z - 41.0, (q.y - 547.0) * 1.05));
  base = mix(base, ${ink('#cfc8bc')}, 0.62 * dish * smoothstep(17.0, 22.0, halo) * (1.0 - smoothstep(25.0, 34.0, halo)) * smoothstep(-8.0, 14.0, (q.y - 543.0) - 0.9 * (q.z - 45.0)));
  // chin: brown under the bill, and a pale edge below each dish
  float under = ahead * smoothstep(54.0, 58.0, rim) * (1.0 - smoothstep(500.0, 512.0, q.y)) * (1.0 - smoothstep(812.0, 846.0, q.x));
  base = mix(base, ${ink('#7a5f45')}, 0.7 * ahead * (1.0 - smoothstep(484.0, 494.0, q.y)) * (1.0 - smoothstep(26.0, 60.0, q.z)) * smoothstep(456.0, 464.0, q.y));
  base = mix(base, ${ink('#c4bcae')}, 0.55 * under * (1.0 - smoothstep(66.0, 72.0, rim)) * smoothstep(22.0, 56.0, q.z));
  // the dark rim, open over the brow and fading out toward the bill
  float ring = smoothstep(48.5 - px, 51.5, rim) * (1.0 - smoothstep(58.5, 61.5 + px, rim)) * smoothstep(44.0, 66.0, q.z) * (1.0 - smoothstep(816.0, 842.0, q.x)) * (1.0 - smoothstep(-2.0, 8.0, over));
  base = mix(base, ${ink('#241c17')}, 0.92 * ahead * ring);
  // the brow: a pale line from over the bill out toward the tuft, dark above it (lifted, and less green: it faces down at the grass)
  float reach = smoothstep(3.0, 8.0, q.z) * (1.0 - smoothstep(54.0, 72.0, q.z)) * smoothstep(780.0, 795.0, q.x);
  base = mix(base, ${ink('#2e2620')}, 0.70 * smoothstep(14.0, 30.0, q.z) * (1.0 - smoothstep(76.0, 92.0, q.z)) * smoothstep(1.0, 5.0, over) * (1.0 - smoothstep(12.0, 22.0, over)) * smoothstep(770.0, 785.0, q.x));
  base = mix(base, ${ink('#d8d1c4')} * vec3(1.6, 1.5, 1.5), 0.92 * reach * smoothstep(-7.0 - px, -4.0, over) * (1.0 - smoothstep(0.0, 3.0 + px, over)));
  // the tufts: nearly black, tawny along the inner edge
  float tuft = smoothstep(606.0, 622.0, q.y) * smoothstep(34.0, 48.0, q.z);
  base = mix(base, mix(${ink('#30271f')}, ${ink('#8b7860')}, 0.75 * smoothstep(-4.0, -12.0, q.z - 50.0 - 0.75 * (q.y - 576.0) + 14.0 * (owlNoise(q.xy / 7.0) - 0.4)) * smoothstep(-6.0, 6.0, q.x - 806.0 + 1.02 * (q.y - 574.0))), tuft);
  // the bill, dark grey, half hidden in its bristles
  float gape = mix(490.0, 484.0, smoothstep(862.0, 884.0, q.x)), horn = smoothstep(-1.5 - px, 1.5 + px, mix(3.5, 9.5, smoothstep(464.0, 500.0, q.y)) - q.z - 5.0 * smoothstep(502.0, 526.0, q.y)) * smoothstep(866.0, 871.0, q.x + 0.35 * (500.0 - q.y)) * (1.0 - smoothstep(522.0, 528.0, q.y)) * smoothstep(463.0, 466.0, q.y);
  base = mix(base, mix(${ink('#5f5b56')}, ${ink('#2a2724')}, smoothstep(516.0, 478.0, q.y)), horn);
  // the eye: rings round the way it looks, on its own ball, so they stay round from every side
  vec3 v = q - vec3(${BALL.map(n => n.toFixed(1)).join(', ')}), look = normalize(vec3(${LOOK.join(', ')}));
  float fore = dot(v, look), d = length(v - fore * look);
  if (fore > 4.0 && d < 30.0) {
    vec3 ahead3 = normalize(vec3(0.92, 0.02, 0.39)); // (the pupil looks further ahead than the eye faces, or the two stare apart)
    float lid = v.y - 14.5 - 0.30 * (dot(v, vec3(-look.z, 0.0, look.x))); // (the brow's shadow lies over its top)
    base *= 1.0 - 0.30 * (1.0 - smoothstep(20.0, 27.0, d));
    vec3 eye = mix(${ink('#e9b92e')}, ${ink('#c8901d')}, smoothstep(10.0, 18.5, d));
    eye *= 1.0 - 0.45 * smoothstep(-9.0, 1.0, lid);
    eye = mix(eye, vec3(0.008, 0.007, 0.006), 1.0 - smoothstep(9.8, 10.8 + px * 0.5, length(v - dot(v, ahead3) * ahead3)));
    eye = mix(eye, vec3(0.014, 0.011, 0.009), max(smoothstep(18.4 - px * 0.3, 19.6, d), smoothstep(-1.0, 1.5 + px * 0.5, lid)));
    eye = mix(eye, vec3(0.85), 1.0 - smoothstep(2.4, 3.9, length(v.xy - vec2(20.0, 7.5)) + abs(v.z - 9.0) * 0.5));
    base = mix(base, eye, 1.0 - smoothstep(20.6, 22.2 + px * 0.5, d));
  }
  return base;
}`,
};
