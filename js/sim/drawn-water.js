// Where the water is drawn to (0087). The simulated waterline (waterline.js) reaches further up a bank than the drawn water:
// a river ends at one smooth line (render3d/river-edge.js, 0075) and a one-tile creek at its ribbon
// (render3d/creek-ribbon.js, 0055), up to a tile out over what the simulation calls wet, and it is bare wet mud between.
// For whatever has to meet the water where the player sees it.
import { T, LEVEL, isWater } from '../config.js';
import { creekRibbon } from '../render3d/creek-ribbon.js';
import { riverEdges, riverEdge } from '../render3d/river-edge.js';
import { groundAt, tileWaterLevel } from './waterline.js';

const kept = new WeakMap(); // world: { key, ribbon, river }
// Both lines for the map as it is now. A few milliseconds when the water's tiles have changed, so call it where a bank
// is chosen, not every step; drawnDepth goes by the last ones.
export function refreshDrawnWater(w) {
  let key = 2166136261;
  for (let i = 0; i < w.n; i++) key = Math.imul(key ^ w.terrain[i] ^ (w.waterManaged?.[i] ? 64 : 0), 16777619);
  const was = kept.get(w); if (was?.key === key) return was;
  const wet = (x, y) => { const i = y * w.w + x; return w.waterManaged?.[i] ? Number.isFinite(w.waterLevel[i]) : isWater(w.terrain[i]); };
  const now = { key, ribbon: creekRibbon(w), river: riverEdges(w.w, w.h, 0, (x, y) => wet(x, y) && w.terrain[y * w.w + x] === T.RIVER, wet) };
  kept.set(w, now); return now;
}

// The water sheet's surface at a point in height levels, as water-build.js lays it: each corner takes the highest water
// within a tile of the tiles round it. NaN where none reaches. seen: a Map kept for one search of many points.
const across = (a, b, c, d, u, v) => (u >= v ? a + (b - a) * u + (c - b) * v : a + (c - d) * u + (d - a) * v); // (its two triangles)
function cornerLevel(w, vx, vy, seen) {
  const k = vy * (w.w + 1) + vx, had = seen?.get(k);
  if (had !== undefined) return had;
  let L = NaN;
  for (let y = vy - 2; y < vy + 2; y++) for (let x = vx - 2; x < vx + 2; x++) {
    const l = w.inb(x, y) ? tileWaterLevel(w, w.idx(x, y)) : null;
    if (l != null && !(l <= L)) L = l;
  }
  seen?.set(k, L);
  return L;
}
// The ground there, in scene units.
export const groundY = (w, x, y) => groundAt(w, x, y) * LEVEL;
// The simulated water over it (0 or less: dry).
export function waterDepth(w, x, y, seen) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const L = across(cornerLevel(w, xi, yi, seen), cornerLevel(w, xi + 1, yi, seen), cornerLevel(w, xi + 1, yi + 1, seen), cornerLevel(w, xi, yi + 1, seen), x - xi, y - yi);
  return L === L ? (L - groundAt(w, x, y)) * LEVEL : -1;
}
// How far inside the drawn water it is, as a depth: 0 at its edge and rising gently from there, never more than the
// water's own depth.
export function drawnDepth(w, x, y, seen) {
  const deep = waterDepth(w, x, y, seen);
  if (!(deep > 0)) return deep;
  const { ribbon, river } = kept.get(w) || refreshDrawnWater(w), xi = Math.floor(x), yi = Math.floor(y);
  const at = (vx, vy) => Math.min(ribbon.edge(vy * (w.w + 1) + vx, cornerLevel(w, vx, vy, seen) - w.vert(vx, vy)), riverEdge(river, vx, vy));
  return Math.min(deep, across(at(xi, yi), at(xi + 1, yi), at(xi + 1, yi + 1), at(xi, yi + 1), x - xi, y - yi) * LEVEL);
}
