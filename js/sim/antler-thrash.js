// Thrashing a young tree or a tall shrub with his antlers (trait antlerThrash: the PNW elk and black-tailed deer).
// In the rut a grown male in hard antler now and then walks up to one, lowers his head, rakes and twists his antlers
// on the stem and goes on his way (decision 0085, docs/ideas/2026-12-29-antler-thrash/design.md).
//
// Harm: the daily roll of herbivory.js rubSapling is as it was, but where it would fray a sapling it now sends him to
// that one (a.fray { i, until }), and the harm is done when his antlers have been at it a moment. Every other thrash
// harms nothing, so there is never more damage than the roll gives, and always to the plant he is seen at.
//
// The errand is a.thrash { phase, i, shrub, x, y, h, t }: 'go' (an ordinary walk), then the state 'thrash':
//   turn  the last step in, and round until he is square to the stem;
//   rake  head down, at it (drawn: render3d/animals/antler-thrash.js, thrashPose in actors-ground.js);
//   up    his head comes up before he walks off.
// He stands with the stem just at the front of his lowered rack, which leaves his body clear of it: wood and steering
// need no exception. Neither field is saved: a stag loaded mid thrash goes back to idle.
import { isWater, LEVEL, clamp } from '../config.js';
import { trait } from '../data/animal-kinds.js';
import { isMaleVariant } from '../data/animals.js';
import { hardAntlers } from '../data/antler-year.js';
import { THRASH_REACH } from '../render3d/animals/antler-thrash.js';
import { animalRadius } from './animal-positioning.js';
import { passable } from './animal-terrain.js';
import { inRut } from './cervid-groups.js';
import { treeTrunk, inWood, shrubSpot, dryPoint } from './ground-obstacles.js';
import { frayable, fraySapling } from './herbivory.js';
import { drinkEvery } from './home-range.js';
import { simRandom } from './sim-random.js';
import { turnRate } from './steering.js';
import { visibleLevel } from './waterline.js';

const EVERY = 13;        // days between thrashes: with sparring, the harem and water first, about one a stag each rut (30 days)
const TIME = [2.4, 3.8]; // days at it: 3.4-5.3 s at normal speed
const UP = 0.6, TURN_MOST = 5, RETRY = 3, BITE = 1; // days: head up again; to get lined up; before he looks again; at it before the bark gives
const REACH = 5, STEEP = 0.18, BUSH = 0.14, BUSH_GROWN = 0.6; // tiles; radians of slope along his body; how far out from a bush's middle his antlers meet it; growth
const angle = d => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;

// The plant on tile i as something to thrash: [x, y, radius], or null. The young trees are those the rut has always
// frayed (herbivory.js); a shrub has to be tall and without thorns (`rubStem` in the plant data), and stand by itself.
export function thrashStem(w, i, shrub) {
  const x = i % w.w, y = (i / w.w) | 0;
  if (w.fire[i] || w.struct[i] >= 0) return null;
  if (!shrub) return frayable(w, i) ? treeTrunk(w, x, y) : null;
  const p = w.catalog.plants[w.shrub[i]];
  if (!p?.rubStem || w.tree[i] || !(w.shrubG[i] >= BUSH_GROWN) || isWater(w.terrain[i])) return null;
  const [sx, sy] = shrubSpot(x, y, p, false), bank = w.distWater[i] <= 2 && visibleLevel(w, x, y) != null;
  return [...(bank ? dryPoint(w, x, y, sx, sy) : [sx, sy]), BUSH];
}
// How far from the stem's middle his own middle stands.
export const thrashReach = (w, a, def, r) => THRASH_REACH[def.sprite.male.antlers] * animalRadius(a, w.catalog) / 0.65 + r;

// Where he stands at it, facing it along h: [x, y, h], or null when nowhere is clear and level. Tried from the side he
// comes from round to the far one.
function stance(wl, a, def, [px, py, r]) {
  const w = wl.game.world, d = thrashReach(w, a, def, r), len = animalRadius(a, w.catalog) / 0.65, from = Math.atan2(a.y - py, a.x - px);
  const ground = (x, y) => w.heightAt(clamp(x, 0, w.w - 0.001), clamp(y, 0, w.h - 0.001)) * LEVEL;
  for (let k = 0; k < 16; k++) {
    const out = from + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8, c = Math.cos(out), s = Math.sin(out), x = px + c * d, y = py + s * d;
    if (!w.inb(Math.floor(x), Math.floor(y))) continue;
    const j = w.idx(Math.floor(x), Math.floor(y));
    if (isWater(w.terrain[j]) || w.struct[j] >= 0 || w.fire[j] || !passable(w, j, a)) continue;
    const foot = ground(px, py), here = ground(x, y);
    if (Math.abs(Math.atan2(foot - here, d)) > STEEP || Math.abs(Math.atan2(here - ground(x + c * len / 2, y + s * len / 2), len / 2)) > STEEP) continue;
    let clear = true; // (room to turn round in, too)
    for (let q = 0; q < 8 && clear; q++) clear = !inWood(w, a, def, x, y, out + Math.PI + q * Math.PI / 4);
    if (clear) return [x, y, angle(out + Math.PI)];
  }
  return null;
}

// At a decision (chooseTarget, before the harem's own): when it's due, off to a plant near him. True when he has set off.
export function thrashChoose(wl, a, def) {
  const g = wl.game, w = g.world;
  if (!trait(def, 'antlerThrash') || !inRut(g) || a.leaving || a.move !== 'ground' || !isMaleVariant(def, a) || !hardAntlers(def, a, g.day)) return false;
  const owed = a.fray && a.fray.until > a.age && frayable(w, a.fray.i) ? a.fray.i : -1;
  if (owed < 0) a.fray = null;
  // (each rut starts afresh, or every stag would be at it on the first day)
  if (a.thrashAfter == null || a.age - a.thrashAfter > 40) a.thrashAfter = a.age + EVERY * simRandom();
  if (owed < 0 && a.age < a.thrashAfter || a.alertT > 0 || a.thirst > drinkEvery(wl, a, def)) return false;
  const cx = Math.floor(a.x), cy = Math.floor(a.y), found = [];
  if (owed >= 0) found.push([0, owed, false]);
  else {
    a.thrashAfter = a.age + RETRY;
    for (let y = Math.max(0, cy - REACH); y <= Math.min(w.h - 1, cy + REACH); y++) for (let x = Math.max(0, cx - REACH); x <= Math.min(w.w - 1, cx + REACH); x++) {
      const i = w.idx(x, y), shrub = !w.tree[i];
      // (a young tree before any shrub, then the nearest, a slim one worth a few steps more)
      if (thrashStem(w, i, shrub)) found.push([(shrub ? 100 : w.treeG[i] * 6) + Math.hypot(x + 0.5 - a.x, y + 0.5 - a.y), i, shrub]);
    }
    found.sort((p, q) => p[0] - q[0]);
  }
  let tries = 0;
  for (const [, i, shrub] of found) {
    if (tries >= 3) break;
    if (wl.agents.some(b => b !== a && b.thrash?.i === i)) continue;
    const stem = thrashStem(w, i, shrub), at = stem && stance(wl, a, def, stem);
    if (!at) continue;
    tries++;
    const j = w.idx(Math.floor(at[0]), Math.floor(at[1])), errand = { phase: 'go', i, shrub, x: at[0], y: at[1], h: at[2], t: 0, harms: i === owed };
    if (j === w.idx(cx, cy)) { a.path = null; a.thrash = errand; begin(a); return true; }
    a.goal = null; a.greet = null; a.forageGoal = null; a.trip = null; // (no other goal left to fire when the walk ends)
    if (!wl.pathTo(a, t => t === j, 500)) continue;
    a.restSpot = [j, at[0], at[1]]; a.thrash = errand;
    return true;
  }
  if (owed >= 0) a.fray = null; // (he can't stand at that one)
  return false;
}
function begin(a) { a.thrash.phase = 'turn'; a.thrash.t = 0; a.state = 'thrash'; a.wait = 0; a.run = null; }

// A walk has ended (walkStep, beside the other arrive hooks): at his plant he lines up; anywhere else the errand is off.
export function thrashArrive(wl, a) {
  const r = a.thrash;
  if (!r) return;
  if (a.state !== 'idle' || r.phase !== 'go' || Math.hypot(a.x - r.x, a.y - r.y) > 1 || !thrashStem(wl.game.world, r.i, r.shrub)) { a.thrash = null; return; }
  begin(a);
}

function end(a) { a.thrash = null; a.state = 'idle'; a.wait = 0.5 + simRandom(); }
// The state 'thrash'.
export function thrashUpdate(wl, a, def, sp, dt) {
  const r = a.thrash, w = wl.game.world;
  if (!r || r.phase === 'go') { end(a); return; } // (loaded mid thrash)
  r.t += dt;
  if (r.phase === 'up') { if (r.t >= UP) end(a); return; }
  const off = !thrashStem(w, r.i, r.shrub) || a.alertT > 0; // (his plant dead, cut, burning or caged, or something stirring)
  if (r.phase === 'turn') {
    if (off || r.t > TURN_MOST) { end(a); return; }
    if (Math.hypot(a.x - r.x, a.y - r.y) > 0.12) { wl.stepToward(a, r.x, r.y, sp * 0.6); return; }
    const turn = angle(r.h - (a.heading ?? 0)), most = turnRate(def) * 0.6 * dt, h = (a.heading ?? 0) + clamp(turn, -most, most);
    if (Math.hypot(a.x - r.x, a.y - r.y) > 1e-4) wl.stepToward(a, r.x, r.y, sp * 0.15); // (the last few inches, shuffling as he turns)
    a.heading = h;
    if (Math.abs(turn) > 0.01 || Math.hypot(a.x - r.x, a.y - r.y) > 0.004) return;
    r.phase = 'rake'; r.t = 0; r.T = TIME[0] + (TIME[1] - TIME[0]) * simRandom();
    a.thrashAfter = a.age + EVERY * (0.6 + 0.8 * simRandom());
    return;
  }
  if (r.harms && r.t >= BITE && !off) { r.harms = false; a.fray = null; fraySapling(wl.game, r.i); }
  if (off || r.t >= r.T) { r.phase = 'up'; r.t = 0; }
}
