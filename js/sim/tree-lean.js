// Leaning trees (s5 of the 2026-11-27 idea batch, decision 0028 §4). w.lean[i] is the lean of the
// living tree on tile i, one byte: the high four bits the direction its top leans (16 steps round,
// step k toward (cos, sin) of k·22.5° in tile x, y), the low four the tilt in 2° steps. 0 is upright.
//   - a growth lean (1–3: 2–6°): a tree on a steep slope grows leaning a little downslope, and one at
//     a forest edge a little toward the open side, where the light is. Set when the tree starts
//     (World.setPlant) from the ground and its neighbours then, and kept for its life; most trees
//     stay upright. Deterministic per tile (hash2), so it draws nothing from game.rng.
//   - a storm lean (STORM_LEAN and up: 12–26°): a windstorm partly lifted the root plate
//     (sim/disturbance.js). The tree lives on, but dies sooner (LEAN_HAZARD in plants.js).
// w.fall[i] belongs to the deadwood on tile i: 0, or 1 + the direction it fell in a storm. On a snag
// it is a snapped stub (its top lies downwind), on a log the way the log lies.
// Drawing tilts the tree's trunk and crown about its foot (flora.js through leanPose; the far
// impostor cards follow the instance matrix); climbers follow through the tilted canopy sites, and
// the crown estimate primates cross by (canopy-links.js crownOf) and vines on the tree through leanShift.
import { LEVEL, clamp } from '../config.js';
import { hash2 } from '../rng.js';

export const STORM_LEAN = 6; // (tilt steps: 12°)
const STEP = 2 * Math.PI / 180, DIRS = 16;
const N8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

export const leanByte = (dir, tilt) => (((dir % DIRS) + DIRS) % DIRS) << 4 | clamp(tilt, 0, 15);
export const leanDir = v => (v >> 4) * 2 * Math.PI / DIRS;
export const leanTilt = v => (v & 15) * STEP;
export const stormLeaned = (w, i) => (w.lean[i] & 15) >= STORM_LEAN;
// the nearest of the 16 directions to an angle
export const dirStep = a => Math.round(a / (2 * Math.PI) * DIRS) & (DIRS - 1);

// The growth lean for a tree starting on tile i: a byte as above, mostly 0.
//   slope: the ground's fall across the tile in drawn units (as logSpot reads it), from 0.12 a tile
//   (about 7°: the farm's own 2–6% grades and gentle foothills grow straight) to full at 0.37 (20°);
//   edge: the unit directions to the neighbours without a grown tree, summed and over 8, so a tree
//   with forest on one side leans to the other; only with a stand behind it (3+ grown neighbours),
//   so one alone in a field or in a row doesn't.
// Under 0.3 of the two together the tree stands straight; past it the tilt rises to 6° with a
// per-tile spread, and a third of trees stand straight anyway.
export function growthLean(w, i) {
  const p = w.catalog.plants[w.tree[i]];
  if (!p || p.aquatic || w.catalog.definition.look?.underwater) return 0; // (corals, mangroves' water roots, the reef: 0028 keeps them as they were)
  const x = i % w.w, y = (i / w.w) | 0;
  const hx = (w.tileH(Math.min(w.w - 1, x + 1), y) - w.tileH(Math.max(0, x - 1), y)) * LEVEL / 2;
  const hz = (w.tileH(x, Math.min(w.h - 1, y + 1)) - w.tileH(x, Math.max(0, y - 1))) * LEVEL / 2;
  const sl = Math.hypot(hx, hz), steep = clamp((sl - 0.12) / 0.25, 0, 1);
  let vx = sl ? -hx / sl * steep : 0, vz = sl ? -hz / sl * steep : 0;
  let ex = 0, ez = 0, stand = 0;
  for (const [dx, dy] of N8) {
    const xx = x + dx, yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= w.w || yy >= w.h) continue;
    const j = yy * w.w + xx;
    if (w.tree[j] && w.treeG[j] > 0.5) { stand++; continue; }
    const d = Math.hypot(dx, dy); ex += dx / d; ez += dy / d;
  }
  // (an edge needs a stand behind it, three grown trees or more: a few trees in a field or a row
  // have light all round and grow straight)
  if (stand >= 3) { vx += ex / 8 * 2; vz += ez / 8 * 2; } // (a straight edge, three open neighbours, counts 0.6)
  const m = Math.hypot(vx, vz);
  if (m < 0.3 || hash2(x, y, 62) < 0.33) return 0;
  const tilt = Math.round(clamp((m - 0.3) / 0.7, 0, 1) * 2 * (0.5 + hash2(x, y, 61)) + 0.5); // (1–3)
  return tilt ? leanByte(dirStep(Math.atan2(vz, vx) + (hash2(x, y, 63) - 0.5) * 0.6), Math.min(3, tilt)) : 0;
}

// Every tree's growth lean, from the land as it stands: after a map is laid out, and for a save
// from before leans (storm leans aren't known then, so none).
export function assignGrowthLeans(w) {
  for (let i = 0; i < w.n; i++) w.lean[i] = w.tree[i] ? growthLean(w, i) : 0;
}

// How flora.js turns the tree on tile i: Euler XYZ angles [x, y, z] as plant-pools and CanopySite
// compose them. Upright: [0, rot, 0], its own yaw. Leaning toward θ by φ: the yaw first, then the
// tilt about the level axis across θ, so the top goes to (cos θ, sin θ)·sin φ and each leaning tree
// still shows its own side (a storm leans a patch all one way).
export function leanPose(w, i, rot) {
  const v = i >= 0 ? w.lean[i] : 0;
  if (!(v & 15)) return [0, rot, 0];
  const t = leanDir(v), f = leanTilt(v), c = Math.cos(f), s = Math.sin(f), a = Math.sin(t), b = -Math.cos(t);
  // the tilt (Rodrigues about k = (a, 0, b)) times the yaw about y; only the entries the XYZ
  // extraction reads
  const r11 = c + (1 - c) * a * a, r12 = -s * b, r13 = (1 - c) * a * b, r21 = s * b, r23 = -s * a;
  const r31 = (1 - c) * a * b, r33 = c + (1 - c) * b * b, cr = Math.cos(rot), sr = Math.sin(rot);
  const m11 = r11 * cr - r13 * sr, m13 = r11 * sr + r13 * cr, m23 = r21 * sr + r23 * cr, m33 = r31 * sr + r33 * cr;
  return [Math.atan2(-m23, m33), Math.asin(clamp(m13, -1, 1)), Math.atan2(-r12, m11)];
}

// Where the tree's axis is at height h above its foot, from straight above the foot: [dx, dz].
export function leanShift(w, i, h) {
  const v = w.lean[i];
  if (!(v & 15) || !w.tree[i]) return ZERO;
  const t = Math.tan(leanTilt(v)) * h, a = leanDir(v);
  return [Math.cos(a) * t, Math.sin(a) * t];
}
const ZERO = Object.freeze([0, 0]);
