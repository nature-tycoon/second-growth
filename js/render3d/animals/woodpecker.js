// Pileated woodpecker, a male: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/woodpecker-studio.
import levels from './woodpecker-data.js';

const K = 0.028, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [931.0, 574.2, 46.0];
// a line through points, as shader code: how high an edge runs at each x (or how far forward at each height)
const line = (x, pts) => pts.slice(1).reduce((s, [b, v], i) => `mix(${s}, ${v.toFixed(1)}, clamp((${x} - ${pts[i][0].toFixed(1)}) / ${(b - pts[i][0]).toFixed(1)}, 0.0, 1.0))`, pts[0][1].toFixed(1));
export const woodpecker = {
  key: 'woodpecker', levels,
  rig: {
    tilt: 32 * Math.PI / 180, pivot: at(690, 285), hip: at(680, 150), neck: at(838, 420), mouth: [...at(1118, 547), 0], cocked: true,
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(724, 15), tip: 0.74, legTuck: 0.38, legLift: 62 * K, wingSpan: 780 * K, flap: 2,
    thighFlat: { from: at(560, 0)[0], to: at(790, 0)[0], x: at(590, 0)[0], y: 152 * K, along: 0.0021 / K, across: 0.0066 / K },
    crest: { root: at(890, 575), from: 590 * K, to: 645 * K, back: 0.3 },
    // On a trunk: 16 degrees off the bark, tail tip and feet on it, the bill reaching it at the strike
    cling: { pitch: 74 * Math.PI / 180, bark: -90 * K, foot: [95 * K, 86 * K], stagger: 14 * K, shank: [...at(669, 106), 66 * K], ankleZ: 75 * K,
      knee: [38 * K, 52 * K, 16 * K], tail: 0.28, tailLength: 334 * K, look: 0.72, strike: 1.22, clear: 550 * K, brace: 530 * K },
  },
  // The red crest and moustache, white face and neck stripes, dark mask, pale eye and bill, the white underwing and the small
  // white crescent over the outer flight feathers, per pixel (the same lines as tools/woodpecker-studio/coat.py).
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF;
vec3 peckerWing(vec3 base) {
  ${feathers('#3a3938', '#4d4b49')}
  return base;
}
vec3 birdCoat(vec3 base) {
  float fine = abs(birdF.z);
  vec3 white = ${ink('#d2d0c8')}, red = ${ink('#a3292a')}, warm = vec3(0.98, 0.94, 0.87); // (warm: the sky turns a neutral black navy)
  base *= warm;
  if (birdF.z < -3.5) return base * 0.6; // (the tail's underside, turned to the ground, or it shines pale from below)
  if (fine > 1.5) {
    float u = birdF.x, v = birdF.y, id = (fine - 2.0) / 0.4; bool under = birdF.z < 0.0 && birdF.w > 0.5;
    base = mix(peckerWing(base), base, 0.5 * step(0.0, birdF.z));
    if (under) return base * (fine > 2.5 ? 2.3 : 2.1); // (white linings: they hang in their own shade)
    if (fine < 2.5) base = mix(base, white, 0.9 * birdF.w * smoothstep(0.50, 0.58, id) * (1.0 - smoothstep(0.90, 0.95, id)) * smoothstep(0.02, 0.05, u) * (1.0 - smoothstep(0.11, 0.15, u + 0.03 * v * v)));
    return base;
  }
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001), soft = max(2.2, px * 0.8);
  // faint broad mottling, so the black breast and flank do not read as one flat patch
  base *= 1.0 + 0.07 * sin(q.x * 0.062 + 1.9 * sin(q.y * 0.038)) * sin(q.y * 0.077 + 1.3 * sin(q.z * 0.05 + q.x * 0.021)) * smoothstep(150.0, 190.0, q.y);
  if (q.y < 290.0 || q.x < 760.0) return base;
  #define EDGE(d) smoothstep(-soft, soft, d)
  float ragX = 2.6 * sin(q.y * 0.16 + 1.9 * sin(q.y * 0.057)) + 1.6 * sin(q.y * 0.41 + 1.3 * sin(q.y * 0.09)); // (frayed like feather tips, never a regular saw)
  float ragY = 1.8 * sin(q.x * 0.15 + 1.7 * sin(q.x * 0.061)) + 1.1 * sin(q.x * 0.37 + 1.2 * sin(q.x * 0.11));
  vec3 coat = mix(${ink('#5d5b59')}, ${ink('#454549')}, smoothstep(870.0, 820.0, q.x)) * warm;
  if (q.y < 480.0) coat = base;
  // the white stripe down the side of the neck
  float left = ${line('q.y', [[300, 838], [350, 842], [395, 850], [425, 836], [440, 832], [500, 834], [540, 828], [560, 826]])};
  float right = ${line('q.y', [[300, 842], [350, 864], [385, 882], [425, 880], [470, 872], [500, 872], [512, 880]])};
  coat = mix(coat, white, EDGE(q.x - left + ragX) * EDGE(right - q.x + 1.5 * ragX) * EDGE(q.y - 300.0) * EDGE(542.0 - q.y));
  // across the cheek, and the chin
  float top = ${line('q.x', [[826, 546], [870, 549], [900, 552], [940, 550], [966, 556], [1000, 558]])}, low = ${line('q.x', [[826, 500], [868, 504], [890, 514], [905, 520], [930, 530], [960, 543], [990, 548]])};
  coat = mix(coat, white, EDGE(q.y - low + 0.8 * ragY) * EDGE(top - q.y) * EDGE(q.x - 826.0 + ragX));
  coat = mix(coat, white, EDGE(${line('q.x', [[890, 491], [930, 502], [970, 518], [1015, 532]])} - q.y + ragY) * EDGE(q.y - ${line('q.x', [[890, 482], [935, 470]])} + 1.6 * ragY) * EDGE(q.x - 890.0 - 0.2 * (q.y - 480.0) + ragX));
  // the red moustache stripe
  vec2 m = q.xy - vec2(947.0, 527.0); m = vec2(m.x + 0.36 * m.y, m.y - 0.36 * m.x) / vec2(47.0, 12.5);
  coat = mix(coat, red, 1.0 - smoothstep(1.0 - soft * 0.05, 1.0 + soft * 0.05, length(m) + 0.05 * ragY));
  // the dark mask, the thin white line over the eye, a creamy tuft at the bill, and the red cap above it all
  float cap = ${line('q.x', [[780, 540], [815, 552], [835, 560], [850, 570], [870, 583], [895, 597], [920, 602], [950, 595], [975, 578], [998, 570]])};
  float mask = EDGE(q.y - top) * EDGE(cap - q.y) * EDGE(q.x - 822.0);
  coat = mix(coat, ${ink('#3c3c40')} * warm, mask);
  float brow = ${line('q.x', [[842, 571], [880, 584], [915, 593.5], [945, 590]])};
  coat = mix(coat, white, mask * (1.0 - smoothstep(5.0 - soft, 5.0 + soft, abs(q.y - brow))) * smoothstep(838.0, 850.0, q.x) * smoothstep(952.0, 938.0, q.x) * clamp(9.0 / px, 0.0, 1.0));
  coat = mix(coat, ${ink('#cfc7a4')}, 0.7 * (1.0 - smoothstep(0.35, 1.0, length((q.xy - vec2(985.0, 562.0 + 0.6 * ragY)) / vec2(17.0, 6.5)))));
  float red0 = EDGE(q.y - cap + 0.6 * ragY) * EDGE(q.x - 770.0);
  float lane = (q.y - 0.28 * (q.x - 860.0)) / 17.0;
  coat = mix(coat, red * (1.0 - 0.16 * smoothstep(920.0, 860.0, q.x) * (0.5 + 0.5 * cos(6.2832 * lane)) * clamp(6.0 / px, 0.0, 1.0)), red0);
  // the bill: horn grey, darker along its ridge and tip, with its closing line and nostril
  float gape = ${line('q.x', [[966, 545], [985, 547], [1060, 548], [1124, 547]])};
  float beak = smoothstep(993.0, 999.0, q.x - 0.2 * (q.y - 548.0)) * step(515.0, q.y);
  coat = mix(coat, mix(${ink('#7d7e80')}, ${ink('#4c4d50')}, max(smoothstep(gape + 10.0, gape + 24.0, q.y), 0.7 * smoothstep(1060.0, 1118.0, q.x))), beak);
  coat = mix(coat, vec3(0.008), 0.75 * smoothstep(970.0, 984.0, q.x) * (1.0 - smoothstep(0.8, 2.4 + px * 0.5, abs(q.y - gape))));
  coat = mix(coat, vec3(0.012), 0.75 * (1.0 - smoothstep(0.6, 1.0, length((q.xy - vec2(1012.0, 558.0)) / vec2(9.0, 2.8)))));
  // the pale yellow eye in a thin dark rim
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)});
  if (q.z > 30.0) {
    float d = length(e);
    coat = mix(coat, vec3(0.010, 0.010, 0.011), 1.0 - smoothstep(14.4, 16.2, d));
    coat = mix(coat, ${ink('#d9c876')} * (1.0 - 0.35 * smoothstep(2.0, 12.0, e.y)), 1.0 - smoothstep(12.0, 13.4, d));
    coat = mix(coat, vec3(0.006), 1.0 - smoothstep(6.0, 7.4, d));
    coat = mix(coat, vec3(0.85), 1.0 - smoothstep(1.8, 3.4, length(e - vec2(3.4, 4.6))));
  }
  return coat;
}`,
};
