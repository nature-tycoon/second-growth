// Which neighbouring crowns a climbing primate can cross between up in the trees (decision 0041).
// The simulation moves climbers tile to tile; the drawing then has to find a real limb-to-limb
// crossing between the two trees (render3d/canopy-motion.js crownRoute). Before this, any two
// wooded tiles counted as joined, so a monkey's simulated self walked on across gaps its drawn
// body could not cross, and the drawing stalled, fell behind and snapped.
//
// Each tree's crown is estimated from the same plain data flora.js draws it from: the trunk
// spot, the shape's crown radius and height, growth, the per-tile size variation and grove form.
// The limits were fitted to what crownRoute actually manages (tools/monkey-movement-measure.mjs
// and decision 0041): walker monkeys always find a way (a leap to the far trunk at worst), a
// siamang can't leap up to a crown topping its own by more than about 1.5 body lengths, and an
// orangutan only crosses where the two crowns interlace by a body length or more.
import { hash2 } from '../rng.js';
import { groveForm } from '../render3d/groves.js';
import { TREE_SHAPES } from '../render3d/geometry/tree-shapes.js';
import { statureShape } from '../render3d/tree-stature.js';
import { trunkSpot } from './ground-obstacles.js';
import { leanShift, leanTilt } from './tree-lean.js';
import { bodyLength } from './climb-pace.js';
import { climbStyle, trait } from '../data/animal-kinds.js';
import { isWater } from '../config.js';
import { passable } from './animal-terrain.js';
import { fullTrees } from './climbers.js';
import { safety } from './predation-risk.js';
import { homeFalloff } from './home-range.js';
import { simRandom } from './sim-random.js';

// A tree's crown: its trunk spot, how far its limbs reach sideways, and its height.
const crowns = new Map(); // (by tile: recomputed when the tree or its growth changes)
export function crownOf(w, i) {
  const id = w.tree[i], g = w.treeG[i], lean = w.lean[i], kept = crowns.get(i);
  if (kept && kept.w === w && kept.id === id && kept.g === g && kept.lean === lean) return kept;
  const p = w.catalog.plants[id], base = p && TREE_SHAPES[p.look.type];
  if (!base) return null;
  const x = i % w.w, y = (i / w.w) | 0, shape = statureShape(p, base);
  const [cx, cz] = trunkSpot(w, x, y, p, false);
  const sc = (0.2 + 0.8 * g) * (0.78 + hash2(x, y, 9) * 0.42) * (p.look.scale ?? 1), grove = groveForm(x, y, g, shape);
  const tall = (shape.height + (shape.lift || 0)) * sc * grove.height, top = tall * Math.cos(leanTilt(lean));
  const reach = (base.rx ?? base.radius ?? .45) * sc * grove.width * TIP_REACH;
  const [lx, lz] = leanShift(w, i, top * .75); // (a leaning tree's crown stands off its foot: sim/tree-lean.js)
  const crown = { w, id, g, lean, x: cx + lx, z: cz + lz, reach, top };
  crowns.set(i, crown);
  return crown;
}
// (limb tips reach about this share of the crown's drawn radius: calibrated against crownRoute
// with tools/monkey-movement-measure.mjs)
const TIP_REACH = .8;

// What a primate's crossing between neighbouring crowns needs, in body lengths: `overlap`, how far
// the two crowns' limbs must interlace (a negative overlap is a gap it can leap); `rise`, how much
// higher the far crown's top may stand; `ground`, whether it climbs down and walks a gap it can't
// cross up there (orangutans do; siamangs almost never leave the trees). Null for climbers that
// always find a way.
// A small leaper (crownLeap: tree squirrels) clears a gap of up to that many metres and lands up to
// 3 body lengths higher (into a taller crown's lower limbs), and runs a wider one over the ground (decision 0041). It runs out to the
// fine twigs at the crown's edge (`edge`), not only the limb tips a monkey holds: measured that way,
// mature Atlanta forest is about nine in ten leaps between neighbours (gaps of 1-2 m), young open
// stands mostly runs over the ground (4-6 m).
const TILE_M = 8; // (a tile is about 8 m: home-range.js)
export function crossingLimits(def) {
  const leap = trait(def, 'crownLeap');
  if (leap > 2 * TILE_M) return null; // (a glider, the flying squirrel: it reaches any neighbouring crown, up or down)
  if (leap) return { overlap: -leap / TILE_M / bodyLength(def), rise: 3, ground: true, edge: 1 / TIP_REACH };
  const climb = climbStyle(def);
  if (climb === 'clamber') return { overlap: 1, rise: 1.5, ground: true };
  if (climb === 'swing') return { overlap: -4, rise: 1.5 };
  return null;
}

// Can a climber of this species cross from tree tile i to tree tile j through the crowns?
export function crownsJoin(w, i, j, def) {
  const limits = crossingLimits(def);
  if (!limits) return true;
  const a = crownOf(w, i), b = crownOf(w, j);
  if (!a || !b) return true; // (a snag or a shape without limbs: the climb is on the trunk)
  const size = bodyLength(def), overlap = (a.reach + b.reach) * (limits.edge ?? 1) - Math.hypot(b.x - a.x, b.z - a.z);
  return overlap >= limits.overlap * size && b.top - a.top <= limits.rise * size;
}

// Along a path: an orangutan whose next tile is a crown it can't reach climbs down, walks the gap
// on the ground (a.move 'ground', drawn there as climbers.js's foragers are), and climbs the far
// tree when it gets there (a.gapTo).
export function crossGap(wl, a, def, next) {
  const w = wl.game.world, x = Math.floor(a.x), y = Math.floor(a.y), here = w.inb(x, y) ? w.idx(x, y) : -1;
  if (a.gapTo != null) {
    if (here === a.gapTo || next < 0 && w.tree[here] && w.treeG[here] > 0.45) { a.move = 'tree'; a.gapTo = null; }
    return;
  }
  if (here < 0 || next < 0 || next === here || !crossingLimits(def)?.ground || crownsJoin(w, here, next, def)) return;
  a.move = 'ground'; a.gapTo = next; a.downAt = here; // (the trunk it came down: ground-obstacles.js leaves it out of its way)
}

// Over the ground between sparse trees (idea batch flight-acorns s2). A primate whose canopy here
// is a lone tree or a few (`inPatch`: the tiles its canopy search reached) climbs down, crosses
// the open ground at its full stride to the best tree near, and climbs it, as monkeys do in
// broken forest.
// Before this every route a climber had went through tree tiles only, so a troop in a lone tree
// at the map's edge sat in it for good (tools/primate-gap-probe.mjs). Where the canopy is
// continuous the patch is never this small, so it never comes down. The far tree is the best
// within CROSS_R steps of ground: its habitat, how much canopy it leads into (a troop among lone
// trees makes for the forest: w.canopy, squared), its home range, and how safe it is (the landscape
// of fear, 0015: a crossing where one of them was taken is avoided); a short crossing is worth
// more, and the trees it was in last count for less so it doesn't shuttle between two. Down
// there it walks as a ground animal (a.move 'ground', a.gapTo the far tree) and crossGap climbs
// it up at the far trunk.
export const SMALL_PATCH = 5; // (a patch of fewer tree tiles than this is too small to forage in)
const CROSS_R = 8; // (steps of ground it will cross)
// (and it stays a while in the tree it reached before it crosses again: CROSS_REST days and up to
// as long again; a three-tile crossing takes a walker about six days at its ground pace,
// climb-pace.js groundPace)
const CROSS_REST = 10;
let seen = null, steps = null, queue = null, seenN = 0;
export function groundCrossing(wl, a, def, inPatch) {
  if (def.move !== 'tree' || a.move !== 'tree' || a.leaving || !trait(def, 'crossesGround') || a.age < (a.crossAfter || 0)) return false;
  const w = wl.game.world, W = w.w, x0 = Math.floor(a.x), y0 = Math.floor(a.y);
  if (!w.inb(x0, y0)) return false;
  if (!seen || seen.length < w.n) { seen = new Int32Array(w.n); steps = new Int16Array(w.n); queue = new Int32Array(w.n); }
  seenN++;
  const map = wl.suit[a.sp], full = fullTrees(wl, a), recent = a.recent || [], start = w.idx(x0, y0);
  a.move = 'ground'; // (the search and the walk are over the ground)
  let head = 0, tail = 0, pick = -1, best = 0;
  queue[tail++] = start; seen[start] = seenN; steps[start] = 0;
  while (head < tail) {
    const i = queue[head++], x = i % W, y = (i / W) | 0;
    if (i !== start && !inPatch(i) && w.tree[i] && w.treeG[i] > 0.45 && !w.fire[i] && !full?.has(i)) {
      const s = (0.05 + map[i]) * w.canopy[i] ** 2 * (0.6 + 0.4 * simRandom()) * safety(wl, a.sp, i) * (a.home ? homeFalloff(w, a, i) : 1) *
        (recent.includes(i) ? 0.3 : 1) / (1 + 0.25 * steps[i]);
      if (s > best) { best = s; pick = i; }
    }
    if (steps[i] >= CROSS_R) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx, yy = y + dy;
      if (!w.inb(xx, yy)) continue;
      const j = yy * W + xx;
      if (seen[j] === seenN || !passable(w, j, a) || isWater(w.terrain[j]) || w.fire[j]) continue;
      seen[j] = seenN; steps[j] = steps[i] + 1; queue[tail++] = j;
    }
  }
  a.move = 'tree';
  if (pick < 0 || !crossTo(wl, a, def, pick)) return false;
  recent.push(start); if (recent.length > 4) recent.shift(); a.recent = recent;
  return true;
}
// Down this tree and over the ground to tree tile `to`. True if it is on its way.
export function crossTo(wl, a, def, to) {
  const w = wl.game.world, was = a.move, x = Math.floor(a.x), y = Math.floor(a.y);
  a.move = 'ground';
  if (!wl.pathTo(a, j => j === to, 2000)) { a.move = was; return false; }
  a.gapTo = to; a.downAt = w.inb(x, y) ? w.idx(x, y) : -1; a.climb = 'up'; a.trip = null; a.crossAfter = a.age + CROSS_REST * (1 + simRandom());
  return true;
}
// A primate left on the ground part way over (a scare broke off its crossing, a flight from a
// predator) goes on to the tree it was crossing to, at the same wary pace, rather than foraging
// about down there; with no crossing to finish, climberChoose sends it up the nearest tree.
export function finishCrossing(wl, a, def) {
  if (def.move !== 'tree' || a.move !== 'ground' || a.gapTo == null || a.leaving || !trait(def, 'crossesGround')) return false;
  const w = wl.game.world, to = a.gapTo;
  if (!w.tree[to] || w.treeG[to] <= 0.45 || w.fire[to]) { a.gapTo = null; return false; }
  if (!wl.pathTo(a, j => j === to, 2000)) { a.gapTo = null; return false; }
  a.climb = 'up'; a.trip = null;
  return true;
}
