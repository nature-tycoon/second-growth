// How a bird hunts on the wing (style `stoop`, decision 0026): approach, wheel over the prey, one
// committed glide down onto it, and out again, or off to a perch once it lets the prey go. Like a hunter on
// the ground it keeps a speed and a line of its own (H.v, H.line), changed only by flightStep, so it
// never sets off, turns or stops in one step. (Until 2026-12-25 each phase set its own pace and faced its new
// goal at once: an owl that missed turned 145 degrees and lost two thirds of its speed in a frame.)
import { clamp } from '../config.js';
import { trait } from '../data/animal-kinds.js';
import { simRandom } from './sim-random.js';
import { canLand } from './animal-terrain.js';
import { nearby, perchTile, birdProfile } from './bird-behavior.js';
import { alarm, letGo, giveUp } from './animal-life.js';

// Per day: how many of its usual speeds it gains (it brakes twice as fast), how far it turns, and how
// much of a dive it can fall (so a dive takes at least 1 / FALL days, about 0.7 s at normal speed).
const ACCEL = 7, TURN = 6, FALL = 2, CLIMB = 3;
const RING = 2.8;       // (tiles from the prey it wheels at: room for a slanting dive)
const ALIGNED = 0.45;   // (radians off its line it still commits to a dive)
const WARN = 0.25;      // (days before the strike that the prey notices the dive)
const HOVER_T = 0.3;    // (how long before the drop a hoverer hangs still: about a third of its circling)
const wrap = d => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;

// One step of steady flight toward a point. M keeps the speed `v` (multiples of its usual pace) and
// the `line` it flies along. It slows for a turn too tight to make at speed, so it can't end up
// circling a point inside its turning circle. Returns how far it still is from the point.
export function flightStep(wl, a, M, tx, ty, want, sp, t) {
  const w = wl.game.world;
  tx = clamp(tx, 0.2, w.w - 0.2); ty = clamp(ty, 0.2, w.h - 0.2);
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
  if (!(t > 0)) return d;
  const aim = d > 1e-3 ? Math.atan2(dy, dx) : M.line ?? a.heading ?? 0;
  M.line ??= a.heading ?? aim; M.v ??= Math.min(want, 0.75);
  const err = wrap(aim - M.line), sharp = Math.abs(err) > Math.PI / 2 ? 1 : Math.abs(Math.sin(err));
  if (sharp > 0.05) want = Math.min(want, Math.max(0.4, TURN * d / (2 * sharp) / (sp / t)));
  // (running out of map, it slows and turns the tighter)
  const l0 = 0.2 + M.v * sp / t * 0.12, ex = a.x + Math.cos(M.line) * l0, ey = a.y + Math.sin(M.line) * l0;
  const edge = ex < 0.1 || ey < 0.1 || ex > w.w - 0.1 || ey > w.h - 0.1, turn = TURN * t * (edge ? 1.5 : 1);
  if (edge) want = Math.min(want, Math.abs(err) > 0.8 ? 0.15 : 0.5);
  const rate = ACCEL * t;
  M.v += clamp(want - M.v, -2 * rate, rate);
  M.line = wrap(M.line + clamp(err, -turn, turn));
  const step = sp * M.v;
  if (step >= d && Math.abs(err) < Math.max(0.25, TURN * t)) { M.line = aim; M.v = d / sp; wl.stepToward(a, tx, ty, d); }
  else if (step > 0) {
    const l = Math.max(step, 0.6);
    wl.stepToward(a, clamp(a.x + Math.cos(M.line) * l, 0.02, w.w - 0.02), clamp(a.y + Math.sin(M.line) * l, 0.02, w.h - 0.02), step);
  }
  a.heading = M.line;
  return Math.hypot(tx - a.x, ty - a.y);
}
// Coming in to land it slows over the last tile or so.
export const landingPace = (want, d) => Math.min(want, 0.25 + d * 0.8);

function startDive(a, H, def, d) {
  H.phase = 'rush'; H.d0 = d; H.hover = false; H.warned = false; H.fall = 0;
  // long enough to close the gap on prey running at just over half its speed
  H.t = Math.max(1.2, d / (def.speed * SPRINT * 0.45) * 1.6);
  a.huntTime = Math.max(a.huntTime, H.t + 1); // (it isn't called off half way down)
}
const SPRINT = 2.8;

// One step of a hunt on the wing. True when it strikes its prey (the caller rolls the catch).
export function swoopStep(wl, a, def, b, S, H, t, sp) {
  const d = Math.hypot(a.x - b.x, a.y - b.y), off = () => Math.abs(wrap(Math.atan2(b.y - a.y, b.x - a.x) - H.line));
  H.line ??= a.heading ?? Math.atan2(b.y - a.y, b.x - a.x);
  H.v ??= H.perch ? 0.2 : 1;
  const go = (x, y, want) => { const left = flightStep(wl, a, H, x, y, want, sp, t); a.run = Math.max(0.6, H.v); return left; };
  const quit = () => { letGo(wl, a, def, b, sp); if (H.phase === 'leave') leaveStep(wl, a, def, sp, t); return false; };
  if (H.phase === 'approach') {
    // an approach the prey is drawing away from is given up early, not followed for days
    if (H.best == null || d < H.best - 0.3) { H.best = d; H.since = 0; }
    else if ((H.since = (H.since || 0) + t) > 1.2) return quit();
    if (d < S.rush + 1.4) {
      // (from a perch it drops straight on, once it is facing it)
      if (H.perch && off() < ALIGNED) startDive(a, H, def, d);
      else if (!H.perch || d < 1.5) { H.phase = 'circle'; H.t = 0.2 + simRandom() * 0.6; }
    }
    if (H.phase === 'approach') { go(b.x, b.y, S.approach); return false; }
  }
  if (H.phase === 'climb') {
    // past a miss: on along its line, trading its speed for height, before it wheels again
    a.stoop = Math.max(0, a.stoop - t * CLIMB);
    const w = wl.game.world, x = a.x + Math.cos(H.line) * 3, y = a.y + Math.sin(H.line) * 3;
    go(clamp(x, 2, w.w - 2), clamp(y, 2, w.h - 2), 1.3);
    if (a.stoop <= 0) { H.phase = 'circle'; H.dir = null; H.t = simRandom() * 0.3; }
    return false;
  }
  if (H.phase === 'circle') {
    // wheel over the prey, turn in to it, then fold and drop
    // (a hoverer, a buzzard, stops wheeling for its last moments and hangs on beating wings where it
    // is, turned to its prey, then drops)
    H.t -= t;
    H.hover = !!trait(def, 'hovers') && H.t < HOVER_T;
    if (H.t <= 0 && (off() < ALIGNED || H.t < -1.5)) startDive(a, H, def, d);
    else if (H.hover) { go(b.x, b.y, 0.05); return false; }
    else if (H.t <= 0) { go(b.x, b.y, 1.1); return false; }
    else {
      // (the ring kept on the map, as a soar's is)
      const w = wl.game.world, m = RING + 1, cx = clamp(b.x, m, w.w - m), cy = clamp(b.y, m, w.h - m), at = Math.atan2(a.y - cy, a.x - cx);
      H.dir ??= Math.sin(H.line - at) >= 0 ? 1 : -1; // (round the way it is already heading)
      go(cx + Math.cos(at + H.dir * 0.6) * RING, cy + Math.sin(at + H.dir * 0.6) * RING, 1.15);
      return false;
    }
  }
  // The dive: a.stoop, how far down it is, runs from 0 to 1 as it closes, no faster than it can fall,
  // and it only comes down. It holds back so as not to arrive over its prey still high up, and brakes
  // into the strike, keeping pace with prey that runs.
  H.t -= t;
  const gap = Math.max(0, d - 0.3), pace = sp / t, runs = Math.hypot(H.vx, H.vy) / pace;
  const fallen = a.stoop || 0;
  const fall = clamp((1 - gap / Math.max(0.3, H.d0 - 0.3) - fallen) / t, 0, FALL);
  H.fall = (H.fall || 0) + clamp(fall - (H.fall || 0), -FALL * 8 * t, FALL * 8 * t); // (gathering and easing, not at once)
  a.stoop = Math.min(1, fallen + t * Math.max(H.fall, gap > 0 ? 0 : FALL * 0.4));
  const time = (1 - a.stoop) / FALL;
  const closing = Math.min(0.7 + d * 1.2, time > 0 ? gap / time / pace : Infinity);
  if (!H.warned && gap / Math.max(1, H.v * pace) < WARN) { H.warned = true; if (!a.assist) alarm(wl, a, def, b, H.t); }
  if (H.t <= 0) return quit();
  const left = go(b.x, b.y, clamp(runs + closing, 0.35, SPRINT));
  return a.stoop >= 1 && left < (runs > 0.2 ? 0.5 : 0.3);
}

// Letting its prey go, it climbs away and flies to a perch near by (or a spot to land), where
// the hunt ends. False when there is nowhere, or it is already down.
export function breakOff(wl, a, def) {
  const H = a.hunt, w = wl.game.world;
  if (!H || !a.flying) return false;
  const lands = j => canLand(w, j, def) && !w.fire[j];
  let j = birdProfile(def, wl.game.catalog).perch ? nearby(wl, a, j => perchTile(w, j) && lands(j), 9, 2) : -1;
  if (j < 0) j = nearby(wl, a, lands, 9, 2);
  if (j < 0) return false;
  H.phase = 'leave'; H.hover = false; H.to = [j % w.w + 0.5, (j / w.w | 0) + 0.5]; H.t = 6;
  a.target = null;
  return true;
}
export function leaveStep(wl, a, def, sp, t) {
  const H = a.hunt, [x, y] = H.to, w = wl.game.world;
  a.stoop = Math.max(0, (a.stoop || 0) - t * CLIMB);
  const left = flightStep(wl, a, H, x, y, landingPace(1, Math.hypot(x - a.x, y - a.y)), sp, t);
  a.run = Math.max(0.6, H.v);
  if (left < 0.1 || (H.t -= t) <= 0) giveUp(wl, a);
}
