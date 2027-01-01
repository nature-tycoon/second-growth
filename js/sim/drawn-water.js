// Where the water is drawn to (0087). The simulated waterline (waterline.js) reaches further up a bank than the drawn water:
// a river ends at one smooth line (render3d/river-edge.js, 0075) and a one-tile creek at its ribbon
// (render3d/creek-ribbon.js, 0055), up to a tile out over what the simulation calls wet, and it is bare wet mud between.
// For whatever has to meet the water where the player sees it.
import { T, LEVEL, isWater } from '../config.js';
import { creekRibbon, ribbonKind } from '../render3d/creek-ribbon.js';
import { riverEdges, riverEdge } from '../render3d/river-edge.js';
import { groundAt, tileWaterLevel } from './waterline.js';

// Ponds and marshes that touch are drawn as one sheet (water-build.js, step 2): the level of each such tile, by index.
// Capped a little above the lowest tile and just under the lowest ground round the rim, keeping most of its depth.
function standingLevels(w) {
  const out = new Map(), open = i => !w.waterManaged?.[i] && (w.terrain[i] === T.POND || w.terrain[i] === T.MARSH);
  const wetCorner = (vx, vy) => [[vx - 1, vy - 1], [vx, vy - 1], [vx - 1, vy], [vx, vy]].some(([x, y]) => w.inb(x, y) && tileWaterLevel(w, w.idx(x, y)) != null);
  for (let s = 0; s < w.n; s++) {
    if (!open(s) || out.has(s)) continue;
    const q = [s]; out.set(s, 0);
    let lo = Infinity, hi = -Infinity, rim = Infinity;
    for (const i of q) { // (grows as it goes)
      const x = i % w.w, y = (i / w.w) | 0, raw = tileWaterLevel(w, i);
      lo = Math.min(lo, raw); hi = Math.max(hi, raw);
      for (const [dx, dy] of BESIDE) { const j = w.idx(x + dx, y + dy); if (w.inb(x + dx, y + dy) && open(j) && !out.has(j)) { out.set(j, 0); q.push(j); } }
      for (let vy = y - 1; vy <= y + 2; vy++) for (let vx = x - 1; vx <= x + 2; vx++) if (!wetCorner(vx, vy)) rim = Math.min(rim, w.vert(vx, vy) - 0.02);
    }
    const L = Math.max(Math.min(hi, lo + 0.3, rim), lo - 0.1);
    for (const i of q) {
      const x = i % w.w, y = (i / w.w) | 0, own = Math.min(w.vert(x, y), w.vert(x + 1, y), w.vert(x + 1, y + 1), w.vert(x, y + 1)) + 0.3;
      out.set(i, Math.max(L, Math.min(tileWaterLevel(w, i), Math.max(rim, own))));
    }
  }
  return out;
}
const BESIDE = [[0, -1], [-1, 0], [1, 0], [0, 1]], DIAGONAL = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

const kept = new WeakMap(); // world: { key, ribbon, river, standing }
// The water surface on a water tile as drawn, in height levels (null when it holds none).
const ownLevel = (w, i) => (kept.get(w) || refreshDrawnWater(w)).standing.get(i) ?? tileWaterLevel(w, i);
// Both lines for the map as it is now: Wildlife.update asks once a step (0.03 ms on an unchanged map, a few milliseconds
// when the land or a water tile has changed), and drawnDepth goes by the last ones. The key holds all they're read from:
// the tiles, the land's heights (hv), a creek's dug bed, and a pond standing over a creek (ribbonKind).
export function refreshDrawnWater(w) {
  let key = 2166136261 ^ (w.hv || 0);
  for (let i = 0; i < w.n; i++) key = Math.imul(key ^ w.terrain[i] ^ (w.waterManaged?.[i] ? 64 + (Number.isFinite(w.waterLevel[i]) ? 128 : 0) + (w.terrain[i] === T.CREEK ? ribbonKind(w, i) * 256 : 0) : 0) ^
    (w.terrain[i] === T.CREEK && Number.isFinite(w.dugBed?.[i]) ? 1024 : 0), 16777619);
  const was = kept.get(w); if (was?.key === key) return was;
  const wet = (x, y) => { const i = y * w.w + x; return w.waterManaged?.[i] ? Number.isFinite(w.waterLevel[i]) : isWater(w.terrain[i]); };
  const now = { key, ribbon: creekRibbon(w), river: riverEdges(w.w, w.h, 0, (x, y) => wet(x, y) && w.terrain[y * w.w + x] === T.RIVER, wet), standing: standingLevels(w) };
  kept.set(w, now); return now;
}

// The water sheet's surface at a point in height levels, laid as water-build.js lays it: a dry tile beside water carries
// the highest level of the water beside it, or else at its corner, and each corner takes the highest of the four tiles
// round it, coming down to the ground at the sheet's outer edge. (Taking the highest water within a tile, whichever it
// touched, ran a steep creek's upstream level out over the bank below.) NaN where none reaches.
// seen: a Map kept for one search of many points (tiles by index, corners from CORNERS on).
const across = (a, b, c, d, u, v) => (u >= v ? a + (b - a) * u + (c - b) * v : a + (c - d) * u + (d - a) * v); // (its two triangles)
const CORNERS = 1e7;
// The tiles just below a dam (w.damBelow: tile, and the way its dam faces), where the sheet is cut at the dam's line: the
// water above it doesn't reach them.
const dams = new WeakMap();
function damAt(w, i) {
  if (!w.damBelow?.length) return null;
  let m = dams.get(w.damBelow);
  if (!m) dams.set(w.damBelow, m = new Map(w.damBelow.map(([k, ax, ay]) => [k, [ax, ay]])));
  return m.get(i) ?? null;
}
function tileLevel(w, x, y, seen) {
  if (!w.inb(x, y)) return NaN;
  const i = w.idx(x, y), had = seen?.get(i);
  if (had !== undefined) return had;
  let L = ownLevel(w, i) ?? NaN;
  if (L !== L) {
    const dam = damAt(w, i);
    for (const ring of [BESIDE, DIAGONAL]) {
      for (const [dx, dy] of ring) { if (dam && dx * dam[0] + dy * dam[1] < 0) continue; const l = w.inb(x + dx, y + dy) ? ownLevel(w, w.idx(x + dx, y + dy)) : null; if (l != null && !(l <= L)) L = l; }
      if (L === L) break;
    }
    if (!(Math.min(w.vert(x, y), w.vert(x + 1, y), w.vert(x + 1, y + 1), w.vert(x, y + 1)) < L)) L = NaN;
  }
  seen?.set(i, L);
  return L;
}
// (below: the tile just below a dam it is asked for, [x, y, the way the dam faces]; the corners on the dam's line then
// take the water of the tiles on their own side only)
function cornerLevel(w, vx, vy, seen, below = null) {
  if (below && ((vx - below[0]) * 2 - 1) * below[2][0] + ((vy - below[1]) * 2 - 1) * below[2][1] > 0) below = null;
  const k = CORNERS + vy * (w.w + 1) + vx, had = below ? undefined : seen?.get(k);
  if (had !== undefined) return had;
  let L = NaN, wet = false;
  for (let y = vy - 1; y <= vy; y++) for (let x = vx - 1; x <= vx; x++) {
    if (below && (x - below[0]) * below[2][0] + (y - below[1]) * below[2][1] < 0) continue;
    const l = tileLevel(w, x, y, seen);
    if (l === l && !(l <= L)) L = l;
    if (l === l && !wet) wet = ownLevel(w, w.idx(x, y)) != null;
  }
  if (L === L && !wet) L = Math.min(L, w.vert(vx, vy));
  if (!below) seen?.set(k, L);
  return L;
}
const belowDam = (w, x, y) => { const dam = w.damBelow?.length && w.inb(x, y) ? damAt(w, w.idx(x, y)) : null; return dam ? [x, y, dam] : null; };
// The ground there, in scene units.
export const groundY = (w, x, y) => groundAt(w, x, y) * LEVEL;
// The simulated water over it (0 or less: dry).
export function waterDepth(w, x, y, seen) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const dam = belowDam(w, xi, yi), at = (vx, vy) => cornerLevel(w, vx, vy, seen, dam);
  const L = across(at(xi, yi), at(xi + 1, yi), at(xi + 1, yi + 1), at(xi, yi + 1), x - xi, y - yi);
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
// Is a point under the water as drawn? For one search of many points (as waterline.js wetTest, for the simulated line).
export function drawnWet(w) {
  const seen = new Map();
  return (x, y) => w.inb(Math.floor(x), Math.floor(y)) && drawnDepth(w, x, y, seen) > 0;
}
