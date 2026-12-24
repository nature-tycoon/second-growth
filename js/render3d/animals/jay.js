// Steller's jay: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/jay-studio.
import levels from './jay-data.js';

const K = 0.0235, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [914.8, 502.1, 60.0];
export const jay = {
  key: 'jay', levels,
  rig: {
    tilt: 28 * Math.PI / 180, pivot: at(690, 268), hip: at(690, 140), neck: at(828, 402), mouth: [...at(1050, 473), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(741, 13), tip: 0.74, legTuck: 0.38, legLift: 58 * K, wingSpan: 626 * K, flap: 2, thighUp: 48 * K,
    crest: { root: at(886, 524), from: 512 * K, to: 600 * K, back: 0.64 },
  },
  // Black bars on the blue wings and tail, the blue forehead streaks, the crest's feathers, the eye and the bill, per pixel.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF;
float jayLine(float x, vec2 a, vec2 b) { return mix(a.y, b.y, clamp((x - a.x) / (b.x - a.x), 0.0, 1.0)); }
vec3 jayWing(vec3 base) {
  ${feathers('#41567a', '#435874')}
  return base;
}
// thin soft-edged black bars, one every whole number of 'at'; they melt into an even shade once too fine to draw
float jayBar(float at, float wide) {
  float px = max(fwidth(at), 0.001), d = abs(fract(at) - 0.5);
  return mix(1.0 - smoothstep(wide * 0.5, wide * 1.5, d), wide * 2.0, smoothstep(0.25, 0.55, px));
}
vec3 birdCoat(vec3 base) {
  float fine = abs(birdF.z);
  if (fine > 1.5) {
    float blue = smoothstep(0.02, 0.08, base.b - base.r), v = birdF.y, u = birdF.x, bar = 0.0;
    bool under = birdF.z < 0.0 && birdF.w > 0.5;
    if (fine < 2.5) bar = jayBar(u * 8.0 + 0.16 * abs(v), 0.10) * smoothstep(0.25, 0.45, u) * (1.0 - 0.5 * smoothstep(0.7, 1.0, abs(v)));
    else if (fine < 3.5) bar = 0.6 * jayBar(v * 11.0 + 0.04 * sin(u * 34.0), 0.09) * smoothstep(0.62, 0.74, v) * smoothstep(0.10, 0.30, u);
    else bar = jayBar(u * 13.0 + 0.14 * abs(v), 0.09) * smoothstep(0.30, 0.75, u);
    base = mix(jayWing(base), base, 0.35);
    return mix(base, ${ink('#10131c')}, (under ? 0.25 : 0.62) * bar * blue);
  }
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001);
  // soft broad plumage tone, so neither the dark hood nor the blue belly is one flat patch
  base *= 1.0 + 0.06 * sin(q.x * 0.071 + 1.9 * sin(q.y * 0.043)) * sin(q.y * 0.087 + 1.3 * sin(q.z * 0.05 + q.x * 0.021)) * smoothstep(170.0, 210.0, q.y);
  if (q.y < 430.0 || q.x < 780.0) return base;
  // the crest's long feathers: paler edges running up and back
  float along = q.x + 0.62 * (q.y - 560.0), lane = along / 19.0 + 0.25 * sin(q.z * 0.12);
  float crest = smoothstep(520.0, 575.0, q.y) * clamp(6.0 / px, 0.0, 1.0);
  base = mix(base, base * 1.55, 0.6 * crest * smoothstep(0.30, 0.48, abs(fract(lane) - 0.5)));
  // a cheek a shade paler, darker lores
  float cheek = 1.0 - smoothstep(0.35, 1.0, length((q.xy - vec2(880.0, 466.0)) / vec2(48.0, 32.0)));
  base *= 1.0 + 0.28 * cheek;
  base *= 1.0 - 0.30 * (1.0 - smoothstep(0.3, 1.0, length((q.xy - vec2(950.0, 497.0)) / vec2(22.0, 13.0))));
  // pale blue streaks up the forehead: two thin tapering strokes on each side, each broken once, unevenly
  if (q.x > 910.0 && q.y > 505.0) {
    float up = (q.y - 510.0) / 56.0;
    vec2 off = vec2(q.z - mix(7.5, 13.0, up) - 0.8 * sin(q.y * 0.21), q.z - mix(14.0, 22.0, up) - 0.8 * sin(q.y * 0.17 + 2.0));
    vec2 run = vec2(up, up * 1.12 - 0.02), wide = vec2(2.3, 1.9) * sqrt(max(vec2(0.0), sin(3.1416 * clamp(run, 0.0, 1.0)))) * (1.0 - 0.9 * smoothstep(0.10, 0.03, min(abs(run - vec2(0.36, 0.50)), abs(run - vec2(0.72, 0.84)))));
    vec2 mark = 1.0 - smoothstep(wide - 0.5, wide + 0.7 + px * 0.4, abs(off));
    base = mix(base, ${ink('#7d9fca')}, 0.72 * max(mark.x, mark.y) * step(0.0, up) * step(up, 1.0) * clamp(5.0 / px, 0.35, 1.0));
  }
  // the bill: its closing line and a dull shine along the ridge
  float gape = q.x < 993.0 ? jayLine(q.x, vec2(936.0, 477.0), vec2(993.0, 481.0)) : q.x < 1030.0 ? jayLine(q.x, vec2(993.0, 481.0), vec2(1030.0, 476.5)) : jayLine(q.x, vec2(1030.0, 476.5), vec2(1066.0, 470.0));
  float beak = smoothstep(958.0, 970.0, q.x);
  base = mix(base, vec3(0.006, 0.006, 0.007), 0.75 * smoothstep(944.0, 958.0, q.x) * (1.0 - smoothstep(0.8, 2.2 + px * 0.5, abs(q.y - gape))));
  base *= 1.0 + 0.5 * beak * smoothstep(gape + 3.0, gape + 14.0, q.y);
  // the dark brown eye in a thin worn grey rim
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)});
  if (q.z > 34.0) {
    float d = length(e);
    base = mix(base, ${ink('#6d6660')}, 0.4 * smoothstep(14.6, 16.2, d) * (1.0 - smoothstep(17.2, 20.5, d)));
    float ball = 1.0 - smoothstep(13.4, 15.0, d);
    base = mix(base, vec3(0.010, 0.008, 0.007), 1.0 - smoothstep(14.2, 15.8, d));
    base = mix(base, vec3(0.042, 0.021, 0.012), ball * smoothstep(7.6, 9.6, d) * (1.0 - 0.6 * smoothstep(2.0, 11.0, e.y)) * (1.0 - smoothstep(11.2, 13.6, d)));
    base = mix(base, vec3(0.85), 1.0 - smoothstep(2.2, 4.0, length(e - vec2(4.2, 5.6))));
  }
  return base;
}`,
};
