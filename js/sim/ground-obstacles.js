// Trunks and fallen logs on the ground (0023). Route finding works in whole tiles, where a tree's
// tile is open ground; this keeps walkers off the trunk itself, using the spot and size the trunk
// is drawn at. Only ground: crowns and branches never block, so birds fly and perch through the
// leaves, and climbers (monkeys, apes, sloths, squirrels in the canopy) are left alone.
// Elephants walk through saplings and knock them back; all ground walkers go round dry logs.
import { T, F, LEVEL, PLACED, isWater, clamp } from '../config.js';
import { hash2, valueNoise } from '../rng.js';
import { groveForm } from '../render3d/groves.js';
import { CONIFER_HABITS, TREE_SHAPES } from '../render3d/geometry/tree-shapes.js';
import { groundAt, visibleLevel } from './waterline.js';
import { animalRadius } from './animal-positioning.js';
import { passable } from './animal-terrain.js';
import { isPrimate } from './primate-behavior.js';
import { removeTree, snagLife, rottenLog, DECAY } from './plants.js';
import { trait } from '../data/animal-kinds.js';
import { isMaleVariant } from '../data/animals.js';

// Mature trunk radius at the base for the kinds whose shape gives none (see geometry/trees.js).
const KIND_TRUNK = { palm: 0.06, oilpalm: 0.09, banana: 0.05, fanpalm: 0.06, cecropia: 0.045, baobab: 0.31, euphorbia: 0.085, mangrove: 0.05 };
const CORAL = new Set(['staghorn', 'tablecoral', 'boulder', 'brain', 'plating']);
// The most room one trunk takes from a walker's centre. Trunks in neighbouring tiles are at least
// 0.55 apart, so two of these always leave a way between them, however dense the stand.
const KEEP_MAX = 0.26;
const SAPLING = 0.4; // an elephant walks through trees younger than this
export const SNAG_R = 0.09, LOG_R = 0.11, LOG_HALF = 0.42;
const BLOCKED = 0.5; // tiles of walking lost against wood before an animal squeezes through
const SQUEEZE = 1; // ...and then how far it walks before wood blocks it again

export function trunkRadius(p) {
  const shape = TREE_SHAPES[p.look.type];
  if (!shape || CORAL.has(shape.kind)) return 0;
  return shape.trunkR ?? (shape.kind === 'conifer' ? (CONIFER_HABITS[shape.habit] || CONIFER_HABITS.fir).trunkR : KIND_TRUNK[shape.kind] ?? 0.06);
}

// A land tile beside a carved channel draws its plants on the dry side of the waterline.
export function dryPoint(w, x, y, px, pz, L = visibleLevel(w, x, y)) {
  const margin = 0.12;
  if (L == null || groundAt(w, px, pz) > L + margin) return [px, pz];
  let best = null, bd = Infinity, high = [px, pz], hh = groundAt(w, px, pz);
  for (let v = 0; v < 5; v++) for (let u = 0; u < 5; u++) {
    const qx = x + 0.12 + u * 0.19, qz = y + 0.12 + v * 0.19, h = groundAt(w, qx, qz);
    if (h > hh) { hh = h; high = [qx, qz]; }
    if (h <= L + margin) continue;
    const d = (qx - px) ** 2 + (qz - pz) ** 2;
    if (d < bd) { bd = d; best = [qx, qz]; }
  }
  return best || high;
}

// Where a shrub stands in its tile, as flora.js draws it (before a bank tile moves it to the dry
// side): toward the far side of the tile from a tree sharing it, or a blue sea star beside its coral.
// Animals that live at one plant (a clownfish's anemone: sim/animal-territory.js) read it here.
// The reef's bush-layer looks (drawn as sea creatures, not bushes)
export const SEA_SHAPES = new Set(['softcoral', 'seafan', 'anemone', 'clam', 'starfish', 'sponge', 'mushroom', 'seastar']);
export function shrubSpot(x, y, p, withTree) {
  // (a land bush wanders over most of its tile, so a thicket doesn't stand in grid rows; a sea
  // creature keeps near the middle)
  if (!withTree) { const j = SEA_SHAPES.has(p.look.type) ? 0.4 : 0.76; return [x + 0.5 + (hash2(x, y, 3) - 0.5) * j, y + 0.5 + (hash2(x, y, 4) - 0.5) * j]; }
  const ox = hash2(x, y, 3) - 0.5, oz = hash2(x, y, 4) - 0.5;
  const d = p.look.type === 'seastar' ? 0.34 : 0.24 + hash2(x, y, 5) * 0.08;
  return [x + 0.5 - Math.sign(ox || 1) * d, y + 0.5 - Math.sign(oz || 1) * d];
}

// Where a tree's trunk stands in its tile, as flora.js draws it.
export function trunkSpot(w, x, y, p, bankTile) {
  const tx = x + 0.5 + (hash2(x, y, 3) - 0.5) * 0.45, tz = y + 0.5 + (hash2(x, y, 4) - 0.5) * 0.45;
  return bankTile && !p.aquatic ? dryPoint(w, x, y, tx, tz) : [tx, tz];
}

// ---- Where deadwood lies (0035), as flora.js draws it and walkers go round it. A snag stands where
// its tree's trunk stood (the plant doesn't move a dry-land trunk), so a burned stand keeps the
// living stand's scatter rather than a grid. A log lies out from that spot: downhill on a slope (trees
// fall downhill), elsewhere along a direction that turns slowly across the map, so neighbouring logs
// lie roughly parallel as after a storm, each with its own scatter of up to ±50°.
const NOT_AQUATIC = { aquatic: false };
export function snagSpot(w, x, y, bankTile) { return trunkSpot(w, x, y, NOT_AQUATIC, bankTile); }
// A snag's lean (radians about x and z) and its drawn height: 0.8–1.15 of the model, shortening by
// up to 40% as it rots toward its fall (tops break off first).
export function snagPose(w, x, y, i) {
  // a stub a storm snapped (sim/tree-lean.js): upright, a quarter of the model's height, its splintered top already broken
  if (w.fall[i] && !(w.marks[i] & PLACED)) return [0, 0, 0.26 + hash2(x, y, 45) * 0.16];
  const lean = (hash2(x, y, 43) - 0.5) * 0.22, dir = hash2(x, y, 44) * 6.28;
  const rot = clamp(w.featureAge[i] / (snagLife(w, i) * 120 || 1), 0, 1);
  return [Math.cos(dir) * lean, Math.sin(dir) * lean, (0.8 + hash2(x, y, 45) * 0.35) * (1 - 0.4 * rot)];
}
// The broken top of the snag on tile i (the model is 1.68 tall, its top 1.64 up), turned as flora.js
// turns it (Euler XYZ: lean about x, its yaw, lean about z): [x, z, height above its foot].
export const SNAG_TOP = 1.64;
export function snagTop(w, x, y, i, bankTile) {
  const [bx, bz] = snagSpot(w, x, y, bankTile), [rx, rz, sh] = snagPose(w, x, y, i), ry = hash2(x, y, 13) * 6.28, h = SNAG_TOP * sh;
  const x1 = -h * Math.sin(rz) * Math.cos(ry), z1 = h * Math.sin(rz) * Math.sin(ry), y1 = h * Math.cos(rz);
  return [bx + x1, bz + y1 * Math.sin(rx) + z1 * Math.cos(rx), y1 * Math.cos(rx) - z1 * Math.sin(rx)];
}
// Is a log on tile i in the water? By its pond's full level, not today's: a log doesn't shift as a pond falls and
// rises through the year (the turtles lying on it would be left in the air).
const sunk = (w, x, y, i) => w.waterFull && !Number.isNaN(w.waterFull[i]) ? w.waterFull[i] - w.tileH(x, y) > 0.05 : isWater(w.terrain[i]);
// The log on tile (x, y): its centre [x, z] and yaw (its axis runs (cos yaw, -sin yaw) in x, y).
export function logSpot(w, x, y, bank = !sunk(w, x, y, w.idx(x, y))) {
  const [bx, bz] = trunkSpot(w, x, y, NOT_AQUATIC, false);
  const hx = (w.tileH(Math.min(w.w - 1, x + 1), y) - w.tileH(Math.max(0, x - 1), y)) * LEVEL / 2;
  const hz = (w.tileH(x, Math.min(w.h - 1, y + 1)) - w.tileH(x, Math.max(0, y - 1))) * LEVEL / 2;
  const slope = clamp(Math.hypot(hx, hz) / 0.15, 0, 1) * 0.85;
  const field = valueNoise(x, y, 7, 47) * 12.57; // (two turns over the noise's range, so every heading occurs)
  let ax = Math.cos(field) * (1 - slope) - (slope ? hx / Math.hypot(hx, hz) * slope : 0);
  let az = Math.sin(field) * (1 - slope) - (slope ? hz / Math.hypot(hx, hz) * slope : 0);
  // (a storm's log lies the way the wind threw it, give or take: sim/tree-lean.js)
  const fell = w.fall[w.idx(x, y)] && !(w.marks[w.idx(x, y)] & PLACED);
  const yaw = fell ? -(w.fall[w.idx(x, y)] - 1) * Math.PI / 8 + (hash2(x, y, 48) - 0.5) * 0.35 : Math.atan2(-az, ax) + (hash2(x, y, 48) - 0.5) * 1.75;
  const dx = Math.cos(yaw), dz = -Math.sin(yaw), out = 0.18 + hash2(x, y, 49) * 0.12; // (the root end at the stump)
  let cx = bx + dx * out, cz = bz + dz * out;
  cx = clamp(cx, x + 0.1, x + 0.9); cz = clamp(cz, y + 0.1, y + 0.9);
  if (bank) [cx, cz] = dryPoint(w, x, y, cx, cz, visibleLevel(w, x, y, true));
  return [cx, cz, yaw];
}

// The log on tile i as drawn (flora.js): its spot and yaw, `y` the height of its underside (scene units) and `tall` how
// much of the model's height is left. It beds into the ground as it ages, and slumps once rotten (0028 §5).
export function logPose(w, x, y, i) {
  const soft = rottenLog(w, i), [lx, lz, yaw] = logSpot(w, x, y), hAt = (px, pz) => w.heightAt(px, pz) * LEVEL;
  const ly = sunk(w, x, y, i) ? w.tileH(x, y) * LEVEL + 0.02 : Math.min(hAt(lx + Math.cos(yaw) * 0.4, lz - Math.sin(yaw) * 0.4), hAt(lx - Math.cos(yaw) * 0.4, lz + Math.sin(yaw) * 0.4), hAt(lx, lz));
  const age = clamp(w.featureAge[i] / (DECAY.rotten * 120), 0, 1);
  return { x: lx, z: lz, yaw, y: ly - (soft ? 0.03 : 0.035 * age), tall: soft ? 0.62 : 1 - 0.15 * age, soft, age };
}

// Drawn scale of a tree (flora.js): growth, a per-tile variation, the species' look and the grove's width.
function trunkScale(w, x, y, i, p) {
  const g = w.treeG[i];
  return (0.2 + 0.8 * g) * (0.78 + hash2(x, y, 9) * 0.42) * (p.look.scale ?? 1) * groveForm(x, y, g, TREE_SHAPES[p.look.type]).width;
}
// The trunk on tile (x, y) as drawn: [x, y, radius], or null.
export function treeTrunk(w, x, y, bankless = false) {
  const i = w.idx(x, y), tid = w.tree[i];
  if (!tid) return null;
  const p = w.catalog.plants[tid], base = trunkRadius(p);
  if (!(base > 0)) return null; // (a kind with no drawn trunk has no grove shape to scale either)
  const r = base * trunkScale(w, x, y, i, p);
  if (!(r > 0)) return null;
  const bank = !bankless && w.distWater[i] <= 2 && visibleLevel(w, x, y) != null;
  return [...trunkSpot(w, x, y, p, bank), r];
}
// Walkers ask for the same trunks many times a step: keep each tile's until its tree, growth or
// distance to water changes. (A flood shifting a bank tree's dry spot is picked up when it grows.)
const caches = new WeakMap();
// (the last world's cache kept to hand: gather asks once a call, thousands of times a step, and a
// WeakMap lookup each time cost more than the trunks it saved. The same record the map holds;
// held weakly, so a finished game's world is not kept alive by it)
let trunksFor = null, trunksLast = null;
function trunkCache(w) {
  if (trunksFor?.deref() === w && trunksLast.tid.length === w.n) return trunksLast;
  let c = caches.get(w);
  if (!c || c.tid.length !== w.n) caches.set(w, c = { tid: new Int32Array(w.n).fill(-1), g: new Float32Array(w.n), dw: new Int16Array(w.n), xyr: new Float32Array(w.n * 3) });
  trunksFor = new WeakRef(w); trunksLast = c;
  return c;
}
// (c: trunkCache(w), looked up once by gather for all nine tiles)
function cachedTrunk(w, x, y, i, c) {
  const tid = w.tree[i], g = w.treeG[i], dw = Math.min(w.distWater[i], 3);
  if (c.tid[i] !== tid || c.g[i] !== g || c.dw[i] !== dw) {
    const t = treeTrunk(w, x, y);
    c.tid[i] = tid; c.g[i] = g; c.dw[i] = dw;
    c.xyr[i * 3] = t ? t[0] : 0; c.xyr[i * 3 + 1] = t ? t[1] : 0; c.xyr[i * 3 + 2] = t ? t[2] : 0;
  }
  return c;
}

// The snag or log on tile i, as drawn ([x, y, yaw]; yaw 0 for a snag), kept until the feature or
// the distance to water changes.
const woodCaches = new WeakMap();
let woodFor = null, woodLast = null; // (as trunksFor)
function deadwoodCache(w) {
  if (woodFor?.deref() === w && woodLast.f.length === w.n) return woodLast;
  let c = woodCaches.get(w);
  if (!c || c.f.length !== w.n) woodCaches.set(w, c = { f: new Uint8Array(w.n), dw: new Int16Array(w.n), xyr: new Float32Array(w.n * 3), axis: new Float64Array(w.n * 2) });
  woodFor = new WeakRef(w); woodLast = c;
  return c;
}
function cachedDeadwood(w, x, y, i, c) {
  const f = w.feature[i], dw = Math.min(w.distWater[i], 3);
  if (c.f[i] !== f || c.dw[i] !== dw) {
    const bank = !isWater(w.terrain[i]) && w.distWater[i] <= 2 && visibleLevel(w, x, y) != null;
    const s = f === F.LOG ? logSpot(w, x, y) : [...snagSpot(w, x, y, bank), 0];
    c.f[i] = f; c.dw[i] = dw; c.xyr[i * 3] = s[0]; c.xyr[i * 3 + 1] = s[1]; c.xyr[i * 3 + 2] = s[2];
    // (a log's half axis, as gather pushes it: worked out from the yaw as stored, so the same doubles)
    const rot = c.xyr[i * 3 + 2]; c.axis[i * 2] = Math.cos(rot) * LOG_HALF; c.axis[i * 2 + 1] = -Math.sin(rot) * LOG_HALF;
  }
  return c;
}

// Whose way wood is in: walkers on the ground. Not fliers, swimmers or climbers, and no primate
// but one crossing the ground to the next tree (0041: a.gapTo), which walks as a ground animal
// there. Macaques foraging on the ground are still left alone (0023).
export function groundWalker(def, a) {
  return !def.reef && (a.move === 'ground' || a.move === 'semi') && (!isPrimate(def) || def.move === 'tree' && a.gapTo != null) && !a.leaving && !a.flying && !(a.alt > 0.05);
}
// Farm structures (barns, houses, the tractor, the visitor center, a parking lot: w.struct) and a
// viewing blind are boxes no walker's body enters. Route finding already keeps its centre off their
// tiles (passable); this keeps the length of its body and its antlers off them too, as for wood.
// The box is the footprint (buildings are drawn inside it, roofs to its edge); a blind's is its roof.
const BLIND_HALF = 0.43;

// The wood near (x, y) that this animal must keep clear of: circles (trunks, snags) and capsules
// (logs), each with how near its axis the animal's centre may come. Reused buffer, fixed shape.
const near = [];
let count = 0;
// (wood: false, only the structures: a walker squeezing through a cramped stand still keeps out of buildings)
function gather(w, a, def, x, y, body, wood = true) {
  count = 0;
  if (w.catalog.definition.look.underwater) return 0;
  const big = def.tramples;
  // (a climber crossing the ground, 0041, walks from the trunk it came down to the one it climbs:
  // neither is in its way, or it slid off the first with a jump and was turned off the second)
  const x0 = Math.floor(x), y0 = Math.floor(y), gap = a.gapTo ?? -1, down = gap >= 0 ? a.downAt ?? -1 : -1;
  // (the per-tile arrays and both caches looked up once a call, not once a tile: the same tiles, in the same order)
  const W = w.w, H = w.h, struct = w.struct, feature = w.feature, terrain = w.terrain, tree = w.tree, treeG = w.treeG;
  let trunks = null, dead = null;
  for (let yy = y0 - 1; yy <= y0 + 1; yy++) for (let xx = x0 - 1; xx <= x0 + 1; xx++) {
    if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
    const i = yy * W + xx, k = struct[i];
    if (k >= 0) {
      const s = w.structures[k];
      // (one box per building, however many of its tiles are near: a 4x3 barn fills most of the 3x3)
      if (s && !hasBox(k)) { box(s.x + s.w / 2, s.y + s.h / 2, s.w / 2, s.h / 2, body, -1 - k); }
      continue;
    }
    const f = feature[i];
    if (f === F.BLIND) { box(xx + 0.5, yy + 0.5, BLIND_HALF, BLIND_HALF, body, i); continue; }
    if (!wood || isWater(terrain[i]) && !(f === F.LOG && trait(def, 'basks'))) continue; // (mangrove roots and floating logs: the swimmers' business, but a turtle that basks on logs swims round them)
    const tid = tree[i];
    if (tid && !(big && treeG[i] < SAPLING) && i !== gap && i !== down) {
      const c = cachedTrunk(w, xx, yy, i, trunks ||= trunkCache(w)).xyr, r = c[i * 3 + 2];
      // (the cap keeps a way between thin trunks in a dense stand; beside a thick one, a baobab, it
      // still keeps half the body clear, or a grazer feeding there stood half inside it: decision 0037)
      if (r > 0) push(c[i * 3], c[i * 3 + 1], 0, 0, r, Math.min(r + body, Math.max(KEEP_MAX, r + body * 0.55)), i);
    }
    if (f === F.SNAG && !tid) { const c = cachedDeadwood(w, xx, yy, i, dead ||= deadwoodCache(w)).xyr; push(c[i * 3], c[i * 3 + 1], 0, 0, SNAG_R, Math.min(SNAG_R + body, KEEP_MAX), i); }
    else if (f === F.LOG) {
      const d = cachedDeadwood(w, xx, yy, i, dead ||= deadwoodCache(w)), c = d.xyr; // (along the log as drawn: its local x turned by its yaw about the vertical, kept with the spot)
      push(c[i * 3], c[i * 3 + 1], d.axis[i * 2], d.axis[i * 2 + 1], LOG_R, LOG_R + body, i);
    }
  }
  return count;
}
// kind: 0 a trunk or snag (a circle), 1 a log (a capsule along hx, hy), 2 a structure (a box of half sizes hx, hy)
function push(cx, cy, hx, hy, r, keep, i, kind = hx || hy ? 1 : 0) {
  const o = near[count] ||= { cx: 0, cy: 0, hx: 0, hy: 0, r: 0, keep: 0, i: 0, kind: 0 };
  o.cx = cx; o.cy = cy; o.hx = hx; o.hy = hy; o.r = r; o.keep = keep; o.i = i; o.kind = kind; count++;
}
// (keep: half the body and a little, for the drawn body turning a beat behind its heading round a corner)
const BOX_SLACK = 0.03;
const box = (cx, cy, hx, hy, body, i) => push(cx, cy, hx, hy, 0, body + BOX_SLACK, i, 2);
function hasBox(k) { for (let n = 0; n < count; n++) if (near[n].i === -1 - k) return true; return false; }
// Closest point on an obstacle's axis (a box: its outline) to (x, y). Inside a box: the nearest
// point of its outline, and boxInside says so. The point is left in CP[0], CP[1] (no array a call:
// the walkers' hot loops ask this thousands of times a frame).
let boxInside = false; const CP = new Float64Array(2); // (a typed array: a double kept in a plain variable is boxed afresh on every write)
function closest(o, x, y) {
  if (o.kind === 2) {
    const dx = x - o.cx, dy = y - o.cy, ex = o.hx - Math.abs(dx), ey = o.hy - Math.abs(dy);
    boxInside = ex > 0 && ey > 0;
    if (!boxInside) { CP[0] = o.cx + clamp(dx, -o.hx, o.hx); CP[1] = o.cy + clamp(dy, -o.hy, o.hy); return; }
    if (ex < ey) { CP[0] = o.cx + (dx < 0 ? -o.hx : o.hx); CP[1] = y; } else { CP[0] = x; CP[1] = o.cy + (dy < 0 ? -o.hy : o.hy); }
    return;
  }
  if (!o.hx && !o.hy) { CP[0] = o.cx; CP[1] = o.cy; return; }
  const L2 = o.hx * o.hx + o.hy * o.hy, t = clamp(((x - o.cx) * o.hx + (y - o.cy) * o.hy) / L2, -1, 1);
  CP[0] = o.cx + o.hx * t; CP[1] = o.cy + o.hy * t;
}
// Math.hypot costs some fifty square roots, and most wood near a walker is clearly out of touch: a
// squared distance past the limit by a billionth (a million times more than hypot's rounding) settles
// "is it nearer than lim?" the same way hypot would, so hypot runs only where the answer is close
// or the distance itself is used. (past: surely farther than lim; within: surely nearer, lim >= 0)
const FAR = 1 + 1e-9, NEAR = 1 - 1e-9;
export const past = (dx, dy, lim) => dx * dx + dy * dy > lim * lim * FAR;
export const within = (dx, dy, lim) => lim >= 0 && dx * dx + dy * dy < lim * lim * NEAR;
const bodyOf = (w, a) => animalRadius(a, w.catalog) * 0.38; // (half the body's width: animalRadius runs along its length; this world's catalog, not whichever map is active)
// (squeezing through a cramped stand, wood doesn't block it for a while; structures always do)
const wood = a => !(a.squeeze > 0);
// The body seen from above (0025): a capsule along the way it faces, from rump to chest, half its
// width round that line, and an antlered male's rack a disc at the head. A walker is long, so a
// round keep-out the width of its body let it turn its head or rump into a trunk (an elk's
// antlers into a fir, a deer standing half inside one). Reused record, fixed shape.
const body = { half: 0, reach: 0, rack: 0, ux: 1, uy: 0 };
function shape(w, a, def, heading = a.heading ?? 0) {
  const r = animalRadius(a, w.catalog);
  body.half = r * 0.38; body.reach = Math.max(0, r / 0.65 / 2 - body.half); // (animalRadius is 0.65 of the drawn length)
  body.rack = def.sprite.male?.antlers && isMaleVariant(def, a) ? r * 0.3 : 0;
  body.ux = Math.cos(heading); body.uy = Math.sin(heading);
  return body;
}
// How far the body standing at (x, y) is inside obstacle o, and which way to move it out: a
// trunk is tested against the body's line and its rack, a log against the body line only.
const out = { depth: 0, nx: 0, ny: 0 };
function intrusion(o, x, y, b) {
  out.depth = 0;
  if (o.kind === 2) return boxIntrusion(o, x, y, b);
  if (o.kind === 1) {
    // Nearest pair on two segments. Start at their lines' intersection, clamped
    // to the log, then project onto the body and back onto the log. For parallel
    // lines the log midpoint works as the starting point.
    if (past(x - o.cx, y - o.cy, LOG_HALF + b.reach + o.keep)) return out;
    const cross = o.hx * b.uy - o.hy * b.ux;
    const t = Math.abs(cross) < 1e-9 ? 0 : clamp(((x - o.cx) * b.uy - (y - o.cy) * b.ux) / cross, -1, 1);
    const u = clamp((o.cx + o.hx * t - x) * b.ux + (o.cy + o.hy * t - y) * b.uy, -b.reach, b.reach);
    const bx = x + b.ux * u, by = y + b.uy * u;
    closest(o, bx, by);
    const dx = bx - CP[0], dy = by - CP[1];
    if (past(dx, dy, o.keep)) return out;
    const d = Math.hypot(dx, dy);
    if (d < o.keep) set(o.keep - d, dx, dy, d);
    return out;
  }
  const t = clamp((o.cx - x) * b.ux + (o.cy - y) * b.uy, -b.reach, b.reach);
  const bx = x + b.ux * t, by = y + b.uy * t;
  if (!past(bx - o.cx, by - o.cy, o.keep)) { const d = Math.hypot(bx - o.cx, by - o.cy); if (d < o.keep) set(o.keep - d, bx - o.cx, by - o.cy, d); }
  if (b.rack) {
    const hx = x + b.ux * (b.reach + b.half), hy = y + b.uy * (b.reach + b.half);
    const keep = Math.min(o.r + b.rack, Math.max(KEEP_MAX, o.r + b.rack * 0.55)); // (as for the body, in gather)
    if (past(hx - o.cx, hy - o.cy, keep)) return out;
    const dh = Math.hypot(hx - o.cx, hy - o.cy);
    if (dh < keep && keep - dh > out.depth) set(keep - dh, hx - o.cx, hy - o.cy, dh);
  }
  return out;
}
// The body's line against a box: the point of the line nearest the box (alternating between the two,
// both convex, which settles in a few passes), and out along the way from the box's outline to it
// (from inside, out through the nearer side). The rack is a point at the head, as for a trunk.
function boxIntrusion(o, x, y, b) {
  let t = clamp((o.cx - x) * b.ux + (o.cy - y) * b.uy, -b.reach, b.reach), px = x, py = y, qx = 0, qy = 0;
  for (let pass = 0; pass < 3; pass++) {
    px = x + b.ux * t; py = y + b.uy * t;
    closest(o, px, py); qx = CP[0]; qy = CP[1];
    if (boxInside) break;
    const t2 = clamp((qx - x) * b.ux + (qy - y) * b.uy, -b.reach, b.reach);
    if (Math.abs(t2 - t) < 1e-4) break;
    t = t2;
  }
  boxDepth(qx, qy, px, py, o.keep);
  if (b.rack) {
    const hx = x + b.ux * (b.reach + b.half), hy = y + b.uy * (b.reach + b.half), depth = out.depth, nx = out.nx, ny = out.ny;
    closest(o, hx, hy); qx = CP[0]; qy = CP[1];
    boxDepth(qx, qy, hx, hy, b.rack);
    if (out.depth < depth) { out.depth = depth; out.nx = nx; out.ny = ny; }
  }
  return out;
}
function boxDepth(qx, qy, px, py, keep) {
  out.depth = 0;
  if (!boxInside && past(px - qx, py - qy, keep)) return;
  const d = Math.hypot(px - qx, py - qy);
  if (boxInside) { out.depth = keep + d; out.nx = d > 1e-6 ? (qx - px) / d : 0; out.ny = d > 1e-6 ? (qy - py) / d : 0; }
  else if (d < keep) set(keep - d, px - qx, py - qy, d);
}
function set(depth, dx, dy, d) {
  out.depth = depth;
  if (d > 1e-4) { out.nx = dx / d; out.ny = dy / d; } else { out.nx = 0; out.ny = 0; }
}

// A point to walk to that isn't inside a trunk: a rest spot or waypoint chosen by tile is moved
// out to the trunk's edge, so the walker can arrive instead of pressing on it.
export function clearSpot(w, a, def, x, y) {
  if ((x - a.x) ** 2 + (y - a.y) ** 2 > 2.25 || !groundWalker(def, a)) return [x, y]; // (only matters on arrival)
  // (only the body's half width and reach: shape's turn and rack aren't needed here. The same sums as shape's)
  const r = animalRadius(a, w.catalog), half = r * 0.38, reach = Math.max(0, r / 0.65 / 2 - half);
  const n = gather(w, a, def, x, y, half, wood(a));
  if (!n) return [x, y];
  for (let pass = 0; pass < 2; pass++) for (let k = 0; k < n; k++) {
    // (it will stand there facing who knows which way: room for its length too, short of the
    // gap between two trunks, so a spot in a dense stand still exists)
    const o = near[k];
    closest(o, x, y);
    const px = CP[0], py = CP[1];
    if (o.kind === 2 && boxInside) { // (on a blind or a building: out past its nearer side)
      const d = Math.hypot(x - px, y - py);
      const nx = px + (px - x) / (d || 1) * (keep0(o, reach) + 0.01), ny = py + (py - y) / (d || 1) * (keep0(o, reach) + 0.01);
      if (d > 1e-6 && standable(w, a, nx, ny, x, y)) { x = nx; y = ny; }
      continue;
    }
    // (beside a building: room for its whole length, short of half a tile, so a lane one tile wide between two still has a spot)
    const keep = keep0(o, reach);
    if (past(x - px, y - py, keep)) continue;
    const d = Math.hypot(x - px, y - py);
    if (d >= keep) continue;
    const ux = d > 1e-4 ? (x - px) / d : Math.cos(a.id || 0), uy = d > 1e-4 ? (y - py) / d : Math.sin(a.id || 0);
    const nx = px + ux * (keep + 0.01), ny = py + uy * (keep + 0.01);
    if (standable(w, a, nx, ny, x, y)) { x = nx; y = ny; }
  }
  return [x, y];
}

const keep0 = (o, reach) => o.kind === 1 ? o.keep + reach : o.kind === 2 ? Math.max(o.keep, Math.min(o.keep + reach, 0.45)) : Math.max(o.keep, Math.min(o.keep + reach, 0.27));

// Turn a heading aside of any wood ahead within reach: if it points into the cone a trunk (with
// the walker's half-width) fills, swing it to that cone's edge, and on round the next one if that
// edge points into it. It plans both ways round and takes the smaller turn, but keeps to the side
// it's already passing on (a.dodge) unless the other way is clearly shorter, so a trunk straight
// ahead doesn't have it flip from one side to the other step by step. Past the trunk, or changing
// sides, it eases back a little each step (a.dodgeOff) rather than snapping round, while that way is
// clear. Wood behind is ignored.
const SWITCH = 0.35; // (radians the other way round must save before a walker changes sides)
const EASE = 0.1; // (radians a step a dodge eases off by)
export function steerAround(w, a, def, heading, reach) {
  if (!groundWalker(def, a)) { a.dodge = 0; a.dodgeOff = 0; return heading; }
  const n = gather(w, a, def, a.x + Math.cos(heading) * reach * 0.5, a.y + Math.sin(heading) * reach * 0.5, bodyOf(w, a), wood(a));
  let side = 0, out = heading;
  const left = n ? sweep(a, heading, reach, n, 1) : heading;
  if (left !== heading) {
    const right = sweep(a, heading, reach, n, -1), turnL = Math.abs(left - heading), turnR = Math.abs(right - heading);
    side = turnL <= turnR ? 1 : -1;
    if (a.dodge && a.dodge !== side && (a.dodge > 0 ? turnL : turnR) < (side > 0 ? turnL : turnR) + SWITCH) side = a.dodge;
    out = side > 0 ? left : right;
  }
  a.dodge = side;
  const off = out - heading, was = a.dodgeOff || 0;
  if (was && !(off * was > 0 && Math.abs(off) >= Math.abs(was))) {
    const eased = heading + clamp(off, was - EASE, was + EASE);
    if (!n || sweep(a, eased, reach, n, 1) === eased) { a.dodgeOff = eased - heading; return eased; }
  }
  a.dodgeOff = off;
  return out;
}
// Swing heading one way (side +1: anticlockwise) past each trunk it points into, until it's clear.
function sweep(a, heading, reach, n, side) {
  // (the point half the reach ahead, worked out again only when the heading swings: the same numbers)
  const ax = a.x, ay = a.y;
  let lx = ax + Math.cos(heading) * reach * 0.5, ly = ay + Math.sin(heading) * reach * 0.5;
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (let k = 0; k < n; k++) {
      const o = near[k];
      closest(o, lx, ly);
      const dx = CP[0] - ax, dy = CP[1] - ay;
      if (within(dx, dy, o.keep) || past(dx, dy, reach + o.keep)) continue;
      const d = Math.hypot(dx, dy);
      if (d <= o.keep || d > reach + o.keep) continue; // (already touching: the step's resolve slides it round)
      const toward = Math.atan2(dy, dx), half = Math.asin(Math.min(1, (o.keep + 0.02) / d));
      let off = heading - toward;
      off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
      if (Math.abs(off) >= half - 1e-9 || Math.abs(off) > Math.PI / 2) continue;
      heading += side * half - off; moved = true; // (to toward + side × half, without wrapping)
      lx = ax + Math.cos(heading) * reach * 0.5; ly = ay + Math.sin(heading) * reach * 0.5;
    }
    if (!moved) break;
  }
  return heading;
}

// After a step from (fromX, fromY): push the walker out of any wood it has moved into, so it slides
// round the trunk rather than through it. A push into a fence, building or water is refused. An
// animal that keeps losing ground against wood (a cramped stand, a jam with the herd) squeezes
// through for a tile, so wood can slow a walker but never trap it. Elephants trample saplings.
export function resolveStep(wl, a, def, fromX, fromY) {
  const w = wl.game.world;
  const moved = Math.hypot(a.x - fromX, a.y - fromY);
  const solid = wood(a); // (squeezing through: only structures push it out, and none of it counts as ground lost)
  if (!solid) { a.squeeze -= moved; if (def.tramples) trample(w, a, def); }
  if (!groundWalker(def, a)) return;
  if (solid && def.tramples) trample(w, a, def);
  const b = shape(w, a, def), n = gather(w, a, def, a.x, a.y, b.half, solid);
  if (!n) { if (solid) a.woodLost = 0; return; }
  let x = a.x, y = a.y, hit = false;
  for (let pass = 0; pass < 3; pass++) for (let k = 0; k < n; k++) {
    const o = intrusion(near[k], x, y, b);
    if (!(o.depth > 0)) continue;
    hit = true;
    let ux = o.nx, uy = o.ny;
    if (!ux && !uy) { const s = a.id & 1 ? 1 : -1, mx = a.x - fromX, my = a.y - fromY, m = Math.hypot(mx, my) || 1; ux = -my / m * s; uy = mx / m * s; }
    x += ux * o.depth; y += uy * o.depth;
  }
  if (!hit) { if (solid) a.woodLost = Math.max(0, (a.woodLost || 0) - moved); return; }
  if (!standable(w, a, x, y, a.x, a.y)) return;
  if (!solid) { a.x = x; a.y = y; return; }
  const kept = Math.max(0, (x - fromX) * (a.x - fromX) + (y - fromY) * (a.y - fromY)) / (moved || 1);
  a.x = x; a.y = y;
  a.woodLost = (a.woodLost || 0) + Math.max(0, moved - kept);
  if (a.woodLost > BLOCKED) { a.woodLost = 0; a.squeeze = SQUEEZE; }
}

// Would this position, nudged out from (fx, fy), stand on ground the animal can use?
function standable(w, a, x, y, fx, fy) {
  const xx = Math.floor(x), yy = Math.floor(y), x0 = Math.floor(fx), y0 = Math.floor(fy);
  if (xx === x0 && yy === y0) return true;
  const ok = (u, v) => w.inb(u, v) && !w.fire[w.idx(u, v)] && passable(w, w.idx(u, v), a) &&
    isWater(w.terrain[w.idx(u, v)]) === (w.inb(x0, y0) && isWater(w.terrain[w.idx(x0, y0)]));
  return ok(xx, yy) && (xx === x0 || yy === y0 || ok(xx, y0) && ok(x0, yy));
}

// An elephant pushing through a sapling bends or breaks it: once per tree it walks into, the
// same knock a savanna herd's trampling gives (animals.js trample), and a seedling is flattened.
function trample(w, a, def) {
  const x0 = Math.floor(a.x), y0 = Math.floor(a.y), body = bodyOf(w, a);
  for (let yy = y0 - 1; yy <= y0 + 1; yy++) for (let xx = x0 - 1; xx <= x0 + 1; xx++) {
    if (!w.inb(xx, yy)) continue;
    const i = w.idx(xx, yy), tid = w.tree[i];
    if (!tid || w.treeG[i] >= SAPLING || a.trampled === i || isWater(w.terrain[i]) || w.feature[i] === F.FENCE) continue;
    const t = treeTrunk(w, xx, yy, true);
    if (!t || Math.hypot(a.x - t[0], a.y - t[1]) > body + t[2]) continue;
    a.trampled = i;
    if ((w.treeG[i] -= 0.08) <= 0) { w.treeG[i] = 0; removeTree(w, i, 'browse', null, { deadwood: false }); } // (trampled flat)
  }
}

// Is (x, y) inside wood this animal keeps clear of? (for spacing's shoves)
export function inWood(w, a, def, x, y, heading) {
  if (!groundWalker(def, a)) return false;
  const b = shape(w, a, def, heading), n = gather(w, a, def, x, y, b.half, wood(a));
  for (let k = 0; k < n; k++) if (intrusion(near[k], x, y, b).depth > 0.002) return true;
  return false;
}

// Is the body standing at (x, y) inside a structure's footprint or a blind? (the motion sweep, checks)
export function inStructure(w, a, def, x, y, heading) {
  if (!groundWalker(def, a)) return false;
  const b = shape(w, a, def, heading), n = gather(w, a, def, x, y, b.half, false);
  for (let k = 0; k < n; k++) if (intrusion(near[k], x, y, b).depth > 0.005) return true;
  return false;
}

// Standing still, turning on the spot (to drink, to face a rival or a neighbour) can swing a long
// body into a trunk: slide it back out, as a step would (0025). Not counted as ground lost.
export function settleBody(wl, a, def) {
  if (!groundWalker(def, a)) return;
  // (nothing has moved or turned it since it was last settled: nothing to do)
  const key = a.x * 7919 + a.y * 104729 + (a.heading || 0);
  if (a.settleKey === key) return;
  const w = wl.game.world, b = shape(w, a, def), n = gather(w, a, def, a.x, a.y, b.half, wood(a));
  if (!n) { a.settleKey = key; return; }
  // (its body line running right through a trunk's centre, facing it square on as a coati rooting
  // at a tree's foot does, there is no way out from the centre: sideways off its own line, as
  // resolveStep does, the other side if that one can't be stood on. Skipped, it stood in the trunk
  // for good: Chinandega, 2026-11-21)
  for (let s = 0; s < 2; s++) {
    const side = (a.id & 1 ? 1 : -1) * (s ? -1 : 1);
    let x = a.x, y = a.y, hit = false;
    for (let pass = 0; pass < 3; pass++) for (let k = 0; k < n; k++) {
      const o = intrusion(near[k], x, y, b);
      if (!(o.depth > 0.002)) continue;
      const turned = !(o.nx || o.ny), ux = turned ? -b.uy * side : o.nx, uy = turned ? b.ux * side : o.ny;
      hit = true; x += ux * o.depth; y += uy * o.depth;
    }
    if (!hit) break;
    if (standable(w, a, x, y, a.x, a.y)) { a.x = x; a.y = y; return; }
  }
  a.settleKey = key;
}
