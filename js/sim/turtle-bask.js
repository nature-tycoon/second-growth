// Basking on a log (trait basks: the PNW western pond turtle, decision 0088). In sunny weather it swims to a log in or
// beside the water, climbs on, lies along it, and in its own time slips off again; something big coming close clears
// the log, the nearest first. Nothing else changes: no food, birth or death. Design: docs/ideas/2026-12-30-turtle-bask.
//
// The errand is a.bask { phase, log, u, dir, side, t, T, at, ... }: 'go' (an ordinary swim to the foot of the log), then
// the state 'bask' (animal-states.js):
//   line    the last strokes in, and round to face the log;
//   climb   up its side and round to lie along it (from, turn, to: a curve, headed along it);
//   rest    lying there, T days;
//   slip    off the side, head first (scared: quick);
//   dash    off a log on the bank: over the last of the ground to the water;
//   under   frightened: away low in the water, for a while.
// Its height is never kept here: drawing works it out from where it is on the log (render3d/actors-bask.js).
// a.bask isn't saved: one loaded mid bask is in the water beside its log, idle. a.baskAfter is.
import { F, LEVEL, isWater, clamp } from '../config.js';
import { trait } from '../data/animal-kinds.js';
import { dormancySeason } from '../data/animal-dormancy.js';
import { CLIMB, SLIP, SLIP_CALM, logTop, onLog, offLog } from '../data/bask.js';
import { swimDepth, visibleLevel } from './waterline.js';
import { logPose } from './ground-obstacles.js';
import { simRandom } from './sim-random.js';

const REST = [10, 22], AGAIN = [4, 8], AFRAID = [6, 14], RETRY = 4; // days: a bout; between bouts; after a fright; after finding no log
const PLACES = [-0.3, -0.1, 0.1, 0.3], ROOM = 0.15;      // along the log (tiles from its middle), and the least between two turtles
const NEAR = 8, WAY = 240;                               // tiles: how far it goes for a log; and how much water it searches for the way
const FOOT = 0.25, CLEAR = 0.03;                         // tiles off the log's axis where it climbs from; how far its top must stand clear
const ASHORE = 2.5;                                      // tiles: the most it walks between a log and the water
const FLOAT = 0.14;                                      // water to float in (height levels)
const WARY = 3.5, PEOPLE = 3, BIG = 22;                  // tiles: from animals and from visitors; body length of the smallest land mammal it minds (a raccoon)
const BEAT = 0.4;                                        // days between one turtle going and the next
const UNDER = [1.5, 3], TURN_MOST = 3, SHOWER = 1.2;       // days: away under water; to get lined up; of rain before it goes in
const SWIM = 2.2, ROUND = 3;                             // how many times its walking pace it swims to a log; radians a day it turns to face it

const between = r => r[0] + (r[1] - r[0]) * simRandom();
const dist = (a, x, y) => Math.hypot(a.x - x, a.y - y);
const smooth = t => t * t * (3 - 2 * t);
const onIt = a => a.state === 'bask' && (a.bask?.phase === 'climb' || a.bask?.phase === 'rest' || a.bask?.phase === 'slip');

// Which species bask, and which they mind (by species index). Both empty on most maps.
function kinds(wl) {
  const c = wl.game.catalog;
  if (wl.baskKinds?.catalog !== c) {
    const basks = new Set(), mind = new Set();
    for (const d of c.animals) if (trait(d, 'basks')) basks.add(d.index);
    if (basks.size) for (const d of c.animals) if (d.move === 'ground' && d.group === 'Mammals' && (d.sprite.len || d.sprite.size || 0) >= BIG) mind.add(d.index);
    wl.baskKinds = { catalog: c, basks, mind };
  }
  return wl.baskKinds;
}

// Fit to lie out in: no snow lying, not its winter, and by day (the drawn sun, game.todU: 0 dawn, 0.86 sunset; unset
// with the day cycle off, or headless). It climbs out only under a clear sky, but the weather here turns every one to
// four days (seconds, at normal speed): up already, it stays through cloud and a passing shower (SHOWER).
const daylight = (game, def) => !(game.snow > 0.15) && !dormancySeason(game, def) && (game.todU == null || game.todU > 0.04 && game.todU < 0.8);
const wet = game => game.weather === 'rain' || game.weather === 'snow';
export const baskWeather = (game, def) => game.weather === 'clear' && daylight(game, def);

// The log on tile j as drawn, if a turtle can lie on it: its top clear of the water, nothing growing through it.
function logAt(w, j) {
  if (w.feature[j] !== F.LOG || w.fire[j]) return null;
  const x = j % w.w, y = j / w.w | 0, L = w.distWater[j] <= 2 ? visibleLevel(w, x, y) : null;
  const at = logPose(w, x, y, j);
  return L != null && at.y + logTop(0, 0) * at.tall < L * LEVEL + CLEAR ? null : at;
}
const open = (w, j) => !w.tree[j] && !(w.shrub[j] && w.shrubG[j] > 0.35) && w.nbCanopy[j] < 0.75;
const floats = (w, x, y) => w.inb(Math.floor(x), Math.floor(y)) && swimDepth(w, x, y) >= FLOAT;
// Ground the log's top stands well clear of, so it can climb from it (or lie with nothing cutting into it).
const below = (w, at, x, y, by) => w.inb(Math.floor(x), Math.floor(y)) && w.heightAt(x, y) * LEVEL < at.y + logTop(0, 0) * at.tall - by;
// The nearest water to float in from this side of the log at u, straight out or slantwise: [x, y, how far], or null. (A
// log on a bank fell downhill, so it lies end on to the water; and in late summer a pond draws back from its edge.)
const ASLANT = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.5, -1.5];
function waterOff(w, at, u, side) {
  for (let r = 0; r <= ASHORE; r += 0.1) for (const q of ASLANT) {
    const [x, y] = offLog(at, u + r * Math.sin(q), side * (FOOT + r * Math.cos(q)));
    if (floats(w, x, y)) return [x, y, FOOT + r];
    if (!r) break;
  }
  return null;
}

// Something it won't stay out for near (x, y), or null. (r: extra tiles)
function danger(wl, x, y, r = 0) {
  const { mind } = kinds(wl), w = wl.game.world;
  let near = null, best = 1;
  for (const o of wl.agents) {
    if (!mind.has(o.sp) || o.juvenile || o.state === 'dormant') continue;
    const d = dist(o, x, y) / (1 - (o.hunt?.hide || 0)) / (WARY + r); // (a stalker in cover is made out only closer)
    if (d < best) { best = d; near = o; }
  }
  for (const v of wl.game.visitors?.agents || []) {
    const d = dist(v, x, y) / (PEOPLE + r);
    if (d < best && w.feature[w.idx(Math.floor(v.x), Math.floor(v.y))] !== F.BLIND) { best = d; near = v; }
  }
  return near;
}

// A place on the log on tile j: which of PLACES, which way along and from which side to climb; the one furthest from the
// turtles already there. null when it is full or can't be reached from water.
function placeOn(wl, a, j, at) {
  const w = wl.game.world, there = [];
  for (const o of wl.agents) if (o !== a && o.bask?.log === j && o.bask.phase !== 'dash' && o.bask.phase !== 'under') there.push(o.bask.u);
  if (there.length >= PLACES.length) return null;
  let best = null, most = -Infinity;
  for (const u of PLACES) {
    const room = Math.min(0.6, ...there.map(t => Math.abs(t - u)));
    if (room < ROOM) continue;
    for (const side of [-1, 1]) {
      const water = waterOff(w, at, u, side);
      if (!water) continue;
      for (const dir of [-1, 1]) {
        // (nothing sticking up into its body, the foot lower than the log, and not climbing over a neighbour)
        const foot = offLog(at, u - dir * 0.14, side * FOOT);
        if (!below(w, at, ...foot, 0.05) || ![-0.08, 0, 0.1].every(d => below(w, at, ...offLog(at, u + d, 0), 0.02))) continue;
        const crossed = there.some(t => Math.abs(t - (u - dir * 0.14)) < 0.13);
        const score = room * 3 - water[2] - dist(a, ...foot) * 0.15 - (crossed ? 1 : 0);
        if (score > most) { most = score; best = { u, side, dir, foot, room }; }
      }
    }
  }
  return best;
}

// At a decision (chooseTarget): off to a log, when it's due and sunny. True when it goes.
export function baskChoose(wl, a, def) {
  if (!trait(def, 'basks') || a.leaving || a.dormancy) return false;
  if (a.baskAfter == null) a.baskAfter = a.age + simRandom() * AGAIN[0];
  if (a.age < a.baskAfter || !baskWeather(wl.game, def)) return false;
  const w = wl.game.world, x0 = Math.floor(a.x), y0 = Math.floor(a.y);
  let best = null, least = Infinity;
  for (let y = y0 - NEAR; y <= y0 + NEAR; y++) for (let x = x0 - NEAR; x <= x0 + NEAR; x++) {
    if (!w.inb(x, y)) continue;
    const j = w.idx(x, y);
    if (w.feature[j] !== F.LOG || w.distWater[j] > 1 && !isWater(w.terrain[j]) || !open(w, j)) continue;
    const at = logAt(w, j), place = at && placeOn(wl, a, j, at);
    if (!place || danger(wl, at.x, at.z, 1)) continue;
    // (a sunny log, a near one, and one with others on it before an empty one)
    const cost = dist(a, at.x, at.z) + w.nbCanopy[j] * 6 - (place.room < 0.6 ? 2 : 0);
    if (cost < least) { least = cost; best = { j, at, place }; }
  }
  a.baskAfter = a.age + RETRY;
  if (!best) return false;
  const { foot, u, side, dir } = best.place, k = w.idx(Math.floor(foot[0]), Math.floor(foot[1]));
  if (k === w.idx(x0, y0)) { a.path = [k]; a.state = 'walk'; } else if (!wl.pathTo(a, j => j === k, WAY)) return false;
  a.trip = null; a.follow = false; a.restSpot = [k, ...foot]; a.run = SWIM;
  a.bask = { phase: 'go', log: best.j, at: best.at, u, side, dir, foot, t: 0, T: 0, slipAt: null };
  return true;
}

// A walk has ended (walkStep, beside the other arrive hooks): at the foot of its log it climbs, anywhere else it's off.
export function baskArrive(wl, a) {
  if (!a.bask) return;
  if (a.state === 'idle' && a.bask.phase === 'go' && dist(a, ...a.bask.foot) < 0.8) { a.state = 'bask'; a.bask.phase = 'line'; a.bask.t = 0; a.run = null; a.path = null; } else a.bask = null;
}

const curve = (p, q, r, t) => p * (1 - t) * (1 - t) + 2 * q * t * (1 - t) + r * t * t;
// Along from → turn → to, `t` of the way, facing the way it goes.
function follow(a, s, t) {
  const { from, turn, to } = s;
  a.x = curve(from[0], turn[0], to[0], t); a.y = curve(from[1], turn[1], to[1], t);
  const hx = (turn[0] - from[0]) * (1 - t) + (to[0] - turn[0]) * t, hy = (turn[1] - from[1]) * (1 - t) + (to[1] - turn[1]) * t;
  if (Math.hypot(hx, hy) > 1e-6) a.heading = Math.atan2(hy, hx);
}
function finish(a, again) {
  a.bask = null; a.state = 'idle'; a.path = null; a.run = null; a.wait = 0.4 + simRandom() * 0.8;
  a.baskAfter = a.age + between(again);
}

// Off the log: over the side nearest water, away from what frightened it where both sides will do.
function slip(wl, a, by) {
  const w = wl.game.world, s = a.bask, [u] = onLog(s.at, a.x, a.y);
  const lies = offLog(s.at, 1, 0), along = (lies[0] - s.at.x) * Math.cos(a.heading) + (lies[1] - s.at.z) * Math.sin(a.heading) >= 0 ? 1 : -1;
  const far = (side, water) => water ? water[2] - (by ? Math.min(0.4, 0.2 * (Math.hypot(water[0] - by.x, water[1] - by.y) - dist(a, by.x, by.y))) : 0) : 9;
  const L = waterOff(w, s.at, u, -1), R = waterOff(w, s.at, u, 1), side = far(1, R) < far(-1, L) || far(1, R) === far(-1, L) && s.side > 0 ? 1 : -1;
  s.phase = 'slip'; s.t = 0; s.by = by ? { id: by.id, x: by.x, y: by.y } : null; s.T = by ? SLIP : SLIP_CALM;
  s.water = side > 0 ? R : L;
  const edge = clamp(u + along * 0.08, -0.4, 0.4);
  s.from = [a.x, a.y]; s.turn = offLog(s.at, clamp(u + along * 0.05, -0.4, 0.4), 0); s.to = offLog(s.at, edge, side * (FOOT + 0.03));
}
// Everyone on or near this log goes, the nearest to the danger first, a beat apart.
function alarm(wl, a, by) {
  const mates = wl.agents.filter(o => onIt(o) && o.bask.phase !== 'slip' && o.bask.slipAt == null && Math.hypot(o.x - a.x, o.y - a.y) < 2.5);
  mates.sort((p, q) => dist(p, by.x, by.y) - dist(q, by.x, by.y) || p.id - q.id);
  mates.forEach((o, k) => { o.bask.slipAt = o.age + 0.1 + k * BEAT + simRandom() * 0.15; o.bask.by = by; });
}
// Startled some other way (bolt, animal-life.js: a fire). True when it is on its log or away already, and needs nothing more.
export function baskBolt(wl, a, threat) {
  if (!a.bask) return false;
  if (a.state !== 'bask') { a.bask = null; return false; }
  if (a.bask.phase === 'climb' || a.bask.phase === 'rest') slip(wl, a, threat);
  else if (a.bask.phase === 'line') { a.bask = null; return false; }
  return true;
}

// Every 0.2 days: the log still there under them, the sun still out, nothing coming.
export function baskWatch(wl, dt) {
  const { basks } = kinds(wl);
  if (!basks.size || (wl.baskWait = (wl.baskWait || 0) - dt) > 0) return;
  wl.baskWait = 0.2;
  const w = wl.game.world;
  wl.baskRain = wet(wl.game) ? (wl.baskRain || 0) + 0.2 : 0;
  for (const a of wl.agents) {
    if (!basks.has(a.sp)) continue;
    // (it swims slowly, and a stroll across the pond lasts most of a month: the sun out, it turns for a log part way)
    if (a.state === 'walk' && !a.bask && !a.run && !a.follow && a.age >= (a.baskAfter ?? Infinity)) { baskChoose(wl, a, wl.game.catalog.animals[a.sp]); continue; }
    if (a.state !== 'bask' || !a.bask) continue;
    const s = a.bask;
    if (s.phase === 'line') { if (danger(wl, a.x, a.y)) finish(a, AFRAID); continue; }
    if (s.phase !== 'climb' && s.phase !== 'rest') continue;
    const at = logAt(w, s.log);
    if (!at) { // (cut up, burned, rotted down to the water, or the water has come up over it)
      if (w.feature[s.log] === F.LOG && !w.fire[s.log]) slip(wl, a, null); else finish(a, AGAIN);
      continue;
    }
    if (s.slipAt != null) continue;
    if (Math.hypot(at.x - s.at.x, at.z - s.at.z) > 0.02 || Math.abs(at.yaw - s.at.yaw) > 0.05) { slip(wl, a, null); continue; } // (the land dug or a dam risen: it lies elsewhere now)
    s.at.y = at.y; s.at.tall = at.tall;
    const by = danger(wl, a.x, a.y);
    if (by) alarm(wl, a, by);
    else if (s.phase === 'rest' && (wl.baskRain > SHOWER || !daylight(wl.game, wl.game.catalog.animals[a.sp]))) s.T = Math.min(s.T, s.t + 0.3 + (a.id % 5) * 0.5); // (in, one by one)
  }
}

// Away from the danger, as far as deep enough water goes without leaving it.
function away(wl, a) {
  const w = wl.game.world, s = a.bask, by = s.by;
  let best = dist(a, by.x, by.y);
  s.x = a.x; s.y = a.y;
  for (let k = 0; k < 16; k++) for (let r = 0.3; r <= 1.8; r += 0.3) {
    const x = a.x + Math.cos(k * Math.PI / 8) * r, y = a.y + Math.sin(k * Math.PI / 8) * r, d = Math.hypot(x - by.x, y - by.y);
    if (!floats(w, x, y) || w.feature[w.idx(Math.floor(x), Math.floor(y))] === F.LOG) break;
    if (d > best) { best = d; s.x = x; s.y = y; }
  }
}
function wetNow(wl, a) {
  const s = a.bask;
  if (!s.by) { finish(a, AGAIN); return; }
  s.phase = 'under'; s.t = 0; s.T = between(UNDER); away(wl, a);
}

// The state 'bask'.
export function baskUpdate(wl, a, def, sp, dt) {
  const s = a.bask, w = wl.game.world;
  if (!s || s.phase === 'go') { a.bask = null; a.state = 'idle'; a.wait = 0; return; } // (loaded mid bask)
  s.t += dt;
  if (s.phase === 'line') {
    const near = dist(a, ...s.foot) < 0.05, turn = offLog(s.at, s.u - s.dir * 0.1, 0);
    let off = Math.atan2(turn[1] - a.y, turn[0] - a.x) - a.heading;
    off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
    if (!near) wl.stepToward(a, ...s.foot, sp); else a.heading += clamp(off, -ROUND * dt, ROUND * dt);
    if (!(near && Math.abs(off) < 0.1) && s.t < TURN_MOST) return;
    if (dist(a, ...s.foot) > 0.15) { finish(a, [RETRY, RETRY]); return; } // (someone in the way)
    s.phase = 'climb'; s.t = 0; s.from = [a.x, a.y]; s.turn = turn; s.to = offLog(s.at, s.u, 0);
    return;
  }
  if ((s.phase === 'climb' || s.phase === 'rest') && s.slipAt != null && a.age >= s.slipAt) { slip(wl, a, s.by); return; }
  if (s.phase === 'climb') {
    const t = Math.min(1, s.t / CLIMB);
    follow(a, s, t - Math.sin(t * Math.PI * 6) / (Math.PI * 6) * 0.7); // (in three heaves)
    if (t >= 1) { s.phase = 'rest'; s.t = 0; s.T = between(REST); }
  } else if (s.phase === 'rest') { if (s.t >= s.T) slip(wl, a, null); }
  else if (s.phase === 'slip') {
    const t = Math.min(1, s.t / s.T);
    follow(a, s, s.by ? t * t * 0.4 + t * 0.6 : smooth(t));
    if (t < 1) return;
    if (floats(w, a.x, a.y) || !s.water) wetNow(wl, a); else { s.phase = 'dash'; s.t = 0; }
  } else if (s.phase === 'dash') {
    if (wl.stepToward(a, s.water[0], s.water[1], sp * (s.by ? 3 : 1)) || floats(w, a.x, a.y) || s.t > 12) wetNow(wl, a);
  } else { // under
    if (dist(a, s.x, s.y) > 0.08) wl.stepToward(a, s.x, s.y, sp * 1.8);
    if (s.t >= s.T) finish(a, AFRAID);
  }
}
