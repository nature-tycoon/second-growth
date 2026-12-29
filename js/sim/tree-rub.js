// Rubbing its back on a tree (trait backRub: the PNW black bear). Now and then, most in late spring and early summer,
// a grown bear walks to a rub tree, turns its back to it, stands up against it and scratches, then goes on its way.
// Nothing else changes: the tree, its food and its numbers are as they were (docs/ideas/2026-12-28-bear-rub/design.md).
//
// The errand is a.rub { phase, tree, x, y, h, t }: 'go' (an ordinary walk), then the state 'rub' (animal-states.js):
//   turn  the last step in, and round until its back is to the trunk;
//   rub   standing against it (drawn rising, scratching: render3d/animals/bear-rub.js, rubPose in actors-ground.js);
//   down  back onto all fours before it walks off.
// On all fours its body stays clear of the trunk the whole time, its rump just short of the bark, and it rises over
// its hind paws, so wood and steering need no exception. a.rub isn't saved: a bear loaded mid rub goes back to idle.
import { isWater, LEVEL, lifeAge, DAYS_PER_YEAR, clamp } from '../config.js';
import { hash2 } from '../rng.js';
import { trait } from '../data/animal-kinds.js';
import { adultAnimalScale } from '../render3d/animal-scale.js';
import { RUB_BACK } from '../render3d/animals/bear-rub.js';
import { treeTrunk, inWood } from './ground-obstacles.js';
import { passable } from './animal-terrain.js';
import { dormancySeason } from '../data/animal-dormancy.js';
import { guarded } from './tree-guard.js';
import { turnRate } from './steering.js';
import { simRandom } from './sim-random.js';

const PEAK = [2, 3, 4];             // May to July (month 0 is March)
const EVERY = { peak: 18, other: 45 }; // (days between rubs, on average: about three a year, a year being 120 days)
const RUB = [5, 8];                 // days it stands there: 7-11 s at normal speed
const DOWN = 1.1, TURN_MOST = 5, RETRY = 4; // days: back onto all fours; to get lined up; before it looks again
const REACH = 8, THICK = 0.045, GROWN = 0.6, STEEP = 0.22; // tiles; trunk radius; growth; radians of slope along its body
const angle = (a, b) => { const d = a - b; return d - Math.round(d / (Math.PI * 2)) * Math.PI * 2; };

const next = wl => EVERY[PEAK.includes(wl.game.month) ? 'peak' : 'other'] * (0.6 + 0.8 * simRandom());

// Can it still rub on the tree on tile i? Its trunk [x, y, radius], or null.
function rubTree(w, i) {
  if (!w.tree[i] || !(w.treeG[i] >= GROWN) || w.fire[i] || guarded(w, i)) return null;
  const t = treeTrunk(w, i % w.w, (i / w.w) | 0);
  return t && t[2] >= THICK ? t : null;
}
// Where it stands at that trunk, its back to it, facing out along h: [x, y, h], or null when nowhere is clear and
// level. Tried from the side it comes from round to the far one.
function stance(wl, a, def, [tx, ty, r]) {
  const w = wl.game.world, len = def.sprite.len * adultAnimalScale(def.sprite), d = r + RUB_BACK * len, from = Math.atan2(a.y - ty, a.x - tx);
  for (let k = 0; k < 16; k++) {
    const h = from + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8, x = tx + Math.cos(h) * d, y = ty + Math.sin(h) * d;
    if (!w.inb(Math.floor(x), Math.floor(y))) continue;
    const j = w.idx(Math.floor(x), Math.floor(y));
    if (isWater(w.terrain[j]) || w.struct[j] >= 0 || w.fire[j] || !passable(w, j, a)) continue;
    const at = s => w.heightAt(clamp(x + Math.cos(h) * s, 0, w.w - 0.001), clamp(y + Math.sin(h) * s, 0, w.h - 0.001)) * LEVEL;
    if (Math.abs(Math.atan2(at(len * 0.5) - at(-len * 0.5), len)) > STEEP) continue;
    let clear = true; // (room to turn round in, too)
    for (let q = 0; q < 8 && clear; q++) clear = !inWood(w, a, def, x, y, h + q * Math.PI / 4);
    if (clear) return [x, y, h];
  }
  return null;
}

// At a decision with nothing more pressing (chooseTarget): when it's due, off to its rub tree. True when it has set
// off. Each tree has its own fixed appeal, so a bear comes back to the same few, as real ones do.
export function rubChoose(wl, a, def) {
  if (!trait(def, 'backRub') || a.leaving || a.juvenile || a.mom != null || a.move !== 'ground' || lifeAge(a) < (def.mature || 0) * DAYS_PER_YEAR) return false;
  // (a long wait drawn in the quiet months doesn't run on through the busy ones)
  if (a.rubAfter == null || PEAK.includes(wl.game.month) && a.rubAfter - a.age > EVERY.peak * 1.4) { a.rubAfter = a.age + next(wl) * simRandom(); return false; }
  if (a.age < a.rubAfter || a.alertT > 0 || dormancySeason(wl.game, def)) return false;
  a.rubAfter = a.age + RETRY;
  const w = wl.game.world, cx = Math.floor(a.x), cy = Math.floor(a.y), trees = [];
  for (let y = Math.max(0, cy - REACH); y <= Math.min(w.h - 1, cy + REACH); y++) for (let x = Math.max(0, cx - REACH); x <= Math.min(w.w - 1, cx + REACH); x++) {
    const i = w.idx(x, y);
    if (w.tree[i] && w.treeG[i] >= GROWN) trees.push([hash2(x, y, 731), i]);
  }
  trees.sort((p, q) => q[0] - p[0]);
  for (let k = 0, tries = 0; k < trees.length && k < 24 && tries < 3; k++) {
    const i = trees[k][1], trunk = rubTree(w, i), at = trunk && stance(wl, a, def, trunk);
    if (!at) continue;
    tries++;
    const j = w.idx(Math.floor(at[0]), Math.floor(at[1]));
    if (j === w.idx(cx, cy)) { a.path = null; a.rub = { phase: 'go', tree: i, x: at[0], y: at[1], h: at[2], t: 0 }; begin(a); return true; }
    a.goal = null; a.greet = null; a.forageGoal = null; a.trip = null; // (no other goal left to fire when the walk ends)
    if (!wl.pathTo(a, t => t === j, 900)) continue;
    a.restSpot = [j, at[0], at[1]];
    a.rub = { phase: 'go', tree: i, x: at[0], y: at[1], h: at[2], t: 0 };
    return true;
  }
  return false;
}
function begin(a) { a.rub.phase = 'turn'; a.rub.t = 0; a.state = 'rub'; a.wait = 0; a.run = null; }

// A walk has ended (walkStep, beside the other arrive hooks): at its tree it lines up; anywhere else the errand is off.
export function rubArrive(wl, a) {
  const r = a.rub;
  if (!r) return;
  if (a.state !== 'idle' || r.phase !== 'go' || Math.hypot(a.x - r.x, a.y - r.y) > 1 || !rubTree(wl.game.world, r.tree)) { a.rub = null; return; }
  begin(a);
}

function end(a) { a.rub = null; a.state = 'idle'; a.wait = 0.5 + simRandom(); }
// The state 'rub'.
export function rubUpdate(wl, a, def, sp, dt) {
  const r = a.rub, w = wl.game.world;
  if (!r || r.phase === 'go') { end(a); return; } // (loaded mid rub)
  r.t += dt;
  if (r.phase === 'down') { if (r.t >= DOWN) end(a); return; }
  // (its tree felled, burnt or fenced off, something stirring, or time to den: it comes down)
  const off = !rubTree(w, r.tree) || a.alertT > 0 || dormancySeason(wl.game, def);
  if (r.phase === 'turn') {
    const d = Math.hypot(a.x - r.x, a.y - r.y);
    if (off || r.t > TURN_MOST) { end(a); return; }
    if (d > 0.12) { wl.stepToward(a, r.x, r.y, sp * 0.6); return; }
    const turn = angle(r.h, a.heading ?? 0), most = turnRate(def) * 0.6 * dt, h = (a.heading ?? 0) + clamp(turn, -most, most);
    if (d > 1e-4) wl.stepToward(a, r.x, r.y, sp * 0.15); // (the last few inches, shuffling back as it turns)
    a.heading = h;
    if (Math.abs(turn) > 0.01 || Math.hypot(a.x - r.x, a.y - r.y) > 0.004) return;
    r.phase = 'rub'; r.t = 0; r.T = RUB[0] + (RUB[1] - RUB[0]) * simRandom();
    a.rubAfter = a.age + next(wl);
    return;
  }
  if (off || r.t >= r.T) { r.phase = 'down'; r.t = 0; }
}
