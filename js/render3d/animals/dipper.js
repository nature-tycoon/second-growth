// American dipper: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/dipper-studio.
import levels from './dipper-data.js';

const K = 0.0155, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [893.0, 547.0, 62.3];
export const dipper = {
  key: 'dipper', levels,
  rig: {
    tilt: 18 * Math.PI / 180, pivot: at(690, 268), hip: at(625, 150), neck: at(800, 450), mouth: [...at(1020, 535), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(664, 15), tip: 0.76, legTuck: 0.38, legLift: 46 * K, wingSpan: 590 * K, flap: 3, cocked: true, thighUp: 88 * K,
  },
  // A plain grey bird: soft plumage tone, the dark eye with its thin broken white lid edge, and the bill, per pixel.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF;
vec3 dipperWing(vec3 base) {
  ${feathers('#636363', '#787776')}
  return base;
}
vec3 birdCoat(vec3 base) {
  if (abs(birdF.z) > 1.5) return mix(dipperWing(base), base, 0.45 * step(0.0, birdF.z)); // (a plain bird: feather edges kept quiet)
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001);
  // faint broad mottling, so an all-grey breast and flank do not read as one flat patch
  base *= 1.0 + 0.045 * sin(q.x * 0.071 + 1.9 * sin(q.y * 0.043)) * sin(q.y * 0.087 + 1.3 * sin(q.z * 0.05 + q.x * 0.021)) * smoothstep(170.0, 210.0, q.y);
  if (q.y < 440.0 || q.x < 780.0) return base;
  // a cheek a shade paler, and slightly darker lores between the eye and the bill
  float cheek = 1.0 - smoothstep(0.4, 1.0, length((q.xy - vec2(866.0, 508.0)) / vec2(54.0, 32.0)));
  base *= 1.0 + 0.07 * cheek;
  base *= 1.0 - 0.20 * (1.0 - smoothstep(0.3, 1.0, length((q.xy - vec2(925.0, 545.0)) / vec2(22.0, 11.0))));
  // the slim dark bill: its closing line and a small nostril
  float gape = q.x < 950.0 ? mix(526.0, 530.5, clamp((q.x - 925.0) / 25.0, 0.0, 1.0)) : q.x < 985.0 ? mix(530.5, 534.0, (q.x - 950.0) / 35.0) : mix(534.0, 537.5, clamp((q.x - 985.0) / 55.0, 0.0, 1.0));
  base = mix(base, vec3(0.010, 0.009, 0.009), 0.7 * smoothstep(938.0, 948.0, q.x) * (1.0 - smoothstep(0.7, 2.0 + px * 0.5, abs(q.y - gape))));
  base = mix(base, vec3(0.008, 0.007, 0.007), 0.7 * (1.0 - smoothstep(1.2, 2.8, length((q.xy - vec2(970.0, 541.5)) * vec2(0.5, 1.0)))));
  // the dark eye. The white eyelid shows only as a thin edge, broken before and behind the eye
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)});
  if (q.z > 30.0) {
    float d = length(e), broken = smoothstep(0.30, 0.62, abs(e.y) / max(d, 1.0));
    base = mix(base, ${ink('#d8d3ca')}, 0.5 * broken * smoothstep(15.2, 16.6, d) * (1.0 - smoothstep(17.4, 20.0, d)));
    float ball = 1.0 - smoothstep(14.0, 15.5, d);
    base = mix(base, vec3(0.012, 0.009, 0.007), 1.0 - smoothstep(14.6, 16.2, d));
    base = mix(base, vec3(0.050, 0.026, 0.014), ball * smoothstep(8.0, 10.0, d) * (1.0 - 0.6 * smoothstep(2.0, 11.0, e.y)) * (1.0 - smoothstep(11.5, 14.0, d)));
    base = mix(base, vec3(0.85), 1.0 - smoothstep(2.2, 4.0, length(e - vec2(4.2, 5.6))));
  }
  return base;
}`,
};
