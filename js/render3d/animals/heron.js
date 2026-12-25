// Great blue heron: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/heron-studio.
import levels from './heron-data.js';

const K = 0.052, U = 1.6, at = (x, h) => [(x - 690) * U * K, h * U * K]; // game units from reference pixels (form.py draws them U times larger)
const EYE = [835.6, 602.7, 17.3], D = Math.PI / 180, deg = a => a.map(v => v * D);
export const heron = {
  key: 'heron', levels,
  rig: {
    tilt: 32 * D, pivot: at(690, 300), hip: at(665, 235), neck: at(785, 398), mouth: [...at(966, 576), 0], gullet: [...at(864, 589), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * U * K], ankle: at(668, 8), tip: 0.5, legTuck: 0.16, legLift: 0, wingSpan: 762 * K, flap: 0.9, tail: 0.04, skyward: true,
    footBack: 1.5, toesOut: 0.12, step: { lift: 0, leg: 236 * U * K, swing: 0.42, hock: at(650, 137), fold: 0.62 },
    // The neck: its middle line at rest (NECK_LINE in form.py, the same points), and which way each length of it points, in degrees up
    // from ahead as the world sees them, folded back in flight, struck down to its feet, and stretched up on the alert; skull: how far the head itself turns.
    sneck: { line: [[785, 398], [803, 422], [815, 446], [819, 472], [811, 500], [796, 524], [782, 545], [778, 566], [790, 592]].map(p => at(...p)),
      fold: deg([8, -14, -16, 22, 88, 140, 150, 105]), foldSkull: 0, strike: deg([-22, -38, -52, -60, -64, -62, -58, -56]), strikeSkull: -54 * D,
      alert: deg([62, 72, 82, 92, 98, 97, 92, 78]), alertSkull: 4 * D, toss: 0.85 },
  },
  // Adult: white face, a wide black stripe over the eye running into the plumes, white crown between; grey-lilac neck with a streaked line
  // down its front; blue-grey above, plain (Cole's choice for wing tops); dark flanks, streaked belly, chestnut thighs and wrists.
  // q is in side.png pixels, h above the soles. Fine marks fade to their mean as a pixel grows past them.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF; varying float birdUp;
float heronHash(vec2 n) { return fract(sin(dot(n, vec2(127.1, 311.7))) * 43758.5453); }
float heronLine(float x, float a, float b, float c, float d) { return mix(b, d, clamp((x - a) / (c - a), 0.0, 1.0)); }
// short tapering strokes laid in staggered rows: across, along in strokes; 1 on a stroke
float heronStroke(vec2 c, float px) {
  c.x += 0.16 * sin(c.y * 2.3); float col = floor(c.x), k = 0.5 * col + 0.3 * heronHash(vec2(col, 3.0)); vec2 cell = vec2(fract(c.x) - 0.5, fract(c.y + k));
  float who = heronHash(vec2(col, floor(c.y + k) + 9.0)), wide = (0.10 + 0.40 * who) * smoothstep(0.0, 0.25, cell.y) * smoothstep(1.0, 0.45, cell.y);
  return mix(smoothstep(wide + px, wide - px, abs(cell.x + 0.12 * (who - 0.5))), 0.32, smoothstep(0.3, 0.9, px));
}
vec3 heronWing(vec3 base) {
  float along = birdF.x, wide = birdF.y, sheet = abs(birdF.z), open = birdF.w, folded = 1.0 - open;
  if (birdF.z < 0.0 && open > 0.02 && sheet < 3.5) { // from below: slate, the flight feathers darker than the lining
    if (sheet < 2.5) {
      float w = max(fwidth(wide), 0.001);
      base *= 1.0 - 0.25 * (1.0 - smoothstep(0.05, 0.05 + max(0.09, w * 1.5), abs(wide))) * min(1.0, 0.25 / w);
    }
    base = mix(base * mix(vec3(4.0, 3.0, 3.7), vec3(2.8, 2.4, 2.4), smoothstep(-1.0, -0.5, birdUp)), base * 1.2, smoothstep(-0.55, 0.0, birdUp)); // (as the eagle's: the underwing hangs in its own shade over green ground)
    return mix(${ink('#46505c')}, base, smoothstep(0.35, 0.95, open));
  }
  if (sheet > 3.5) { base *= 1.0 - 0.22 * smoothstep(0.5, 1.0, abs(wide)); return birdF.z < 0.0 ? base * mix(vec3(2.6, 2.0, 2.4), vec3(1.0), smoothstep(-0.9, 0.0, birdUp)) : base; }
  if (sheet < 2.5 && birdF.z > 0.0) { // flight feathers from above: folded, the inner ones cover the rest and are as grey as the back
    float w = max(fwidth(wide), 0.001), inner = 1.0 - smoothstep(0.30, 0.62, (sheet - 2.0) / 0.4);
    base = mix(base, mix(base, ${ink('#717c88')}, 0.85 * inner), folded);
    base *= 1.0 - 0.24 * (1.0 - smoothstep(0.05, 0.05 + max(0.09, w * 1.5), abs(wide))) * min(1.0, 0.25 / w);
    return mix(base, base * 1.35, 0.5 * smoothstep(0.55, 0.92, wide));
  }
  if (birdF.z < 0.0) return base * mix(vec3(0.35), vec3(1.0), smoothstep(0.35, 0.9, open));
  if (sheet > 2.5) { // the coverts: rows of long round-tipped feathers, barely parted; chestnut at the wrist
    float rows = wide * 4.2 + 0.3, row = floor(rows), many = 13.0 + row * 2.0, s = fract(along * many + row * 0.5) - 0.5, r = fract(rows) - 0.80 + s * s * 0.75, w = max(fwidth(rows), 0.001), v = max(fwidth(along * many), 0.001);
    float on = smoothstep(0.10, 0.36, wide) * smoothstep(0.02, 0.12, along) * min(1.0, 0.14 / w) * min(1.0, 0.35 / v);
    base *= 1.0 - 0.13 * on * smoothstep(-0.04, 0.05 + w, r) * (1.0 - smoothstep(0.05 + w, 0.34, r));
    base = mix(base, base * 1.25, 0.35 * on * smoothstep(-0.30, -0.03, r) * (1.0 - smoothstep(-0.03, 0.04, r)));
float soft = 0.03 * sin(along * 60.0) + 0.02 * sin(along * 37.0), wrist = smoothstep(0.52, 0.66, along) * smoothstep(1.0, 0.86, along) * smoothstep(0.17, 0.05, wide + soft);
    base = mix(base, ${ink('#7f4c3a')}, wrist * mix(0.35, 0.9, folded));
    base = mix(base, ${ink('#2b333e')}, 0.9 * folded * smoothstep(0.10, 0.22, along) * smoothstep(0.60, 0.48, along) * smoothstep(0.11, 0.04, wide + 0.4 * soft)); // (the dark shoulder ahead of it)
  }
  return base;
}
vec3 birdCoat(vec3 base) {
  if (abs(birdF.z) > 6.5) return base;
  if (abs(birdF.z) > 1.5) return heronWing(base);
  vec3 q = vec3(birdP.x / ${(K * U).toFixed(5)} + 690.0, birdP.y / ${(K * U).toFixed(5)}, abs(birdP.z) / ${(K * U).toFixed(5)});
  float side = birdP.z < 0.0 ? -1.0 : 1.0, px = max(length(fwidth(q)), 0.001);
  if (q.y < 236.0) return base;
  float a = -((q.x - 760.0) * 0.848 + (q.y - 350.0) * 0.530), d = -(q.x - 760.0) * 0.530 + (q.y - 350.0) * 0.848; // tailward, and toward the back
  if (q.y < 556.0 && !(q.x > 822.0 && q.y > 540.0)) {
    // the neck's own middle, to know its front from its back
    float mid = q.y < 422.0 ? heronLine(q.y, 398.0, 785.0, 422.0, 803.0) : q.y < 472.0 ? heronLine(q.y, 422.0, 803.0, 472.0, 819.0) : q.y < 500.0 ? heronLine(q.y, 472.0, 819.0, 500.0, 811.0) : heronLine(q.y, 500.0, 811.0, 545.0, 782.0);
    float low = smoothstep(400.0, 350.0, q.y), front = mix(smoothstep(2.0, 7.0, q.x - mid), smoothstep(6.0, -14.0, d), low), half_ = mix(6.5, 11.0, smoothstep(520.0, 400.0, q.y)) + 17.0 * low;
    // back: long fine grey plumes, a little paler than what they lie on
    float back = smoothstep(14.0, 30.0, d) * smoothstep(-12.0, 20.0, a) * smoothstep(235.0, 170.0, a);
    base = mix(base, base * 1.55, 0.30 * back * heronStroke(vec2(q.z * 0.42 + a * 0.02, a * 0.022), px * 0.42));
    // the breast's long pale plumes over grey-lilac
    float plume = low * smoothstep(105.0, 15.0, a + 0.6 * d) * smoothstep(24.0, 0.0, d) * smoothstep(262.0, 300.0, q.y);
    base = mix(base, ${ink('#a39a9b')}, 0.75 * plume);
    base = mix(base, ${ink('#d2ccc6')}, 0.60 * plume * heronStroke(vec2(q.z * 0.34 - q.y * 0.03, q.y * 0.026), px * 0.34));
    // white down the front of the neck and belly, broken by black strokes
    float line = front * smoothstep(half_ + 3.0, half_ - 3.0, q.z) * smoothstep(548.0, 530.0, q.y);
    float z = birdP.z / ${(K * U).toFixed(5)};
    float dark = mix(heronStroke(vec2(z * 0.30 + 0.5, q.y * 0.052), px * 0.30), 0.85 * heronStroke(vec2(z * 0.17 + 0.5, q.y * 0.030), px * 0.17), low);
    vec3 streak = mix(${ink('#d8d4cd')}, ${ink('#2c323b')}, dark * 0.95);
    base = mix(base, streak, line);
    return base;
  }
  // --- the head. The black stripe, from over the eye back into the plumes
  float brow = q.x < 806.0 ? heronLine(q.x, 782.0, 604.0, 806.0, 607.4) : q.x < 834.0 ? heronLine(q.x, 806.0, 607.4, 834.0, 611.4) : heronLine(q.x, 834.0, 611.4, 853.0, 609.2);
  float crown = q.x < 806.0 ? heronLine(q.x, 780.0, 616.0, 806.0, 625.0) : q.x < 832.0 ? heronLine(q.x, 806.0, 625.0, 832.0, 621.6) : heronLine(q.x, 832.0, 621.6, 853.0, 611.0);
  float e = 0.7 + px * 0.7, black = smoothstep(-e, e, q.y - brow) * max(smoothstep(e, -e, q.y - crown), smoothstep(4.0, 6.5, q.z) * smoothstep(836.0, 822.0, q.x)) * smoothstep(-e, e, 853.0 - q.x) * smoothstep(-e, e, q.x - 772.0);
  float cheek = smoothstep(-9.0, 9.0, q.y - 574.0 - 0.75 * (806.0 - q.x));
  vec3 white = ${ink('#dedbd4')};
  base = mix(${ink('#a3969a')}, white, max(cheek, smoothstep(796.0, 808.0, q.x)));
  base = mix(base, ${ink('#1d232d')}, black);
  // --- the bill: dusky along the ridge, orange-yellow below and at the tip; white feathers run out under it
  float gape = q.x < 880.0 ? heronLine(q.x, 838.0, 590.0, 880.0, 586.0) : heronLine(q.x, 880.0, 586.0, 968.0, 575.3);
  float edge = q.y > 591.0 ? heronLine(q.y, 591.0, 857.0, 607.0, 868.5) : q.y > 579.0 ? heronLine(q.y, 579.0, 864.0, 591.0, 857.0) : heronLine(q.y, 574.0, 900.0, 579.0, 864.0);
  float horn = smoothstep(-e, e, q.x - edge), up = q.y - gape, high = up / max(1.5, mix(17.0, 1.5, clamp((q.x - 868.0) / 98.0, 0.0, 1.0)));
  vec3 bill = mix(${ink('#cf8f2c')}, ${ink('#c79a55')}, smoothstep(915.0, 868.0, q.x));
  vec3 ridge = mix(${ink('#6d6673')}, ${ink('#a5825f')}, smoothstep(0.75, 0.25, high));
  bill = mix(bill, ridge, smoothstep(0.02, 0.35, high) * smoothstep(958.0, 925.0, q.x));
  bill = mix(bill, ${ink('#3a2508')}, 0.65 * smoothstep(964.0, 950.0, q.x) * (1.0 - smoothstep(0.35, 1.0 + px * 0.6, abs(up))));
  bill = mix(bill, vec3(0.012, 0.010, 0.012), 0.9 * step(1.0, q.z) * (1.0 - smoothstep(0.7, 1.15, length((mat2(0.978, 0.208, -0.208, 0.978) * (q.xy - vec2(882.0, 597.0))) / vec2(8.0, 1.2)))));
  // the bare skin from the eye to the bill, blue-grey with a yellow patch
  float lore = smoothstep(-e, e, q.x - 830.0 - 0.6 * max(0.0, 597.0 - q.y)) * (1.0 - horn) * smoothstep(-e, e, q.y - 591.4) * smoothstep(-e, e, heronLine(q.x, 836.0, 603.5, 868.0, 606.5) - q.y);
  base = mix(base, ${ink('#76808c')}, lore);
  base = mix(base, ${ink('#c3bb5e')}, max(lore, horn * 0.6) * (1.0 - smoothstep(0.6, 1.2, length((q.xy - vec2(860.0, 598.8)) / vec2(8.0, 3.2)))));
  base = mix(base, bill, horn);
  vec2 o = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)}); float r = length(o);
  if (q.z > 8.0 && r < 9.0) {
    vec3 eye = mix(${ink('#1a1a1c')}, ${ink('#d8bd3a')}, smoothstep(6.0, 5.4, r));
    eye = mix(eye, vec3(0.010, 0.009, 0.008), smoothstep(3.3, 2.8, r));
    eye *= 1.0 - 0.35 * smoothstep(1.5, 5.5, o.y);
    eye = mix(eye, vec3(0.80), 1.0 - smoothstep(0.35, 0.9, length(o - vec2(1.2, 1.3))));
    base = mix(base, eye, smoothstep(7.2, 6.6, r));
  }
  return base;
}`,
};
