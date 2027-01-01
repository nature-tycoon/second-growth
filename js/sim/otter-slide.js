// Sliding down the bank (trait bankSlide: the PNW river otter). Now and then an otter takes a short run on the level top
// of a bank, flops onto its belly and slides head first into the water; it may climb out and go again, and others near
// it may join in (decision 0087, docs/ideas/2026-12-30-otter-slide/design.md). Drawn by slidePose
// (render3d/animals/otter-slide.js). Nothing else about the animal changes.
//
// The errand is a.slide { phase, x, y, h, run, out, to, v, t, more, led }: 'go' (an ordinary walk to the top), then the state 'slide':
//   turn   the last step in, round to face down the line, and wait until nobody is on it;
//   run    a few quick steps;
//   down   on its belly: over the lip, down the bank and out over the water until it has lost its way.
// Every step goes through stepToward. The next go, its own or one it was drawn into, waits in
// a.slideNext { x, y, h, run, out, more, until } for the next decision. Neither is saved.
import { T, isWater, clamp } from '../config.js';
import { hash2 } from '../rng.js';
import { trait } from '../data/animal-kinds.js';
import { inWood, inStructure, shrubSpot, dryPoint } from './ground-obstacles.js';
import { passable } from './animal-terrain.js';
import { turnRate } from './steering.js';
import { groundY as ground, waterDepth, drawnDepth, refreshDrawnWater } from './drawn-water.js';
import { STONE_TRIES, stonePatch, stoneSpot, stoneSize, midStone, midStoneSize } from '../render3d/bank-stones.js';
import { simRandom } from './sim-random.js';

export const EVERY = 90;                       // days between bouts, on average
const RETRY = 5, KEEP = 6;                     // days: before it looks for a bank again; how long the next go is kept
const REACH = 6, NEAR = 6, JOIN = 0.6;         // tiles it looks for a bank; tiles others are drawn in from, and how often
const AGAIN = 0.65, MOST = 3;                  // the chance of another go, and the most in a bout
const ROOM = 0.45;                             // tiles it stops short of another in the water
const RUNS = [1.6, 1.3, 1.05, 0.9], LIP = 0.5; // tiles from the start to the water; the stretch that must be steep
export const STEEP = Math.tan(8 * Math.PI / 180);
const SHEER = Math.tan(28 * Math.PI / 180);    // steeper than this into flat water is a corner its belly can't bend round
const RISE_MOST = 0.004, DEEP = 0.075;         // scene units: a bump it still slides over; water to glide in
const GLIDE = [0.65, 1.1];                     // tiles out over the water
export const RUN_UP = 0.35, V0 = 0.9, V1 = 1.9; // tiles; tiles a day at the first step and at the flop
export const STOP = 0.45;                      // tiles a day at which it has stopped
const TURN_MOST = 6;                           // days to line up or wait its turn
const angle = d => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;

// Can its body be at (x, y), facing h?
function open(w, a, def, x, y, h) {
  const xi = Math.floor(x), yi = Math.floor(y);
  if (!w.inb(xi, yi)) return false;
  const i = w.idx(xi, yi);
  return !w.fire[i] && passable(w, i, a) && !inWood(w, a, def, x, y, h) && !inStructure(w, a, def, x, y, h);
}
// Would its flanks brush a bush or a bank stone at (x, y)? Both as flora.js and riverbanks.js draw them.
const FLANK = 0.07;
function cluttered(w, x, y, seen) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  for (let yi = y0 - 1; yi <= y0 + 1; yi++) for (let xi = x0 - 1; xi <= x0 + 1; xi++) {
    if (!w.inb(xi, yi)) continue;
    const i = w.idx(xi, yi), near = (p, r) => Math.hypot(p[0] - x, p[1] - y) < r + FLANK;
    const p = w.shrub[i] && w.shrubG[i] > 0.15 ? w.catalog.plants[w.shrub[i]] : null;
    if (p && near(dryPoint(w, xi, yi, ...shrubSpot(xi, yi, p, !!w.tree[i])), 0.34 * (0.32 + 0.6 * w.shrubG[i]) * (p.look.scale ?? 1))) return true;
    if (Math.max(Math.abs(xi + 0.5 - x), Math.abs(yi + 0.5 - y)) > 0.8) continue; // (no stone there reaches it)
    const patch = stonePatch(xi, yi);
    for (let k = 0; k < STONE_TRIES; k++) {
      const q = stoneSpot(xi, yi, k);
      if (near(q, 0.14) && near(q, 1.3 * stoneSize(xi, yi, k, patch, -waterDepth(w, q[0], q[1], seen)) || -1)) return true;
    }
    const mid = w.terrain[i] === T.CREEK && midStone(xi, yi);
    if (mid && near(mid, 1.3 * midStoneSize(xi, yi, waterDepth(w, mid[0], mid[1], seen)) || -1)) return true;
  }
  return false;
}

// The slide through the shore point (ex, ey), going h: { x, y, h, run, out, score }, or null. It falls all the way (`run`
// tiles from its start to the water), steeply over the last stretch, then has `out` tiles of clear water.
export function slideLine(w, a, def, ex, ey, h, seen = new Map()) {
  const c = Math.cos(h), s = Math.sin(h), lip = ground(w, ex - c * LIP, ey - s * LIP) - ground(w, ex, ey);
  if (lip < STEEP * LIP || lip > SHEER * LIP) return null;
  let out = 0;
  for (let r = 0.1; r <= GLIDE[1] + 0.15; r += 0.1) {
    if (!w.inb(Math.floor(ex + c * r), Math.floor(ey + s * r))) break;
    const x = ex + c * r, y = ey + s * r;
    if (!(drawnDepth(w, x, y, seen) > 0) || r > 0.55 && waterDepth(w, x, y, seen) < DEEP || !open(w, a, def, x, y, h) || cluttered(w, x, y, seen)) break;
    out = r - 0.15;
  }
  if (out < GLIDE[0]) return null;
  let run = 0, last = ground(w, ex, ey);
  for (let r = 0.1; r <= RUNS[0] + 1e-6; r += 0.1) {
    const x = ex - c * r, y = ey - s * r;
    if (!w.inb(Math.floor(x), Math.floor(y))) break;
    const z = ground(w, x, y);
    if (z < last - RISE_MOST || drawnDepth(w, x, y, seen) > 0.004 || !open(w, a, def, x, y, h) || cluttered(w, x, y, seen)) break;
    last = z; run = r;
  }
  run = RUNS.find(r => r <= run + 1e-6);
  return run ? { x: ex - c * run, y: ey - s * run, h, run, out: Math.min(out, GLIDE[1]), score: lip / LIP + run * 0.12 } : null;
}
// The best line among the banks near it, tried from the nearest.
export function findSlide(w, a, def) {
  refreshDrawnWater(w);
  const cx = Math.floor(a.x), cy = Math.floor(a.y), shore = [], seen = new Map();
  for (let y = Math.max(1, cy - REACH); y <= Math.min(w.h - 2, cy + REACH); y++) for (let x = Math.max(1, cx - REACH); x <= Math.min(w.w - 2, cx + REACH); x++) {
    const i = w.idx(x, y);
    // (each bank its own fixed appeal, so they come back to the same few, as real ones do)
    if (!isWater(w.terrain[i]) && w.distWater[i] === 1) shore.push([Math.hypot(x + 0.5 - a.x, y + 0.5 - a.y) + 4 * hash2(x, y, 877), x + 0.5, y + 0.5]);
  }
  shore.sort((p, q) => p[0] - q[0]);
  let best = null;
  for (let n = 0; n < shore.length && n < 14; n++) {
    const [, x, y] = shore[n];
    for (let k = 0; k < 16; k++) {
      const h = k * Math.PI / 8, c = Math.cos(h), s = Math.sin(h);
      let e = null;
      for (let r = -0.5; r < 1.8 && e == null; r += 0.04) if (w.inb(Math.floor(x + c * r), Math.floor(y + s * r)) && drawnDepth(w, x + c * r, y + s * r, seen) > 0) e = r;
      if (e == null || e <= -0.5) continue;
      const line = slideLine(w, a, def, x + c * e, y + s * e, h, seen);
      if (line && (!best || line.score > best.score)) best = line;
    }
    if (best && n >= 5) break;
  }
  return best;
}
// Is a line found earlier still good? (the bank dug up, the water gone, a tree grown)
const still = (w, a, def, L) => refreshDrawnWater(w) && slideLine(w, a, def, L.x + Math.cos(L.h) * L.run, L.y + Math.sin(L.h) * L.run, L.h) != null;

const calm = a => !a.leaving && !(a.alertT > 0) && !a.gate && !a.fromFire && a.move === 'semi';

// At a decision (chooseTarget): off to a bank when it's due, or to the one it was sliding on. True when it has set off.
export function slideChoose(wl, a, def) {
  if (!trait(def, 'bankSlide')) return false;
  const next = a.slideNext; a.slideNext = null;
  if (!calm(a)) return false;
  const w = wl.game.world;
  if (next) return a.age < next.until && still(w, a, def, next) && setOff(wl, a, next, next.more, false);
  if (a.juvenile || a.mom != null) return false;
  if (a.slideAfter == null) { a.slideAfter = a.age + EVERY * simRandom(); return false; }
  if (a.age < a.slideAfter) return false;
  a.slideAfter = a.age + RETRY;
  const line = findSlide(w, a, def);
  return !!line && setOff(wl, a, line, goes(), true);
}
function goes() { let n = 0; while (n < MOST - 1 && simRandom() < AGAIN) n++; return n; }

function setOff(wl, a, L, more, led) {
  const w = wl.game.world, j = w.idx(Math.floor(L.x), Math.floor(L.y));
  const errand = { phase: 'go', x: L.x, y: L.y, h: L.h, run: L.run, out: L.out, v: 0, t: 0, more, led };
  a.goal = null; a.greet = null; a.forageGoal = null; a.trip = null; // (no other goal left to fire when the walk ends)
  if (j === w.idx(Math.floor(a.x), Math.floor(a.y))) { a.path = null; a.slide = errand; begin(a); return true; }
  if (!wl.pathTo(a, t => t === j, 500)) return false;
  a.restSpot = [j, L.x, L.y]; a.slide = errand;
  return true;
}
function begin(a) { a.slide.phase = 'turn'; a.slide.t = 0; a.state = 'slide'; a.wait = 0; a.run = null; }

// A walk has ended (walkStep, beside the other arrive hooks): at the top it lines up; anywhere else the errand is off.
export function slideArrive(wl, a) {
  const s = a.slide;
  if (!s) return;
  if (a.state !== 'idle' || s.phase !== 'go' || Math.hypot(a.x - s.x, a.y - s.y) > 1) { a.slide = null; return; }
  begin(a);
}

// How far along the line it can go for the others: up to the nearest animal on it, less a little room; 0 while one is
// still sliding, or in the way of getting into the water at all.
function clearTo(wl, a, s) {
  const c = Math.cos(s.h), d = Math.sin(s.h), all = s.run + s.out;
  let to = all;
  for (const o of wl.agents) {
    if (o === a || o.flying || o.alt > 0.05 || o.move === 'swim' || o.move === 'tree') continue;
    const dx = o.x - s.x, dy = o.y - s.y, u = dx * c + dy * d;
    if (!(u > 0.15 && u < all + ROOM && Math.abs(dx * d - dy * c) < 0.35)) continue;
    if (o.slide?.phase === 'run' || o.slide?.phase === 'down') return 0;
    to = Math.min(to, u - ROOM);
  }
  return to < s.run + 0.4 ? 0 : to;
}
// The first otter down draws in others near it with nothing on.
function invite(wl, a) {
  const s = a.slide;
  for (const o of wl.agents) {
    if (o === a || o.sp !== a.sp || o.slide || o.slideNext || !calm(o) || o.state !== 'idle' && o.state !== 'walk' || o.fishing) continue;
    if (Math.hypot(o.x - a.x, o.y - a.y) > NEAR || simRandom() >= JOIN) continue;
    o.slideNext = { x: s.x, y: s.y, h: s.h, run: s.run, out: s.out, more: simRandom() < 0.4 ? 1 : 0, until: o.age + KEEP };
    o.slideAfter = o.age + EVERY * (0.6 + 0.8 * simRandom());
    if (o.state === 'idle') o.wait = Math.min(o.wait, 0.2 + 0.5 * simRandom());
  }
}

function end(a, again = false) {
  const s = a.slide;
  a.slide = null; a.state = 'idle'; a.path = null; a.wait = 0.4 + 0.5 * simRandom();
  if (again && s.more > 0) a.slideNext = { x: s.x, y: s.y, h: s.h, run: s.run, out: s.out, more: s.more - 1, until: a.age + KEEP };
}
// Its speed s.v (tiles a day) after dt more days: `fall` the slope under it, `left` the tiles left of its line.
export function slideSpeed(s, dt, fall, wet, left, stranded = false) {
  if (s.phase === 'run') s.v = Math.min(V1, s.v + (V1 - V0) / 0.22 * dt);
  else if (wet) { // (it loses its way over just the stretch of clear water it has)
    s.drag ??= Math.max(0.5, (s.v - STOP) / Math.max(0.2, left));
    s.v *= Math.exp(-s.drag * dt);
  } else s.v += ((stranded ? 0 : 1.7 + 3.4 * Math.max(0, fall)) - s.v) * Math.min(1, 5 * dt); // (faster the steeper)
}
// The state 'slide'.
export function slideUpdate(wl, a, def, sp, dt) {
  const s = a.slide, w = wl.game.world;
  if (!s || s.phase === 'go') { end(a); return; } // (loaded mid slide)
  s.t += dt;
  if (s.phase === 'turn') {
    const d = Math.hypot(a.x - s.x, a.y - s.y);
    if (a.alertT > 0 || s.t > TURN_MOST) { end(a); return; }
    if (d > 0.12) { wl.stepToward(a, s.x, s.y, sp * 0.6); return; }
    const turn = angle(s.h - (a.heading ?? 0)), most = turnRate(def) * dt, h = (a.heading ?? 0) + clamp(turn, -most, most);
    if (d > 1e-4) wl.stepToward(a, s.x, s.y, sp * 0.15);
    a.heading = h;
    if (Math.abs(angle(s.h - h)) > 0.01 || Math.hypot(a.x - s.x, a.y - s.y) > 0.02) return;
    const to = clearTo(wl, a, s); if (!to) return; // (they take turns)
    if (!still(w, a, def, s)) { end(a); return; }
    s.phase = 'run'; s.t = 0; s.v = V0; s.to = to; a.heading = s.h;
    if (s.led) { a.slideAfter = a.age + EVERY * (0.6 + 0.8 * simRandom()); invite(wl, a); }
    return;
  }
  const c = Math.cos(s.h), q = Math.sin(s.h), along = (a.x - s.x) * c + (a.y - s.y) * q, all = s.to;
  // (startled on its feet it stops; on its belly it is past stopping. Shoved off its line, it gives up)
  if (s.phase === 'run' && a.alertT > 0 || Math.abs((a.x - s.x) * q - (a.y - s.y) * c) > 0.3) { end(a); return; }
  const wet = drawnDepth(w, a.x, a.y) > 0;
  if (s.phase === 'run' && along >= RUN_UP) { s.phase = 'down'; s.t = 0; }
  // (beyond where the water should be and still dry: it's gone, and there's no slope to carry it)
  slideSpeed(s, dt, (ground(w, a.x, a.y) - ground(w, a.x + c * 0.15, a.y + q * 0.15)) / 0.15, wet, all - along, along > s.run + 0.25);
  const step = s.v * dt, nx = a.x + c * step, ny = a.y + q * step;
  // (a bank raised, a tree or a building put there since: it stops short)
  const blocked = s.phase === 'down' && (!w.inb(Math.floor(nx), Math.floor(ny)) || ground(w, a.x + c * 0.15, a.y + q * 0.15) > Math.max(ground(w, a.x, a.y), ground(w, a.x, a.y) + waterDepth(w, a.x, a.y)) + 0.03);
  if (blocked || s.v < STOP && s.phase === 'down' || along >= all || s.t > 4) { end(a, wet); return; }
  const fromX = a.x, fromY = a.y;
  wl.stepToward(a, s.x + c * (all + 0.4), s.y + q * (all + 0.4), step);
  if (Math.hypot(a.x - fromX, a.y - fromY) < step * 0.3) end(a, wet); // (held up)
}
