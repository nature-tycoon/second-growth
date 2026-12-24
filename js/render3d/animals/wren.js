// Pacific wren: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/wren-studio.
import levels from './wren-data.js';

const K = 0.0115, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [868.0, 513.5, 85.0];
export const wren = {
  key: 'wren', levels,
  rig: {
    tilt: 15 * Math.PI / 180, pivot: at(690, 268), hip: at(640, 150), neck: at(770, 425), mouth: [...at(1000, 515), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(680, 13), tip: 0.76, legTuck: 0.38, legLift: 60 * K, wingSpan: 505 * K, flap: 3, tail: 0.13, cocked: true,
  },
  // Fine dark bars on wings, tail, flanks and belly, a faint pale eyebrow, the eye and the bill, per pixel.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF;
vec3 birdCoat(vec3 base) {
  if (abs(birdF.z) > 1.5) { // bars across the flight feathers and tail, broken rows on the coverts
    float cover = step(2.5, abs(birdF.z)) * step(abs(birdF.z), 3.5), tail = step(3.5, abs(birdF.z));
    float at = mix(birdF.x * mix(6.5, 5.0, tail) + 0.10 * birdF.y, birdF.y * 5.0 + 0.9 * birdF.x, cover), px = max(fwidth(at), 0.001);
    float bar = smoothstep(-0.25, 0.45, sin(at * 6.2832)) * min(1.0, 0.30 / px);
    base *= 1.0 - mix(0.28, 0.11, cover) * bar * mix(1.0, smoothstep(0.30, 0.55, birdF.y), cover);
  }
  ${feathers('#5f4735', '#70563f')}
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001);
  // soft wavy bars round the flanks and belly, gone by the breast
  float side = smoothstep(20.0, 95.0, q.z + 0.35 * max(0.0, 720.0 - q.x)), where = side * (1.0 - smoothstep(265.0, 345.0, q.y - 0.10 * (700.0 - q.x))) * (1.0 - smoothstep(760.0, 860.0, q.x)) * smoothstep(158.0, 185.0, q.y);
  float wave = q.x - 0.38 * q.y + 6.0 * sin(q.y * 0.05 + q.x * 0.011);
  base *= 1.0 - 0.30 * where * smoothstep(-0.2, 0.6, sin(wave * 0.165)) * clamp(9.0 / px, 0.0, 1.0);
  if (q.y < 420.0 || q.x < 700.0) return base;
  // the faint eyebrow, from the lores back over the ear
  float brow = q.x < 868.0 ? mix(546.0, 536.0, clamp((868.0 - q.x) / 110.0, 0.0, 1.0)) : 546.0 + 2.0 * clamp((q.x - 868.0) / 40.0, 0.0, 1.0);
  float line = (1.0 - smoothstep(1.5, 9.0, abs(q.y - brow))) * smoothstep(752.0, 830.0, q.x) * (1.0 - smoothstep(868.0, 900.0, q.x)) * smoothstep(24.0, 40.0, q.z);
  base = mix(base, ${ink('#a98c69')}, 0.38 * line);
  // a mottled cheek, a shade paler than the crown
  float cheek = 1.0 - smoothstep(0.5, 1.0, length((q.xy - vec2(838.0, 480.0)) / vec2(56.0, 34.0)));
  base = mix(base, ${ink('#87694f')}, cheek * (0.22 + 0.05 * sin(q.x * 0.19 + q.y * 0.12 + 1.6 * sin(q.y * 0.15))));
  // the thin dark bill, paler at the base below, with its closing line and a small nostril
  float gape = q.x < 935.0 ? mix(505.0, 511.0, clamp((q.x - 905.0) / 30.0, 0.0, 1.0)) : q.x < 965.0 ? mix(511.0, 515.0, (q.x - 935.0) / 30.0) : mix(515.0, 517.0, clamp((q.x - 965.0) / 51.0, 0.0, 1.0));
  base = mix(base, vec3(0.022, 0.014, 0.011), 0.75 * smoothstep(912.0, 922.0, q.x) * (1.0 - smoothstep(0.7, 2.0 + px * 0.5, abs(q.y - gape))));
  base = mix(base, vec3(0.012, 0.008, 0.007), 0.7 * (1.0 - smoothstep(1.2, 2.8, length((q.xy - vec2(947.0, 521.5)) * vec2(0.5, 1.0)))));
  // the dark eye in a thin, soft pale rim
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)});
  if (q.z > 30.0) {
    float d = length(e);
    base = mix(base, ${ink('#927656')}, 0.7 * smoothstep(15.5, 17.0, d) * (1.0 - smoothstep(18.0, 23.0, d)));
    float ball = 1.0 - smoothstep(14.0, 15.5, d);
    base = mix(base, vec3(0.012, 0.009, 0.007), 1.0 - smoothstep(15.0, 16.8, d));
    base = mix(base, vec3(0.050, 0.024, 0.012), ball * smoothstep(8.0, 10.0, d) * (1.0 - 0.6 * smoothstep(2.0, 11.0, e.y)) * (1.0 - smoothstep(11.5, 14.0, d)));
    base = mix(base, vec3(0.85), 1.0 - smoothstep(2.2, 4.0, length(e - vec2(4.2, 5.6))));
  }
  return base;
}`,
};
