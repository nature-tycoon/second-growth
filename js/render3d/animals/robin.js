// American robin: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/robin-studio.
import levels from './robin-data.js';

const K = 0.0205, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [844, 517.1, 66.1];
export const robin = {
  key: 'robin', levels,
  rig: {
    tilt: 29 * Math.PI / 180, pivot: at(690, 268), hip: at(650, 130), neck: at(782, 372), mouth: [...at(972, 514), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(688, 14), tip: 0.74, legTuck: 0.38, legLift: 25 * K, wingSpan: 583 * K, flap: 2,
  },
  // Eye and its broken white ring, the streaked throat, the bill's closing line, and feather edges, per pixel.
  coat: ink => `
varying vec3 birdP; varying vec4 birdF;
vec3 birdCoat(vec3 base) {
  float kind = abs(birdF.z), folded = 1.0 - birdF.w;
  if (kind > 1.5) {
    float u = birdF.x, v = birdF.y;
    if (kind < 2.5) { // a flight feather: a dark shaft, a pale outer edge
      if (birdF.z < 0.0) base = mix(base, ${ink('#544c45')}, folded);
      if (birdF.z > 0.0) {
        float w = max(fwidth(v), 0.001);
        base *= 1.0 - 0.28 * (1.0 - smoothstep(0.05, 0.05 + max(0.09, w * 1.5), abs(v))) * min(1.0, 0.25 / w);
        base = mix(base, base * 1.55, 0.55 * smoothstep(0.60, 0.92, v));
      }
      return base;
    }
    if (kind < 3.5) { // the coverts: three soft rows of round-tipped feathers
      if (birdF.z < 0.0) return mix(base, ${ink('#6a635b')}, folded);
      float rows = v * 3.4 + 0.25, row = floor(rows), wide = 5.0 + row * 1.5;
      float s = fract(u * wide + row * 0.5) - 0.5, r = fract(rows) - 0.72 + s * s * 1.2;
      float px = max(fwidth(rows), 0.001), on = smoothstep(0.16, 0.42, v) * smoothstep(0.02, 0.10, u) * min(1.0, 0.16 / px);
      base *= 1.0 - 0.20 * on * smoothstep(-0.04, 0.06 + px, r) * (1.0 - smoothstep(0.06 + px, 0.45, r));
      base = mix(base, base * 1.35, 0.4 * on * smoothstep(-0.24, -0.02, r) * (1.0 - smoothstep(-0.02, 0.05, r)));
      return base;
    }
    return base * (1.0 - 0.25 * smoothstep(0.45, 1.0, abs(v)));
  }
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001);
  // the black hood's soft edge (the levels carry the colours beneath it: tools/robin-studio/coat.py), then the white throat
  float edge = 404.0 + (q.x < 780.0 ? mix(92.0, 44.0, clamp((q.x - 720.0) / 60.0, 0.0, 1.0)) : q.x < 830.0 ? mix(44.0, 12.0, (q.x - 780.0) / 50.0) : 11.0);
  edge += 2.5 * sin(q.x * 0.21 + q.z * 0.17) + 1.5 * sin(q.z * 0.43 - q.x * 0.11);
  float hood = smoothstep(0.0, 24.0, q.y - edge) * (1.0 - smoothstep(476.0, 482.0, q.y) * smoothstep(860.0, 866.0, q.x));
  base = mix(base, ${ink('#2f2c2b')}, hood);
  if (q.y < 395.0 || q.x < 760.0) return base;
  float wide = q.y < 440.0 ? mix(72.0, 58.0, (q.y - 404.0) / 36.0) : q.y < 470.0 ? mix(58.0, 42.0, (q.y - 440.0) / 30.0) : mix(42.0, 30.0, clamp((q.y - 470.0) / 25.0, 0.0, 1.0));
  float throat = smoothstep(0.0, 9.0, wide - q.z) * smoothstep(830.0, 850.0, q.x) * (1.0 - smoothstep(492.0, 500.0, q.y)) * smoothstep(0.0, 14.0, q.y - 402.0 - 0.10 * q.z);
  base = mix(base, ${ink('#e6e3da')}, throat);
  // dark streaks down the white throat, broken into dashes
  float white = throat * (1.0 - smoothstep(486.0, 496.0, q.y));
  float lane = (q.z + 1.8 * sin(q.y * 0.11 + q.z * 0.2)) / (7.0 + (490.0 - q.y) * 0.05), id = floor(lane + 0.5);
  float line = abs(lane - id), len = fract(q.y * (0.021 + 0.004 * sin(id * 5.1)) + id * 0.381);
  float drop = 0.40 * sin(3.14159 * clamp(len / 0.8, 0.0, 1.0)) * smoothstep(0.0, 0.5, len), centre = smoothstep(0.4, 1.0, lane);
  base = mix(base, vec3(0.028, 0.025, 0.024), 0.9 * white * centre * (1.0 - smoothstep(drop - 0.06, drop + 0.06 + px * 0.05, line + 0.04)) * clamp(9.0 / px, 0.0, 1.0));
  // the bill's closing line and a small nostril
  float beak = smoothstep(872.0, 884.0, q.x);
  float gape = q.x < 900.0 ? mix(498.0, 508.5, clamp((q.x - 868.0) / 32.0, 0.0, 1.0)) : mix(508.5, 513.0, clamp((q.x - 900.0) / 60.0, 0.0, 1.0));
  base = mix(base, vec3(0.62, 0.35, 0.04), 0.75 * smoothstep(876.0, 888.0, q.x) * (1.0 - smoothstep(900.0, 912.0, q.x)) * (1.0 - smoothstep(1.6, 4.0, abs(q.y - gape - 1.0))));
  base = mix(base, vec3(0.10, 0.055, 0.015), 0.8 * beak * (1.0 - smoothstep(0.8, 2.4 + px * 0.5, abs(q.y - gape))));
  base = mix(base, vec3(0.08, 0.05, 0.02), 0.8 * (1.0 - smoothstep(1.6, 3.4, length((q.xy - vec2(906.0, 522.0)) * vec2(0.55, 1.0)))));
  // the eye: dark brown, a black pupil and lid line, white arcs above and below, a small white fleck before it
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)});
  if (q.z > 30.0) {
    float r = length(e), a = atan(e.y, e.x);
    float up = smoothstep(0.75, 1.10, a) * (1.0 - smoothstep(2.35, 2.85, a)), low = smoothstep(-2.55, -2.10, a) * (1.0 - smoothstep(-1.10, -0.65, a));
    float ring = smoothstep(18.0, 19.5, r) * (1.0 - smoothstep(22.5, 25.5, r + 1.5 * (1.0 - smoothstep(-2.0, 6.0, e.y)))) * smoothstep(38.0, 46.0, q.z);
    base = mix(base, vec3(0.80, 0.78, 0.72), ring * max(up, low));
    vec2 k = e - vec2(32.0, 12.0); k = vec2(k.x * 0.94 + k.y * 0.34, k.y * 0.94 - k.x * 0.34);
    base = mix(base, vec3(0.74, 0.72, 0.66), 0.75 * (1.0 - smoothstep(0.5, 1.2, length(k / vec2(9.0, 4.0)))));
    float ball = 1.0 - smoothstep(15.0, 17.0, r);
    base = mix(base, vec3(0.012, 0.010, 0.009), 1.0 - smoothstep(16.5, 18.5, r));
    base = mix(base, vec3(0.060, 0.026, 0.012), ball * smoothstep(8.5, 10.5, r) * (1.0 - 0.6 * smoothstep(2.0, 12.0, e.y)) * (1.0 - smoothstep(12.5, 15.0, r)));
    base = mix(base, vec3(0.85), 1.0 - smoothstep(2.4, 4.4, length(e - vec2(4.5, 6.0))));
  }
  return base;
}`,
};
