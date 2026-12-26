// Barn swallow, a bird that only flies over (data/bird-passage.js): the numbers and coat the shared bird builder needs
// (sculpted-bird.js). Built by tools/barn_swallow-studio.
import levels from './barn_swallow-data.js';

const K = 0.0165, SOLE = 16, at = (x, h) => [(x - 700) * K, (h - SOLE) * K]; // game units per reference pixel; SOLE: the ground's height in the picture
const EYE = [836.3, 297.6, 36.5], TILT = 20 * Math.PI / 180;
// a line through points, as shader code
const line = (x, pts) => pts.slice(1).reduce((s, [b, v], i) => `mix(${s}, ${v.toFixed(1)}, clamp((${x} - ${pts[i][0].toFixed(2)}) / ${(b - pts[i][0]).toFixed(2)}, 0.0, 1.0))`, pts[0][1].toFixed(1));
export const barn_swallow = {
  key: 'barn_swallow', levels,
  rig: {
    tilt: TILT, pivot: at(690, 190), hip: at(690, 62), neck: at(772, 262), mouth: [...at(907, 281), 0], cocked: true,
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(705, 22), tip: 0.5, legTuck: 0.3, legLift: 46 * K, wingSpan: 826 * K, flap: 2, tail: 0.05, toesOut: 0.92, skyward: true,
    thighFlat: { from: at(650, 0)[0], to: at(745, 0)[0], x: at(606, 0)[0], y: at(0, 87)[1], along: 0.0014 / K, across: 0.0062 / K },
  },
  // The North American bird: glossy blue-black above, chestnut forehead and throat, a narrow breast band that thins in the middle,
  // warm buff beneath, white spots across the spread tail. Drawn per pixel, the same edges as tools/barn_swallow-studio/coat.py.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF; varying float birdUp;
vec3 birdCoat(vec3 base) {
  if (abs(birdF.z) > 3.9) { // the tail: a white spot on the inner web of each feather but the middle ones, on both faces
    float place = (abs(birdF.z) - 4.0) / 0.2 - 1.0, from = abs(place), web = birdF.y * (place < 0.0 ? 1.0 : -1.0);
    float along = birdF.x * (208.0 + ${line('from', [[0, 0], [0.25, 8], [0.5, 26], [0.75, 62], [0.88, 96], [1, 236]])});
    float fine = max(fwidth(along), 0.001), wide = max(fwidth(birdF.y), 0.001), reach = 11.0 + 13.0 * from;
    float spot = 1.0 - smoothstep(reach - 2.0 - fine, reach + 2.0 + fine, abs(along - 148.0 - 34.0 * from));
    base = mix(base, ${ink('#e9e4da')}, 0.92 * spot * smoothstep(-0.35 - wide, -0.1 + wide, web) * step(0.12, from));
  }
  if (birdF.z < 0.0) base = mix(base, mix(base * mix(vec3(3.0, 2.4, 2.8), vec3(2.2, 1.9, 1.9), smoothstep(-1.0, -0.5, birdUp)), base * 1.1, smoothstep(-0.55, 0.0, birdUp)), birdF.w); // (the underwing and undertail hang in their own shade over green ground, as the hawk's)
  if (abs(birdF.z) > 2.9 && abs(birdF.z) < 3.5 && birdF.z > 0.0) base = mix(base, base * vec3(1.25, 1.3, 1.34), smoothstep(0.35, 1.0, birdUp)); // (a glossy sheen where the blue looks up at the sky)
  ${feathers('#33353d', '#253145')}
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K} + ${SOLE.toFixed(1)}, abs(birdP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001), fray = 1.4 * sin(q.x * 0.31 + q.z * 0.23) + 0.9 * sin(q.z * 0.55 - q.x * 0.17), soft = 1.2 + px;
  vec2 a = q.xy - vec2(790.0, 215.0);
  float tail = -(a.x * ${Math.cos(TILT).toFixed(4)} + a.y * ${Math.sin(TILT).toFixed(4)}), back = -a.x * ${Math.sin(TILT).toFixed(4)} + a.y * ${Math.cos(TILT).toFixed(4)};
  vec3 blue = ${ink('#27344a')} * mix(vec3(1.0), vec3(1.25, 1.3, 1.34), smoothstep(0.35, 1.0, birdUp)), rust = ${ink('#8c4229')};
  // warm buff below, the blue back's edge along the flank
  vec3 belly = mix(${ink('#d9a878')}, ${ink('#dcb68e')}, smoothstep(250.0, 330.0, tail));
  float side = ${line('tail', [[-60, 30], [-20, 12], [40, 2], [140, -6], [240, -5], [320, -5], [390, -7]])};
  if (q.x < 868.0 && q.y > 62.0) base = mix(belly, blue, smoothstep(-soft - 1.5, soft + 1.5, back - side + 0.3 * fray));
  // the breast band, thinner in the middle, and all the head above it
  float edge = ${line('q.x', [[740, 262], [780, 238], [810, 214], [835, 206], [860, 206]])} + 11.0 * (1.0 - smoothstep(6.0, 26.0, q.z)) * smoothstep(815.0, 835.0, q.x);
  if (q.x > 742.0 && q.x < 880.0) base = mix(base, blue, smoothstep(-soft - 1.0, soft + 1.0, q.y - edge + fray) * smoothstep(742.0, 752.0, q.x));
  float low = ${line('q.x', [[790, 262], [812, 248], [835, 236], [858, 229], [880, 228]])}, up = ${line('q.x', [[790, 266], [806, 274], [828, 275], [850, 277], [872, 284]])};
  float throat = smoothstep(-soft, soft, q.y - low + 0.6 * fray) * smoothstep(-soft, soft, up - q.y) * smoothstep(794.0, 800.0, q.x);
  float brow = smoothstep(-soft, soft, q.x - 850.0 - 0.35 * (q.z - 8.0) + 0.5 * fray) * smoothstep(286.0, 290.0, q.y);
  base = mix(base, rust, max(throat, brow) * (1.0 - smoothstep(884.0, 888.0, q.x)));
  if (q.x < 780.0 || q.y < 240.0) return base;
  // the dark mask between eye and bill, then the small black bill and its closing line
  base = mix(base, vec3(0.020, 0.020, 0.026), 0.75 * (1.0 - smoothstep(4.0, 9.0, abs(q.y - 288.0 - 0.15 * (858.0 - q.x)))) * smoothstep(842.0, 850.0, q.x) * (1.0 - smoothstep(872.0, 878.0, q.x)) * smoothstep(6.0, 12.0, q.z));
  base = mix(base, ${ink('#242324')}, smoothstep(-1.0, 1.0, q.x - 874.0 - 0.25 * abs(q.y - 284.0)) * step(266.0, q.y));
  float gape = ${line('q.x', [[848, 276], [868, 280], [890, 282], [911, 280]])};
  base = mix(base, vec3(0.006), 0.7 * smoothstep(858.0, 864.0, q.x) * (1.0 - smoothstep(0.5, 1.4 + 0.5 * px, abs(q.y - gape))));
  // the eye: dark brown with a black pupil, a soft paler rim and one small light
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)});
  if (q.z > 16.0) {
    float r = length(e);
    base = mix(base, base * 1.55, (1.0 - smoothstep(13.0, 16.0, r)) * smoothstep(11.0, 12.5, r));
    base = mix(base, vec3(0.012, 0.010, 0.010), 1.0 - smoothstep(10.2, 11.6, r));
    base = mix(base, vec3(0.055, 0.028, 0.016), smoothstep(5.4, 6.6, r) * (1.0 - smoothstep(8.2, 9.8, r)) * (1.0 - 0.6 * smoothstep(1.0, 8.0, e.y)));
    base = mix(base, vec3(0.85), 1.0 - smoothstep(1.5, 2.8, length(e - vec2(3.0, 4.0))));
  }
  return base;
}`,
};
