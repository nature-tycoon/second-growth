// American crow: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/crow-studio.
import levels from './crow-data.js';

const K = 0.030, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [919.0, 569.4, 56.4];
export const crow = {
  key: 'crow', levels,
  rig: {
    tilt: 32 * Math.PI / 180, pivot: at(665, 300), hip: at(665, 165), neck: at(828, 455), mouth: [...at(1073, 536), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(719, 14), tip: 0.74, legTuck: 0.38, legLift: 62 * K, wingSpan: 836 * K, flap: 2, step: { lift: 34 * K, leg: 176 * K, swing: 0.62 },
    thighFlat: { from: at(585, 0)[0], to: at(765, 0)[0], x: at(615, 0)[0], y: 165 * K, along: 0.0028 / K, across: 0.0066 / K },
  },
  // An all-black bird: quiet feather edges, a shade of form in the plumage, bristles over the bill, the dark brown eye, per pixel.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF;
float crowLine(float x, vec2 a, vec2 b) { return mix(a.y, b.y, clamp((x - a.x) / (b.x - a.x), 0.0, 1.0)); }
vec3 crowWing(vec3 base) {
  ${feathers('#40414a', '#484954')}
  return base;
}
vec3 birdCoat(vec3 base) {
  if (birdF.z < -3.5) return base * 0.55; // (the tail's underside, turned to the ground, or it shines pale from below)
  if (abs(birdF.z) > 1.5) return mix(crowWing(base), base, 0.5 * step(0.0, birdF.z));
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001);
  // faint broad mottling, so the black breast and flank do not read as one flat patch
  base *= 1.0 + 0.07 * sin(q.x * 0.062 + 1.9 * sin(q.y * 0.038)) * sin(q.y * 0.077 + 1.3 * sin(q.z * 0.05 + q.x * 0.021)) * smoothstep(180.0, 220.0, q.y);
  if (q.y < 480.0 || q.x < 800.0) return base;
  // a cheek a shade paler, darker lores between the eye and the bill
  float cheek = 1.0 - smoothstep(0.35, 1.0, length((q.xy - vec2(872.0, 536.0)) / vec2(52.0, 34.0)));
  base *= 1.0 + 0.16 * cheek;
  base *= 1.0 - 0.28 * (1.0 - smoothstep(0.3, 1.0, length((q.xy - vec2(948.0, 562.0)) / vec2(20.0, 13.0))));
  // the bill: smooth and a little paler along its ridge, with a thin dark closing line
  float gape = q.x < 993.0 ? crowLine(q.x, vec2(930.0, 543.0), vec2(993.0, 549.0)) : q.x < 1040.0 ? crowLine(q.x, vec2(993.0, 549.0), vec2(1040.0, 545.0)) : crowLine(q.x, vec2(1040.0, 545.0), vec2(1073.0, 531.0));
  float beak = smoothstep(955.0, 968.0, q.x - 0.45 * max(0.0, q.y - 556.0));
  base *= 1.0 + 0.55 * beak * smoothstep(gape + 3.0, gape + 22.0, q.y);
  base = mix(base, vec3(0.006, 0.006, 0.007), 0.75 * smoothstep(936.0, 952.0, q.x) * (1.0 - smoothstep(0.8, 2.4 + px * 0.5, abs(q.y - gape))));
  // bristles lying forward over the nostrils, ending raggedly on the upper bill
  float lane = (q.y - 553.0 + 0.10 * (q.x - 950.0)) / 4.6, tip = 1001.0 - 0.9 * abs(q.y - 572.0) + 5.0 * sin(floor(lane) * 2.4);
  float tuft = smoothstep(948.0, 962.0, q.x) * (1.0 - smoothstep(tip - 5.0, tip + 2.0 + px, q.x)) * smoothstep(553.0, 559.0, q.y);
  base = mix(base, ${ink('#26272a')} * (1.0 + 0.7 * smoothstep(0.22, 0.45, abs(fract(lane) - 0.5)) * clamp(2.0 / px, 0.0, 1.0)), 0.8 * tuft);
  // the dark brown eye in a thin worn grey rim
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)});
  if (q.z > 34.0) {
    float d = length(e);
    base = mix(base, ${ink('#5e5c5e')}, 0.45 * smoothstep(13.2, 14.6, d) * (1.0 - smoothstep(15.6, 18.6, d)));
    float ball = 1.0 - smoothstep(12.2, 13.6, d);
    base = mix(base, vec3(0.010, 0.008, 0.007), 1.0 - smoothstep(12.8, 14.4, d));
    base = mix(base, vec3(0.060, 0.028, 0.015), ball * smoothstep(6.6, 8.4, d) * (1.0 - 0.6 * smoothstep(2.0, 10.0, e.y)) * (1.0 - smoothstep(10.4, 12.6, d)));
    base = mix(base, vec3(0.85), 1.0 - smoothstep(2.1, 3.8, length(e - vec2(3.9, 5.0))));
  }
  return base;
}`,
};
