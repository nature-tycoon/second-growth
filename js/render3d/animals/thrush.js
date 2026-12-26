// Swainson's thrush: the numbers and coat the shared bird builder needs (sculpted-bird.js). Built by tools/thrush-studio.
import levels from './thrush-data.js';

const K = 0.0168, at = (x, h) => [(x - 700) * K, h * K]; // game units per reference pixel
const EYE = [871.5, 493.4, 57.4];
export const thrush = {
  key: 'thrush', levels,
  rig: {
    tilt: 30 * Math.PI / 180, pivot: at(690, 268), hip: at(646, 126), neck: at(786, 384), mouth: [...at(988, 504), 0],
    eye: [...at(EYE[0], EYE[1]), EYE[2] * K], ankle: at(690, 13), tip: 0.74, legTuck: 0.38, legLift: 25 * K, wingSpan: 660 * K, flap: 2,
  },
  // Spotted breast, buff throat, mottled cheek, the spectacle (eye ring and lores), the eye and the bill, per pixel.
  coat: (ink, feathers) => `
varying vec3 birdP; varying vec4 birdF;
vec3 birdCoat(vec3 base) {
  ${feathers('#5f4a36', '#756045')}
  vec3 q = vec3(birdP.x / ${K} + 700.0, birdP.y / ${K}, abs(birdP.z) / ${K});
  if (q.x < 720.0 || q.y < 215.0) return base;
  float px = max(length(fwidth(q)), 0.001);
  vec3 buff = ${ink('#e2c08c')};
  // the buff throat, in front of a soft, slightly ragged edge (the levels carry the brown behind it: tools/thrush-studio/coat.py)
  float edge = q.y < 430.0 ? mix(800.0, 808.0, clamp((q.y - 404.0) / 26.0, 0.0, 1.0)) : q.y < 450.0 ? mix(808.0, 822.0, (q.y - 430.0) / 20.0) : q.y < 468.0 ? mix(822.0, 858.0, (q.y - 450.0) / 18.0) : mix(858.0, 930.0, clamp((q.y - 468.0) / 22.0, 0.0, 1.0));
  edge += 4.0 * sin(q.y * 0.31 + q.x * 0.09) + 2.0 * sin(q.y * 0.67);
  float gape = q.x < 936.0 ? mix(482.0, 490.5, clamp((q.x - 905.0) / 31.0, 0.0, 1.0)) : mix(490.5, 507.5, clamp((q.x - 936.0) / 64.0, 0.0, 1.0));
  float beak = smoothstep(908.0, 920.0, q.x - 0.5 * clamp(q.y - 488.0, 0.0, 40.0)) * smoothstep(0.0, 4.0, q.y - gape + 4.0 + clamp((q.x - 908.0) * 0.35, 0.0, 12.0)), throat = smoothstep(412.0, 426.0, q.y) * smoothstep(0.0, 18.0, q.x - edge) * (1.0 - smoothstep(484.0, 492.0, q.y) * (1.0 - smoothstep(905.0, 915.0, q.x))) * (1.0 - beak);
  base = mix(base, buff, throat);
  // brown spots on the breast in loose rows round the chest: small and close at the throat, softer and gone by the belly
  float axis = mix(700.0, 790.0, clamp((q.y - 240.0) / 160.0, 0.0, 1.0)) + 48.0 * clamp((q.y - 400.0) / 80.0, 0.0, 1.0);
  float turn = atan(q.z, q.x - axis), row = q.y / 31.0 + 0.30 * sin(turn * 2.6), r = floor(row), col = turn / 0.30 + 0.5 * mod(r, 2.0), c = floor(col);
  float odd = fract(sin(r * 12.99 + c * 78.23) * 437.58);
  vec2 s = vec2(fract(col) - 0.5 + 0.30 * (odd - 0.5) * step(0.5, c), fract(row) - 0.5 + 0.34 * (fract(odd * 7.3) - 0.5));
  s.x *= 1.0 + 0.7 * s.y; // (a drop, broad below)
  float size = 0.16 + 0.09 * fract(odd * 3.7), spot = 1.0 - smoothstep(size - 0.10, size + 0.13, length(s * vec2(1.0, 0.66)));
  float where = smoothstep(270.0, 370.0, q.y) * (1.0 - smoothstep(462.0, 474.0, q.y)) * mix(1.0, smoothstep(0.22, 0.55, turn), smoothstep(405.0, 435.0, q.y)) * (1.0 - smoothstep(1.30, 1.62, turn)) * mix(1.0, max(throat, 1.0 - smoothstep(404.0, 420.0, q.y)), step(404.0, q.y));
  base = mix(base, ${ink('#6f4f30')}, 0.68 * spot * where * clamp(12.0 / px, 0.0, 1.0));
  if (q.y < 420.0 || q.x < 790.0) return base;
  // the malar stripe running down from the bill, and pale mottling on the brown cheek
  float malar = 1.0 - smoothstep(2.5, 7.0, abs(q.x - 893.0 - (q.y - 474.0) * 0.50 + 1.5 * sin(q.y * 0.3)));
  base = mix(base, ${ink('#6f4f30')}, 0.6 * malar * smoothstep(425.0, 445.0, q.y) * (1.0 - smoothstep(468.0, 477.0, q.y)));
  float cheek = (1.0 - smoothstep(0.55, 1.0, length((q.xy - vec2(858.0, 464.0)) / vec2(42.0, 26.0)))) * (1.0 - throat) * (1.0 - beak);
  base = mix(base, buff, cheek * (0.22 + 0.16 * sin(q.x * 0.21 + q.y * 0.13 + 1.6 * sin(q.y * 0.17)) + 0.10 * sin(q.y * 0.47 - q.x * 0.19)));
  // the bill: dark above, pale at the base below, with its closing line and a small nostril
  float bill = max(beak, smoothstep(950.0, 956.0, q.x));
  base = mix(base, ${ink('#d9a468')}, bill * (1.0 - smoothstep(-1.5, 1.5, q.y - gape)) * (1.0 - smoothstep(935.0, 990.0, q.x)));
  base = mix(base, vec3(0.030, 0.018, 0.014), 0.8 * smoothstep(904.0, 914.0, q.x) * (1.0 - smoothstep(0.7, 2.0 + px * 0.5, abs(q.y - gape))));
  base = mix(base, vec3(0.012, 0.008, 0.007), 0.8 * (1.0 - smoothstep(1.4, 3.0, length((q.xy - vec2(946.0, 504.5)) * vec2(0.5, 1.0)))));
  // the spectacle: a thin buff ring round the eye joined to buff lores; then the large dark eye
  vec2 e = q.xy - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)});
  if (q.z > 22.0) {
    float d = length(e), along = clamp((e.x - 16.0) / 38.0, 0.0, 1.0);
    float lore = smoothstep(12.0, 20.0, e.x) * (1.0 - smoothstep(26.0, 50.0, e.x)) * (1.0 - smoothstep(0.0, 8.5 - 3.0 * along, abs(e.y - 4.0 - 6.0 * along)));
    base = mix(base, buff, 0.80 * lore * (1.0 - beak));
    base = mix(base, ${ink('#e0c494')}, 0.9 * smoothstep(15.5, 17.0, d) * (1.0 - smoothstep(18.0, 22.0, d + 1.2 * abs(e.y) / max(d, 1.0) - 0.6)) * smoothstep(34.0, 42.0, q.z));
    float ball = 1.0 - smoothstep(14.0, 15.5, d);
    base = mix(base, vec3(0.012, 0.009, 0.007), 1.0 - smoothstep(15.5, 17.0, d));
    base = mix(base, vec3(0.050, 0.024, 0.012), ball * smoothstep(8.0, 10.0, d) * (1.0 - 0.6 * smoothstep(2.0, 11.0, e.y)) * (1.0 - smoothstep(11.5, 14.0, d)));
    base = mix(base, vec3(0.85), 1.0 - smoothstep(2.2, 4.0, length(e - vec2(4.2, 5.6))));
  }
  return base;
}`,
};
