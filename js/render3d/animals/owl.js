// Great horned owl: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/owl-studio.
import levels from './owl-data.js';

const K = 0.043, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const BALL = [816, 543, 45], LOOK = [0.875, 0.03, 0.483]; // the middle of an eyeball (x, h, side), and the way it looks: mostly ahead
export const owl = {
  key: 'owl', levels,
  rig: {
    tilt: 48 * Math.PI / 180, pivot: at(700, 300), hip: at(690, 200), neck: at(724, 476), mouth: [...at(883, 474), 0],
    eye: [...at(833, 544), 54 * K], ankle: at(684, 15), tip: 0.8, legTuck: 0.64, legLift: 0, footFold: 1.15, legIn: 0.34, laden: 0.42, skyward: true, leg: at(684, 205), toes: at(712, 9), wingSpan: 756 * K, flap: 1, tail: 0.04, step: { lift: 30 * K, leg: 190 * K, swing: 0.5 },
    thighFlat: { from: at(560, 0)[0], to: at(790, 0)[0], x: at(590, 0)[0], y: 123 * K, along: 0.0042 / K, across: 0.0095 / K },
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
vec3 owlVane(vec3 base) { // (the shared feather shading, which returns early)
  ${feathers('#4f463e', '#534a42')}
  return base;
}
vec3 owlWing(vec3 base) {
  float along = birdF.x, wide = birdF.y, sheet = abs(birdF.z), open = birdF.w;
  if (birdF.z < 0.0 && open > 0.02 && sheet < 3.5) { // from below
    vec3 dark = ${ink('#4a3d32')};
    if (sheet < 2.5) {
      float far = (sheet - 2.0) / 0.4, w = max(fwidth(along), 0.0005), bars = along * 6.5 + 0.2;
      base = mix(base, dark, mix(0.42, 0.68, smoothstep(0.4, 0.8, far)) * smoothstep(0.20, 0.34, abs(fract(bars) - 0.5)) * clamp(0.09 / w, 0.0, 1.0) * smoothstep(0.24, 0.36, along));
    } else {
      float curl = length((vec2(along, wide) - vec2(0.86, 0.42)) / vec2(0.10, 0.60)); // the small dark comma at the wrist
      base = mix(base, dark, 0.8 * smoothstep(0.60, 0.74, curl) * (1.0 - smoothstep(0.98, 1.10, curl)) * smoothstep(0.865, 0.895, along));
      float w = max(fwidth(wide), 0.0005);
      base = mix(base, dark, 0.20 * smoothstep(0.18, 0.40, abs(fract(wide * 6.0 + 0.6 * sin(along * 30.0)) - 0.5)) * clamp(0.08 / w, 0.0, 1.0));
    }
    base = mix(base * mix(vec3(4.2, 2.7, 4.6), vec3(3.0, 2.6, 2.2), smoothstep(-1.0, -0.5, birdUp)), min(base * vec3(1.6, 1.5, 1.5), vec3(0.42, 0.37, 0.30)), smoothstep(-0.55, 0.0, birdUp)); // (the underwing hangs in its own shade and drew nearly black unlifted; a raised one turned to the sun needs no lift)
    return mix(${ink('#4f463e')}, base, smoothstep(0.35, 0.95, open));
  }
  if (sheet > 3.5) { // the short tail: soft dark bars on both faces
    float w = max(fwidth(along), 0.001);
    base = mix(base, ${ink('#7a6d5d')}, 0.36);
    base *= 1.0 - 0.45 * smoothstep(0.16, 0.32, abs(fract(along * 5.0 + 0.35 + 0.06 * abs(wide)) - 0.5)) * clamp(0.09 / w, 0.0, 1.0);
    base *= 1.0 - 0.18 * smoothstep(0.6, 1.0, abs(wide));
    if (birdF.z < 0.0) base *= mix(1.0, 2.0, open) * mix(vec3(1.7, 1.3, 1.6), vec3(0.85), smoothstep(-0.8, 0.0, birdUp));
    return base;
  }
  base = mix(base, owlVane(base), 0.6);
  float w = max(fwidth(along), 0.0005);
  if (sheet < 2.5) { // broad soft bars across the flight feathers
    base = mix(base, ${ink('#7d705f')}, 0.38);
    base *= 1.0 - 0.42 * smoothstep(0.16, 0.34, abs(fract(along * 6.5 + 0.2) - 0.5)) * clamp(0.09 / w, 0.0, 1.0);
  } else base = owlMottle(base, vec2(along * 26.0, wide * 13.0), max(w * 26.0, fwidth(wide) * 13.0));
  return base;
}
vec3 owlFeather(vec3 base) {
  vec3 c = owlWing(base);
  if (birdF.z < -1.5 && birdF.z > -3.5) c *= mix(vec3(0.24, 0.19, 0.16), vec3(1.0), smoothstep(0.35, 0.9, birdF.w)); // (a folded wing's hidden face caught the sky and shone lavender)
  return c;
}
vec3 birdCoat(vec3 base) {
  if (abs(birdF.z) > 1.5) return owlFeather(base);
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001), side = birdP.z / ${K};
  // the body's own axis: tailward and toward the back; round: the way round it
  vec2 o = q.xy - vec2(715.0, 365.0); float ta = -(o.x * 0.66913 + o.y * 0.74314), td = o.y * 0.66913 - o.x * 0.74314, round = atan(q.z, -td - 20.0) * 100.0;
  float low = 1.0 - smoothstep(-30.0, 25.0, td), body = 1.0 - smoothstep(452.0, 470.0, q.y), leg = smoothstep(150.0, 105.0, q.y);
  // the breast's dark blotches, thinning into fine wavy bars down the belly; none on the pale feathered legs
  float blot = 0.68 * owlNoise(vec2(ta / 21.0, side / 13.0)) + 0.32 * owlNoise(vec2(ta / 8.0 + 9.0, side / 6.0)), blotch = smoothstep(0.50, 0.62 + 0.02 * px, blot) * clamp(9.0 / px, 0.0, 1.0);
  float chest = smoothstep(75.0, 5.0, ta);
  float wave = ta + 5.0 * sin(round / 13.0) + 4.0 * owlNoise(vec2(round / 17.0, ta / 30.0)), bar = smoothstep(0.20, 0.38, abs(fract(wave / 17.0) - 0.5)) * clamp(6.0 / px, 0.0, 1.0);
  base = mix(base, ${ink('#4a3b2f')}, low * body * (1.0 - leg) * max(0.74 * chest * blotch, 0.46 * (1.0 - chest) * bar * (0.45 + 0.8 * owlNoise(vec2(round / 19.0 + 5.0, ta / 11.0)))));
  if (low < 1.0 || q.y > 452.0) base = mix(base, owlMottle(base, vec2(ta / 12.0, round / 7.5), px / 7.5), max(1.0 - low, 1.0 - body) * (1.0 - leg));
  if (q.y < 230.0 || q.x < 730.0) return base;
  // the white bib, running down the middle of the breast in a ragged stripe
  float rag = owlNoise(vec2(side / 9.0, q.y / 15.0)) - 0.5, bib = (1.0 - smoothstep(58.0, 80.0, q.z + 16.0 * rag)) * smoothstep(-7.0, 7.0, q.y - 412.0 - 0.24 * q.z + 34.0 * rag) * (1.0 - smoothstep(456.0, 464.0, q.y));
  float stripe = (1.0 - smoothstep(0.0, 7.0, q.z - mix(3.0, 34.0, smoothstep(280.0, 420.0, q.y)) + 22.0 * rag)) * smoothstep(262.0, 330.0, q.y) * (1.0 - smoothstep(430.0, 445.0, q.y));
  base = mix(base, ${ink('#d6d1c7')}, max(bib * smoothstep(775.0, 800.0, q.x), 0.62 * stripe * smoothstep(780.0, 800.0, q.x)));
  if (q.y < 452.0) return base;
  // --- the face, laid out in its own plane (out from the middle, and up)
  float rim = length(vec2((q.z - 40.0) * 1.08, q.y - 530.0)), ahead = smoothstep(756.0, 772.0, q.x), line = 538.0 + 0.78 * (q.z - 8.0), over = q.y - line;
  float dish = ahead * (1.0 - smoothstep(50.0, 54.0 + px, rim)) * (1.0 - smoothstep(-2.0, 2.0 + px, over));
  vec3 tawny = mix(${ink('#987a59')}, ${ink('#806347')}, smoothstep(18.0, 50.0, rim));
  tawny *= 1.0 - 0.10 * smoothstep(0.35, 0.7, owlNoise(vec2(atan(q.y - 530.0, q.z - 40.0) * 7.0, rim / 30.0))) * clamp(5.0 / px, 0.0, 1.0); // (faint rays)
  tawny = mix(tawny, ${ink('#aaa196')}, smoothstep(36.0, 20.0, q.z + 0.25 * (q.y - 520.0))); // (greyer bristles round the bill)
  base = mix(base, tawny, dish);
  // chin: brown under the bill, and a pale edge below each dish
  float under = ahead * smoothstep(54.0, 58.0, rim) * (1.0 - smoothstep(500.0, 512.0, q.y));
  base = mix(base, ${ink('#7a5f45')}, 0.8 * ahead * (1.0 - smoothstep(484.0, 494.0, q.y)) * (1.0 - smoothstep(34.0, 52.0, q.z)) * smoothstep(456.0, 464.0, q.y));
  base = mix(base, ${ink('#d0c9bc')}, 0.75 * under * (1.0 - smoothstep(66.0, 72.0, rim)) * smoothstep(26.0, 40.0, q.z));
  // the dark rim, open over the brow and fading out toward the bill
  float ring = smoothstep(48.5 - px, 51.5, rim) * (1.0 - smoothstep(58.5, 61.5 + px, rim)) * smoothstep(52.0, 76.0, q.z) * (1.0 - smoothstep(-6.0, 6.0, over));
  base = mix(base, ${ink('#241c17')}, 0.92 * ahead * ring);
  // the brow: a pale line from over the bill out toward the tuft, dark above it
  float reach = smoothstep(3.0, 8.0, q.z) * (1.0 - smoothstep(54.0, 72.0, q.z)) * smoothstep(780.0, 795.0, q.x);
  base = mix(base, ${ink('#2e2620')}, 0.70 * smoothstep(14.0, 30.0, q.z) * (1.0 - smoothstep(76.0, 92.0, q.z)) * smoothstep(1.0, 5.0, over) * (1.0 - smoothstep(12.0, 22.0, over)) * smoothstep(770.0, 785.0, q.x));
  base = mix(base, ${ink('#cbc4b7')}, 0.85 * reach * smoothstep(-7.0 - px, -4.0, over) * (1.0 - smoothstep(0.0, 3.0 + px, over)));
  // the tufts: nearly black, tawny along the inner edge
  float tuft = smoothstep(606.0, 622.0, q.y) * smoothstep(34.0, 48.0, q.z);
  base = mix(base, mix(${ink('#33291f')}, ${ink('#8d765c')}, 0.7 * smoothstep(6.0, -8.0, q.z - 62.0 - 0.72 * (q.y - 600.0)) * smoothstep(770.0, 745.0, q.x + 0.4 * (q.y - 620.0) - 20.0)), tuft);
  // the bill, dark grey, half hidden in its bristles
  float gape = mix(490.0, 484.0, smoothstep(862.0, 884.0, q.x)), horn = smoothstep(-1.5 - px, 1.5 + px, mix(4.0, 13.0, smoothstep(464.0, 500.0, q.y)) - q.z - 5.0 * smoothstep(502.0, 526.0, q.y)) * smoothstep(862.0, 867.0, q.x + 0.25 * (500.0 - q.y)) * (1.0 - smoothstep(522.0, 528.0, q.y)) * smoothstep(463.0, 466.0, q.y);
  base = mix(base, mix(${ink('#5f5b56')}, ${ink('#2a2724')}, smoothstep(516.0, 478.0, q.y)), horn);
  // the eye: rings round the way it looks, on its own ball, so they stay round from every side
  vec3 v = q - vec3(${BALL.map(n => n.toFixed(1)).join(', ')}), look = normalize(vec3(${LOOK.join(', ')}));
  float fore = dot(v, look), d = length(v - fore * look);
  if (fore > 4.0 && d < 30.0) {
    float lid = v.y - 14.0 - 0.18 * (dot(v, vec3(-look.z, 0.0, look.x))); // (the brow's shadow lies over its top)
    base *= 1.0 - 0.45 * (1.0 - smoothstep(18.0, 27.0, d));
    vec3 eye = mix(${ink('#e0ad1f')}, ${ink('#c98a12')}, smoothstep(9.0, 15.5, d));
    eye *= 1.0 - 0.45 * smoothstep(-9.0, 1.0, lid);
    eye = mix(eye, vec3(0.008, 0.007, 0.006), 1.0 - smoothstep(7.4, 8.4 + px * 0.5, d));
    eye = mix(eye, vec3(0.014, 0.011, 0.009), max(smoothstep(16.0 - px * 0.3, 17.2, d), smoothstep(-1.0, 1.5 + px * 0.5, lid)));
    eye = mix(eye, vec3(0.85), 1.0 - smoothstep(1.6, 3.0, length(v.xy - vec2(18.0, 6.5)) + abs(v.z - 8.0) * 0.5));
    base = mix(base, eye, 1.0 - smoothstep(18.2, 19.8 + px * 0.5, d));
  }
  return base;
}`,
};
