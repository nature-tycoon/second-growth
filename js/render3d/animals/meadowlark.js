// Western meadowlark: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/meadowlark-studio.
import levels from './meadowlark-data.js';

const K = 0.0195, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [861.4, 526.3, 49.0];
export const meadowlark = {
  key: 'meadowlark', levels,
  rig: {
    tilt: 32 * Math.PI / 180, pivot: at(690, 268), hip: at(640, 128), neck: at(790, 418), mouth: [...at(1016, 515), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(686, 13), tip: 0.74, legTuck: 0.38, legLift: 25 * K, wingSpan: 600 * K, flap: 2,
  },
  // The black V, striped head, yellow face, streaked back and flanks, barred wings, the eye and the bill, per pixel.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF;
float larkLine(float x, vec2 a, vec2 b) { return mix(a.y, b.y, clamp((x - a.x) / (b.x - a.x), 0.0, 1.0)); }
// one lane of tapering dashes after another, each at its own place and size
float larkDash(float lane, float along, float wide, float px) {
  float id = floor(lane + 0.5), at = along + id * 0.382 + 0.2 * sin(id * 5.1), odd = fract(sin(floor(at) * 12.99 + id * 78.23) * 437.58), t = fract(at) / (0.70 + 0.18 * odd);
  float body = sqrt(max(0.0, sin(3.14159 * clamp(t, 0.0, 1.0)))) * mix(0.55, 1.0, clamp(t * 1.5, 0.0, 1.0)), half_ = wide * (0.75 + 0.25 * odd) * body;
  return (1.0 - smoothstep(half_ - 0.10, half_ + 0.08 + px * 0.015, abs(lane - id + 0.12 * (odd - 0.5)))) * smoothstep(0.05, 0.35, body);
}
vec3 birdCoat(vec3 base) {
  float fine = abs(birdF.z);
  if (fine > 3.5 && base.b > 0.55) return base * (1.0 - 0.10 * smoothstep(0.45, 1.0, abs(birdF.y))); // the white outer tail feathers stay clean
  if (fine > 1.5) { // soft bars across the flight feathers and tail, dark centres to the coverts
    float cover = step(2.5, fine) * step(fine, 3.5), tail = step(3.5, fine);
    float at = birdF.x * mix(7.0, 5.0, tail) + 0.12 * abs(birdF.y), px = max(fwidth(at), 0.001);
    float bar = smoothstep(-0.1, 0.6, sin(at * 6.2832)) * min(1.0, 0.30 / px) * (1.0 - smoothstep(0.80, 0.95, abs(birdF.y)));
    base *= 1.0 - 0.24 * bar * (1.0 - cover);
    float rows = birdF.y * 3.4 + 0.25, row = floor(rows), s = fract(birdF.x * (5.0 + row * 1.5) + row * 0.5) - 0.5;
    float mid = (1.0 - smoothstep(0.10, 0.34, abs(s))) * smoothstep(0.05, 0.35, fract(rows)) * (1.0 - smoothstep(0.55, 0.80, fract(rows)));
    base *= 1.0 - 0.30 * cover * mid * smoothstep(0.02, 0.2, birdF.x) * min(1.0, 0.16 / max(fwidth(rows), 0.001));
  }
  ${feathers('#71634f', '#8d7e66')}
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001);
  // dark streaks along the body: broad and soft on the back, short dashes on the pale flanks, none on the yellow
  float a = (800.0 - q.x) * 0.848 + (430.0 - q.y) * 0.530, d = (q.x - 800.0) * -0.530 + (q.y - 430.0) * 0.848; // tailward and up from the body's axis
  float pale = smoothstep(0.24, 0.40, base.b), gold = smoothstep(0.30, 0.55, (base.r - base.b) / max(base.r, 0.01)) * smoothstep(0.35, 0.6, base.r);
  float body = (1.0 - smoothstep(465.0, 500.0, q.y)) * (1.0 - gold);
  float back = larkDash(q.z / 17.0 + 0.22 * sin(a * 0.035), a / 60.0, 0.36, px) * (1.0 - pale), flank = larkDash(d / 25.0 + 0.10 * sin(a * 0.05), a / 56.0, 0.29, px) * pale * smoothstep(158.0, 185.0, q.y) * smoothstep(34.0, 58.0, q.z);
  base = mix(base, ${ink('#46362a')}, body * clamp(10.0 / px, 0.0, 1.0) * (0.62 * back + 0.85 * flank));
  if (q.y < 285.0 || q.x < 730.0) return base;
  vec3 yellow = ${ink('#edcb22')}, cream = ${ink('#e4d6b6')}, dark = ${ink('#43342a')};
  // the yellow throat and the stripe up toward the cheek, in front of a soft edge
  float edge = q.y < 463.0 ? 849.0 : q.y < 488.0 ? larkLine(q.y, vec2(463.0, 849.0), vec2(488.0, 868.0)) : larkLine(q.y, vec2(488.0, 868.0), vec2(508.0, 902.0));
  edge += 2.5 * sin(q.y * 0.33 + q.x * 0.08);
  float gape = q.x < 930.0 ? larkLine(q.x, vec2(900.0, 505.0), vec2(930.0, 511.5)) : larkLine(q.x, vec2(930.0, 511.5), vec2(966.0, 516.0));
  float beak = max(smoothstep(910.0, 920.0, q.x - 0.5 * clamp(q.y - 512.0, 0.0, 40.0)) * smoothstep(500.0, 506.0, q.y), smoothstep(950.0, 958.0, q.x));
  base = mix(base, yellow, smoothstep(0.0, 9.0, q.x - edge) * smoothstep(436.0, 446.0, q.y) * (1.0 - smoothstep(504.0, 511.0, q.y)) * (1.0 - beak));
  // the black V across the chest, its edge only gently uneven
  float rag = 2.6 * sin(q.z * 0.17 + 1.3) + 1.2 * sin(q.z * 0.39 + 0.6);
  float top = q.z < 20.0 ? larkLine(q.z, vec2(0.0, 390.0), vec2(20.0, 402.0)) : q.z < 48.0 ? larkLine(q.z, vec2(20.0, 402.0), vec2(48.0, 450.0)) : larkLine(q.z, vec2(48.0, 450.0), vec2(76.0, 474.0));
  float low = q.z < 28.0 ? larkLine(q.z, vec2(0.0, 290.0), vec2(28.0, 318.0)) : q.z < 58.0 ? larkLine(q.z, vec2(28.0, 318.0), vec2(58.0, 384.0)) : larkLine(q.z, vec2(58.0, 384.0), vec2(78.0, 448.0));
  float soft = max(3.0, px);
  float vee = smoothstep(-soft, soft, top + rag - q.y) * smoothstep(-soft, soft, q.y - low - rag) * smoothstep(798.0, 812.0, q.x) * (1.0 - smoothstep(76.0, 82.0, q.z));
  base = mix(base, ${ink('#23201f')}, vee);
  if (q.y < 470.0) return base;
  // the striped head: dark crown with a pale middle stripe, pale brow turning yellow before the eye, dark line behind the eye
  float skull = 1.0 - beak;
  float brow = q.x < 786.0 ? larkLine(q.x, vec2(735.0, 500.0), vec2(786.0, 531.0)) : q.x < 836.0 ? larkLine(q.x, vec2(786.0, 531.0), vec2(836.0, 546.0)) : q.x < 866.0 ? larkLine(q.x, vec2(836.0, 546.0), vec2(866.0, 548.0)) : larkLine(q.x, vec2(866.0, 548.0), vec2(920.0, 545.0));
  float wide = 7.0 + 1.5 * sin(q.x * 0.05);
  float crown = smoothstep(-2.0, 3.0, q.y - brow - wide) * smoothstep(722.0, 792.0, q.x) * skull;
  base = mix(base, dark * (1.0 + 0.30 * sin(q.x * 0.16 + 2.0 * sin(q.z * 0.4)) * sin(q.z * 0.62)), crown);
  base = mix(base, cream, 0.92 * crown * (1.0 - smoothstep(larkLine(q.x, vec2(770.0, 10.0), vec2(915.0, 3.5)), larkLine(q.x, vec2(770.0, 13.0), vec2(915.0, 6.5)), q.z)));
  float stripe = (1.0 - smoothstep(wide - 2.0, wide + 1.5 + px * 0.3, abs(q.y - brow))) * smoothstep(744.0, 790.0, q.x) * skull;
  base = mix(base, mix(cream, yellow, smoothstep(858.0, 876.0, q.x)), stripe);
  float line = q.x < 846.0 ? larkLine(q.x, vec2(752.0, 500.0), vec2(846.0, 525.0)) : 525.0;
  float eyeline = (1.0 - smoothstep(4.0, 7.5, abs(q.y - line) - 3.0 * smoothstep(840.0, 780.0, q.x))) * smoothstep(748.0, 800.0, q.x) * (1.0 - smoothstep(846.0, 856.0, q.x));
  base = mix(base, dark, 0.92 * eyeline * smoothstep(24.0, 32.0, q.z));
  // a softly mottled grey cheek
  float cheek = 1.0 - smoothstep(0.55, 1.0, length((q.xy - vec2(836.0, 498.0)) / vec2(48.0, 22.0)));
  base = mix(base, cream, cheek * (0.12 + 0.10 * sin(q.x * 0.22 + q.y * 0.14 + 1.6 * sin(q.y * 0.18))) * (1.0 - eyeline));
  // the bill's closing line and nostril
  base = mix(base, vec3(0.030, 0.030, 0.036), 0.75 * smoothstep(912.0, 922.0, q.x) * (1.0 - smoothstep(0.7, 2.1 + px * 0.5, abs(q.y - gape))));
  base = mix(base, vec3(0.016, 0.015, 0.017), 0.8 * (1.0 - smoothstep(1.4, 3.0, length((q.xy - vec2(938.0, 528.0)) * vec2(0.45, 1.0)))));
  // the dark brown eye in a thin pale rim
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)});
  if (q.z > 28.0) {
    float r = length(e);
    base = mix(base, ${ink('#c9bfae')}, 0.75 * smoothstep(14.5, 16.0, r) * (1.0 - smoothstep(16.8, 20.0, r)) * smoothstep(5.0, -4.0, e.y));
    float ball = 1.0 - smoothstep(13.0, 14.5, r);
    base = mix(base, vec3(0.012, 0.009, 0.007), 1.0 - smoothstep(14.2, 16.0, r));
    base = mix(base, vec3(0.062, 0.028, 0.013), ball * smoothstep(7.4, 9.4, r) * (1.0 - 0.6 * smoothstep(2.0, 11.0, e.y)) * (1.0 - smoothstep(11.0, 13.2, r)));
    base = mix(base, vec3(0.85), 1.0 - smoothstep(2.1, 3.9, length(e - vec2(4.0, 5.4))));
  }
  return base;
}`,
};
