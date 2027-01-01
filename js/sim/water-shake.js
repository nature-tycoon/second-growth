// Shaking off water (trait shakesWater: the PNW black bear, coyote, river otter and raccoon). After a swim or a deep
// wade it steps out onto the bank, stops, shakes from head to tail and goes on to where it was going. A pause in what
// it was doing, not an errand: its path is kept, and nothing else about it changes. Draws no random numbers.
// Design: docs/ideas/2026-12-29-water-shake/design.md. Drawn by shakePose (render3d/animals/water-shake.js).
import { LEVEL, isWater, clamp } from '../config.js';
import { trait } from '../data/animal-kinds.js';
import { PLANT, SHAKE, AFTER } from '../data/water-shake.js';
import { adultAnimalScale } from '../render3d/animal-scale.js';
import { visibleLevel, groundAt, wetTest } from './waterline.js';
import { drawnDepth } from './drawn-water.js';
import { inWood } from './ground-obstacles.js';
import { passable } from './animal-terrain.js';

export const DEEP = 0.6;           // how much of its belly's height the water must cover
export const SOAK = 0.2;           // days in water that deep before it is wet enough
export const DRIP = 2;             // days after leaving it that it may still shake; then it has dried
export const EVERY = 6;            // days between shakes, at least
const STEP_MOST = 2;               // days to take the last steps up out of the water
const STEEP = 0.3;                 // radians of slope along its body

const bodyLength = def => def.sprite.len * adultAnimalScale(def.sprite); // (tiles)

// The drawn water's depth where it stands, in its own body lengths (0 or less: dry ground).
export function waterDepth(w, a, def) {
  const x = Math.floor(a.x), y = Math.floor(a.y);
  if (!w.inb(x, y)) return 0;
  const i = w.idx(x, y);
  if (!isWater(w.terrain[i]) && w.distWater[i] > 2) return 0;
  const L = visibleLevel(w, x, y);
  return L == null ? 0 : (L - groundAt(w, a.x, a.y)) * LEVEL / bodyLength(def);
}

// Nose, middle and rump on dry, fairly level ground, clear of trunks, were it `on` tiles further forward.
function goodSpot(w, a, def, on = 0) {
  const r = bodyLength(def) * 0.6, hx = Math.cos(a.heading ?? 0) * r, hy = Math.sin(a.heading ?? 0) * r, wet = wetTest(w, 0.03);
  const ax = a.x + hx / r * on, ay = a.y + hy / r * on;
  for (const s of [-1, 0, 1]) {
    const x = ax + hx * s, y = ay + hy * s;
    if (!w.inb(Math.floor(x), Math.floor(y)) || wet(x, y)) return false;
  }
  const at = s => w.heightAt(clamp(ax + hx * s, 0, w.w - 0.001), clamp(ay + hy * s, 0, w.h - 0.001)) * LEVEL;
  return Math.abs(Math.atan2(at(1) - at(-1), 2 * r)) < STEEP && !inWood(w, a, def, ax, ay) && passable(w, w.idx(Math.floor(ax), Math.floor(ay)), a);
}

// Nothing more pressing: walking somewhere at an ordinary pace, or standing about.
const calm = a => !a.leaving && !(a.alertT > 0) && !a.gate && !a.run && !a.dash && !(a.drinkT > 0) && !a.restPose && a.waitFam?.on == null && !a.slide && !a.slideNext && // (sliding again: it shakes after the last, 0087)
  (a.state === 'walk' && a.path?.length > 0 || a.state === 'idle' && a.socialWith == null && !(a.greetT > 0));

// Every step, before its state's own (Wildlife.update): how wet it is, and whether to stop and shake now.
export function waterShake(wl, a, def, dt) {
  if (!trait(def, 'shakesWater')) return;
  if (a.shake && a.state !== 'shake') a.shake = null; // (startled, or sent elsewhere: over at once)
  if (a.state === 'shake') return;
  const w = wl.game.world;
  if (waterDepth(w, a, def) > trait(def, 'shakesWater') * DEEP && drawnDepth(w, a.x, a.y) > 0) { // (not one drinking on the bare mud between the simulated waterline and the drawn one)
    a.soak = Math.min(SOAK, (a.soak || 0) + dt); a.wetAt = a.age; return; }
  if (!a.soak) return;
  if (a.age - a.wetAt > DRIP) { a.soak = 0; return; }
  if (a.soak < SOAK - 1e-6 || a.age < (a.shakeAfter ?? 0) || !calm(a)) return;
  // (one that has stopped at the lip, its tail still in the water, takes the last steps up first; a walker gets there anyway)
  const len = bodyLength(def), on = (a.state === 'idle' ? [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5] : [0]).find(k => goodSpot(w, a, def, k * len));
  if (on == null) return;
  a.soak = 0; a.shakeAfter = a.age + EVERY;
  a.shake = { t: 0, to: on ? [a.x + Math.cos(a.heading ?? 0) * on * len, a.y + Math.sin(a.heading ?? 0) * on * len] : null, late: 0 }; a.state = 'shake';
}

// The state 'shake'. Afterwards it walks on along the path it had, or stands as it did.
export function shakeUpdate(wl, a, def, sp, dt) {
  const s = a.shake; // (none: loaded mid shake)
  if (s?.to && !(a.alertT > 0) && (s.late += dt) < STEP_MOST) { if (wl.stepToward(a, ...s.to, sp * 0.6)) s.to = null; return; }
  if (s?.to) { a.shake = null; a.state = 'idle'; return; } // (something in the way)
  if (s && !(a.alertT > 0) && (s.t += dt) < PLANT + SHAKE + AFTER && waterDepth(wl.game.world, a, def) <= 0) return;
  a.shake = null;
  a.state = a.path?.length ? 'walk' : 'idle';
}
