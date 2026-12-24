// Coho salmon in spawning colour: one continuous skin from Blender (tools/coho-studio), moved like the trout
// (FISH_FINS in cutthroat.js). This draws its spots, eye, mouth and fin rays per pixel.
import levels from './coho-data.js';
import { sculptedFish, FISH_HELPERS, line } from './cutthroat.js';

const K = 0.0197, OX = 783.6, OH = 49; // game units per reference pixel, and the origin in reference pixels (form.py)
const EYE = [1147.9, 256.3, 63.5];
const at = (x, h, z = 0) => [(x - OX) * K, (h - OH) * K, z * K];
// where each middle fin's rays fan out from (x, h): tail, dorsal and adipose, anal
const fan = (x, h) => x < 300 ? Math.atan2(h - 258, 345 - x) * 1.6 : h > 320 ? Math.atan2(h - 340, 800 - x) : Math.atan2(225 - h, 535 - x);

export function coho(m, sprite) {
  sculptedFish(m, sprite, levels, K, (x, y) => fan(x / K + OX, y / K + OH));
  m.mouthAt = at(1270, 236);
  m.eyeSpot = at(...EYE);
  m.eyePivot = at(1010, 250);
  // belly: what may touch the bed in the shallows, its fin tips brushing it (tools/coho-studio/README.md)
  return { troutSkin: 'coho', troutCoat: COHO_COAT, bend: sprite.size * 0.14, belly: sprite.size * 0.05 };
}

const GILL = [[1041, 335], [1020, 341], [1000, 362], [985, 388], [976, 418], [982, 440], [994, 457], [1006, 476], [1024, 494], [1050, 505]];
const MOUTH = [[1284, 419], [1262, 407], [1249, 401], [1236, 399], [1222, 402], [1206, 409], [1190, 417], [1174, 426], [1158, 437], [1144, 445], [1131, 449]];
const COHO_COAT = `
varying vec4 troutP; varying vec2 troutF;
const vec2 GILL[${GILL.length}] = ${line(GILL)};
const vec2 GAPE[${MOUTH.length}] = ${line(MOUTH)};
${FISH_HELPERS}vec3 cohoCoat(vec3 base) {
  vec3 q = vec3(troutP.x / ${K} + ${OX}, troutP.y / ${K} + ${OH}.0, abs(troutP.z) / ${K});
  float px = max(length(fwidth(q)), 0.001), kind = troutP.w;
  vec3 ink = vec3(0.010, 0.012, 0.007);
  // Small black spots on the back, the dorsal fin and only the upper half of the tail (a coho's mark), one to a cell at most.
  if (kind < 1.5) {
    float fin = step(0.5, kind), c = 27.0, about = atan(q.z, q.y - 252.0);
    float X = q.x + mix(1.5, 8.0, smoothstep(300.0, 700.0, q.x)) * sin(about * 4.0 + sign(troutP.z)), i = floor(X / c), mid = (i + 0.5) * c;
    float r = mid < 780.0 ? 132.0 - 88.0 * pow((780.0 - mid) / 510.0, 1.45) : 132.0 - 115.0 * pow(min(1.0, (mid - 780.0) / 490.0), 1.9);
    float n = max(4.0, floor(3.1416 * r / c)), lane = fin > 0.5 ? (q.y + 5.0 * sin(q.x * 0.06)) / c : about / 3.1416 * n;
    float lag = fract(i * 0.618); lane += lag; float j = floor(lane); vec3 h = dice(i + 40.0 * sign(troutP.z) * (1.0 - fin), j);
    float size = mix(4.4, 6.6, h.x), room = c * 0.5 - size - 1.0;
    vec2 off = vec2(X - mid - (h.y - 0.5) * 2.0 * room, (lane - j - 0.5) * (fin > 0.5 ? c : 3.1416 * length(vec2(q.z, q.y - 252.0)) / n) - (h.z - 0.5) * 2.0 * room);
    // (whether a cell has a spot goes by its middle, so no spot is ever cut)
    float turn = fin > 0.5 ? 0.0 : (j + 0.5 - lag) / n * 3.1416, ends = mix(1.45, 0.92, smoothstep(300.0, 700.0, mid));
    float chance = 0.8 * (1.0 - smoothstep(ends - 0.35, ends + 0.12, turn)) * (1.0 - smoothstep(990.0, 1050.0, mid) * 0.8);
    if (j < lag) chance = 0.0; // (none cut in half along the ridge of the back)
    chance *= 1.0 - smoothstep(1130.0, 1160.0, mid);
    if (fin > 0.5) { float up = (j + 0.5) * c; chance = mid < 300.0 ? 0.62 * step(272.0, up) * smoothstep(75.0, 110.0, mid) : up > 385.0 ? 0.6 : 0.0; }
    chance *= smoothstep(0.12, 0.4, abs(kind - 0.5)); // (where a fin joins the skin)
    float there = step(fract(h.x * 7.3 + h.y * 3.1), chance), d = length(off * vec2(1.0, 0.82));
    float spot = there * (1.0 - smoothstep(size - max(0.9, px * 0.6), size + max(0.9, px * 0.6), d));
    // Too small to see one by one, they only darken the skin.
    base = mix(base, ink, 0.88 * mix(spot, chance * 0.12, smoothstep(4.0, 9.0, px)));
  }
  if (kind > 0.5) { // soft fin rays
    float ray = 0.5 + 0.5 * cos(troutF.y * (kind > 1.5 ? 46.0 : 52.0));
    base *= 1.0 - 0.28 * ray * smoothstep(0.08, 0.5, troutF.x) * (1.0 - smoothstep(2.0, 5.0, px));
    return base;
  }
  float lateral = abs(q.y - mix(258.0, 286.0, smoothstep(300.0, 990.0, q.x)));
  base *= 1.0 - 0.16 * (1.0 - smoothstep(1.0, 2.6 + px, lateral)) * smoothstep(230.0, 300.0, q.x) * (1.0 - smoothstep(960.0, 985.0, q.x));
  if (q.x < 955.0) return base;
  float gill = 1e3, gape = 1e3;
  for (int k = 0; k < ${GILL.length - 1}; k++) gill = min(gill, toLine(q.xy, GILL[k], GILL[k + 1]));
  for (int k = 0; k < ${MOUTH.length - 1}; k++) gape = min(gape, toLine(q.xy, GAPE[k], GAPE[k + 1]));
  base *= 1.0 - 0.5 * (1.0 - smoothstep(1.0, 6.0 + px, gill)) * step(20.0, q.z);
  base = mix(base, vec3(0.030, 0.022, 0.016), 0.88 * (1.0 - smoothstep(1.3, 3.8 + px * 0.5, gape)));
  base *= 1.0 - 0.75 * (1.0 - smoothstep(2.4, 5.0, length(q.xy - vec2(1196.0, 271.0)))) * step(12.0, q.z);
  if (q.z > 25.0) {
    vec2 e = q.xy - vec2(${EYE[0]}, ${EYE[1]}); float r = length(e) / 19.0, s = 0.03 + px / 40.0;
    base = mix(base, base * 0.45, (1.0 - smoothstep(1.0, 1.35, r)));
    base = mix(base, vec3(0.17, 0.135, 0.05), 1.0 - smoothstep(0.95 - s, 0.95 + s, r));
    base = mix(base, vec3(0.62, 0.45, 0.15), (1.0 - smoothstep(0.72 - s, 0.78 + s, r)));
    base = mix(base, vec3(0.006), 1.0 - smoothstep(0.54 - s, 0.54 + s, r));
    base = mix(base, vec3(0.8), 1.0 - smoothstep(2.0, 3.6 + px * 0.4, length(e - vec2(4.0, 5.2))));
  }
  return base;
}`;
