// Mobbing (traits mobs, mobsOnWing: PNW crows and Steller's jays, decision 0089). Crows or jays that find a hawk or owl
// gather round it, perch and call, and take turns to dive past it, until it gives up and flies off. Crows also trail one
// in the air. It feeds and harms nobody, and never stops a hunt (docs/ideas/2026-12-30-bird-mobbing/design.md).
//
// A mob is a record in wl.mobs, by the raptor's id: { id, phase, t, T, next, dir }. The raptor keeps its own state.
//   air   trailing it on the wing;       down  it is coming down to a perch, the mob behind it;
//   sit   on its perch, being dived at;  off   flying away, the crows seeing it off.
// Each bird is in the state 'mob' with a.mob { to, phase, v, line, ... } (flightStep's speed and line):
//   go (to a perch), perch, circle (no perch free), rise and dive, trail, home (done: to a perch, then its own day).
// Both sides sit on the very tops of trees and snags (a.treetop, the tile: drawn there, render3d/mobbing-flight.js), as
// they do in life: half way down a crown, where birds usually perch, nothing could be seen or dive past.
// Neither is saved: a bird loaded mid mob goes back to its own day. mobAfter, on both, is.
import { DIVE_IN, DIVE_OUT, diveDepth } from '../data/mobbing.js';
import { huntHunger } from '../data/animal-activity.js';
import { preyFor } from '../data/animals.js';
import { clamp, F, LEVEL } from '../config.js';
import { treeHeight } from '../render3d/tree-stature.js';
import { SNAG_TOP, treeTrunk } from './ground-obstacles.js';
import { trait } from '../data/animal-kinds.js';
import { birdAlarm, flyTo, nearby, perchTile } from './bird-behavior.js';
import { flightStep, landingPace } from './raptor-swoop.js';
import { canLand } from './animal-terrain.js';
import { nestBusy } from './bird-nests.js';
import { simRandom } from './sim-random.js';

const SEE = 9, HEAR = 12, MOST = 6, TRAILERS = 3;       // tiles a mobber spots a raptor at, and is called in from; birds in a mob, and trailing
const AIR = [2, 3.5], DOWN = 5, SIT = [8, 11], SHORT = [5, 7], OFF = [1.5, 2.5]; // days of each phase (DOWN: at most; SHORT: sitting it out hungry)
const FAMISHED = 2.2;
const LEFT_ALONE = 25, LONE = 12, REST = 15;           // days before a raptor is mobbed again (after a lone crow), and before a bird mobs again
const GAP = [0.15, 0.5], RISE = [0.5, 0.8];            // days between dives; climbing round it before one
const NEAR = [1.5, 8];                                 // tiles off it comes down to a perch
const POST = [1.8, 4.6];                               // how far from it they perch
const RING = 2.7, BESIDE = 0.65, OVER = 0.5;            // the ring climbed round before a dive; how far to its side they pass, in the open and over a crown
const ROOM = 0.9, CLEAR_BY = 0.55;                     // tiles they keep between them on the wing, and off a dive's line
const AWAY = [7, 14];                                  // how far off the raptor flies
const DAYLIGHT = 0.84, DAWN = 0.99;                    // of the drawn sun (game.todU, unset headless)
const between = ([lo, hi]) => lo + simRandom() * (hi - lo);
const wrap = d => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Turned toward another a little at a time (not at all within `slack`).
const turnTo = (a, o, most, slack = 0) => { const off = wrap(Math.atan2(o.y - a.y, o.x - a.x) - (a.heading ?? 0)); if (Math.abs(off) > slack) a.heading = wrap((a.heading ?? 0) + clamp(off, -most, most)); };
const tile = (w, x, y) => w.inb(Math.floor(x), Math.floor(y)) ? w.idx(Math.floor(x), Math.floor(y)) : -1;

// How high a perch stands, and how clear of the trees round it (0 level with the tallest, less below it).
const topOf = (w, i) => w.heightAt(i % w.w + 0.5, (i / w.w | 0) + 0.5) * LEVEL + (w.tree[i] && w.treeG[i] > 0.5 ? treeHeight(w.catalog.plants[w.tree[i]]) * w.treeG[i] : w.feature[i] === F.SNAG ? SNAG_TOP : 0);
function clear(w, i) {
  const x = i % w.w, y = i / w.w | 0, h = topOf(w, i);
  let over = -1;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && w.inb(x + dx, y + dy)) over = Math.max(over, topOf(w, w.idx(x + dx, y + dy)) - h);
  return -over;
}
// The point on tile i a bird perches at: over the trunk.
function spotOn(w, i) {
  const x = i % w.w, y = i / w.w | 0, t = w.tree[i] && w.treeG[i] > 0.5 ? treeTrunk(w, x, y) : null;
  return t ? [t[0], t[1]] : [x + 0.5, y + 0.5];
}
// The treetop or snag near it, lo to hi tiles off, that stands clearest. -1 for none.
function lookout(wl, r, [lo, hi], near = 0.15) {
  const w = wl.game.world, def = wl.game.catalog.animals[r.sp], cx = Math.floor(r.x), cy = Math.floor(r.y), n = Math.ceil(hi);
  const home = r.home && [r.home.center % w.w + 0.5, (r.home.center / w.w | 0) + 0.5];
  let best = -1, score = -Infinity;
  for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) {
    const x = cx + dx, y = cy + dy, d = Math.hypot(x + 0.5 - r.x, y + 0.5 - r.y);
    if (d < lo || d > hi || !w.inb(x, y)) continue;
    const i = w.idx(x, y);
    if (!perchTile(w, i) || !canLand(w, i, def) || home && Math.hypot(x + 0.5 - home[0], y + 0.5 - home[1]) > r.home.r) continue;
    const s = clamp(clear(w, i), -2, 1) - d * near;
    if (s > score) { score = s; best = i; }
  }
  return best;
}
const perchAt = (wl, r, j) => { const w = wl.game.world; flyTo(r, w, j, 'perch', ...spotOn(w, j)); r.treetop = j; };

// Which species mob, and what (by species index). Empty on most maps.
function mobbers(wl) {
  const c = wl.game.catalog;
  if (wl.mobKinds?.catalog !== c) {
    const by = new Map(), at = new Set();
    for (const d of c.animals) {
      const l = trait(d, 'mobs')?.map(k => c.animal[k]?.index).filter(k => k != null);
      if (l?.length) { by.set(d.index, new Set(l)); for (const k of l) at.add(k); }
    }
    wl.mobKinds = { catalog: c, by, at };
  }
  return wl.mobKinds;
}
const dark = g => g.todU > DAYLIGHT && g.todU < DAWN;
const nesting = a => ['nest', 'gather', 'brood'].includes(a.bird?.kind) || ['nest', 'gather', 'brood'].includes(a.birdGoal?.kind);
// A raptor going about nothing that matters: sitting, soaring or flying somewhere.
const idling = a => !a.leaving && !a.fromFire && !nesting(a) && a.bird?.carcass == null &&
  (a.state === 'idle' && !(a.drinkT > 0) || a.state === 'fly' || a.state === 'bird' && ['soar', 'perch', 'preen'].includes(a.bird?.kind));
// How hungry it is, in the time it takes to want its next hunt: over 1 it is looking, and over FAMISHED it is left alone.
const hungry = (wl, r) => { const d = wl.game.catalog.animals[r.sp]; return preyFor(d, wl.game) ? r.hunger / huntHunger(d) : 0; };
// A bird free to join: grown, about its own day, not at a nest or carrying an acorn, and not just back from a mob.
const free = (wl, a) => !a.mob && !a.leaving && !a.fromFire && !a.juvenile && !a.acorn && !nesting(a) && !(a.mobAfter > a.age) &&
  (a.state === 'idle' || a.state === 'bird' || a.state === 'fly' || a.state === 'walk') && !nestBusy(wl.game, a);

// The birds near a raptor that would mob it, nearest first.
function callers(wl, r, onWing) {
  const { by } = mobbers(wl), l = [];
  for (const a of wl.agents) if (by.get(a.sp)?.has(r.sp) && dist(a, r) < HEAR && (!onWing || trait(wl.game.catalog.animals[a.sp], 'mobsOnWing')) && free(wl, a)) l.push(a);
  return l.sort((a, b) => dist(a, r) - dist(b, r));
}
const crew = (wl, m) => wl.agents.filter(a => a.mob?.to === m.id && a.state === 'mob' && a.mob.phase !== 'home');

// After every animal has moved (Wildlife.update): each mob goes on, and twice a day new ones start.
export function mobWatch(wl, dt) {
  const { by, at } = mobbers(wl);
  if (!by.size) return;
  if (wl.mobs?.size) for (const m of [...wl.mobs.values()]) run(wl, m, dt);
  if ((wl.mobWait = (wl.mobWait || 0) - dt) > 0) return;
  wl.mobWait = 0.5;
  if (dark(wl.game)) return;
  for (const r of wl.agents) {
    if (!at.has(r.sp) || r.juvenile || r.mobAfter > r.age || wl.mobs?.has(r.id) || !idling(r) || hungry(wl, r) > FAMISHED) continue;
    const near = callers(wl, r, r.flying);
    if (!near.length || dist(near[0], r) > SEE || !r.flying && near.length < 2) continue;
    const m = { id: r.id, phase: r.flying ? 'air' : 'sit', t: 0, T: between(AIR), next: 0.3, at: [r.x, r.y], dir: simRandom() < 0.5 ? -1 : 1 };
    (wl.mobs ||= new Map()).set(r.id, m);
    // (found sitting, it makes for a treetop close by, unless it is on one already)
    if (m.phase === 'sit') {
      const j = up(wl, r) ? -1 : lookout(wl, r, NEAR);
      if (j >= 0) { perchAt(wl, r, j); m.phase = 'down'; m.at = [r.tx, r.ty]; } else m.T = sitting(wl, r);
    }
    r.mobAfter = r.age + (near.length > 1 ? LEFT_ALONE : LONE);
    near.slice(0, r.flying ? TRAILERS : MOST).forEach((a, k) => join(wl, a, r, k, m.phase === 'air'));
    note(wl.game, r);
  }
}
const up = (wl, r) => { const w = wl.game.world, i = tile(w, r.x, r.y); return i >= 0 && (r.treetop === i || w.feature[i] === F.SNAG && !w.tree[i]); };
const sitting = (wl, r) => between(hungry(wl, r) < 1 ? SIT : SHORT);
function note(g, r) {
  if (g.flags.mobSeen) return;
  g.flags.mobSeen = true;
  g.notify('Crows and jays are mobbing a bird of prey: calling and diving at it until it leaves.', 'info', { x: r.x, y: r.y });
}

function join(wl, a, r, k, trail) {
  const up = a.flying;
  a.path = null; a.trip = null; a.restSpot = null; a.localGoal = null; a.bankGoal = null; a.waterTrip = false; a.follow = false;
  a.drinkT = 0; a.drinkAt = null; a.forage = null; a.forageGoal = null; a.greet = null; a.greetT = 0; a.goal = null; a.bout = null;
  a.socialWith = null; a.socialUntil = 0; a.play = false; a.run = null; a.bird = null; a.birdGoal = null; a.fruitMeal = null; a.fruitGoal = null;
  a.state = 'mob';
  a.mob = { to: r.id, phase: trail ? 'trail' : 'go', k, v: up ? 0.9 : 0.15, line: a.heading ?? 0, wait: up ? 0 : k * 0.25 + simRandom() * 0.2, dives: 0, post: -1 };
}
// Off its feet, on whatever it is up to next.
function takeOff(a, phase) {
  const b = a.mob;
  if (!a.flying) { a.flying = true; b.v = 0.15; b.line = a.heading ?? 0; }
  a.birdGround = false; b.phase = phase; b.t = 0; b.s = null;
}

// A perch for it: free, not the raptor's, spread out round it (or, going home, just near and clear of it).
function findPost(wl, a, at, [lo, hi], want) {
  const w = wl.game.world, def = wl.game.catalog.animals[a.sp], taken = new Set();
  for (const o of wl.agents) if (o !== a && o.move === 'fly') { if (o.mob?.post >= 0) taken.add(o.mob.post); if (!o.flying) taken.add(tile(w, o.x, o.y)); else if (o.state === 'fly') taken.add(tile(w, o.tx, o.ty)); }
  let best = -1, score = Infinity;
  const n = Math.ceil(hi), cx = Math.floor(at[0]), cy = Math.floor(at[1]);
  for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) {
    if (!w.inb(cx + dx, cy + dy)) continue;
    const i = w.idx(cx + dx, cy + dy), x = cx + dx + 0.5, y = cy + dy + 0.5, d = Math.hypot(x - at[0], y - at[1]);
    if (d < lo || d > hi || !perchTile(w, i) || !canLand(w, i, def) || taken.has(i)) continue;
    // (near it, near the raptor, and ahead of it rather than behind when it is on the wing)
    const s = Math.hypot(x - a.x, y - a.y) * 0.6 + d * want + clamp(-clear(w, i), 0, 2) * 0.8 + (a.flying ? Math.abs(wrap(Math.atan2(y - a.y, x - a.x) - a.mob.line)) * 0.8 : 0);
    if (s < score) { score = s; best = i; }
  }
  return best;
}
const post = (a, w, i) => { a.mob.post = i; a.mob.at = i >= 0 ? spotOn(w, i) : null; if (i >= 0) a.treetop = i; };

// The raptor's side of it, and whose turn it is.
function run(wl, m, dt) {
  const g = wl.game, w = g.world, r = wl.ids.get(m.id), birds = crew(wl, m);
  m.t += dt;
  if (!r || !birds.length || dark(g) || !idling(r)) { end(wl, m); return; }
  m.crew = [r, ...birds];
  const def = g.catalog.animals[r.sp];
  if (m.phase === 'air') {
    if (!r.flying) { sit(wl, m, r, birds); return; } // (it came down by itself)
    if (m.t < m.T) return;
    // It has had enough of it up there: it comes down to a perch and they gather round, or a lone crow turns back.
    const j = callers(wl, r, false).length + birds.length >= 2 ? lookout(wl, r, NEAR) : -1;
    if (j < 0) { end(wl, m); return; }
    perchAt(wl, r, j); m.phase = 'down'; m.t = 0; m.at = [r.tx, r.ty];
  } else if (m.phase === 'down') {
    if (!r.flying) sit(wl, m, r, birds);
    else if (m.t > DOWN) end(wl, m);
  } else if (m.phase === 'sit') {
    if (r.flying) { off(wl, m, r, birds); return; } // (it went by itself)
    if (birds.length < 2) { end(wl, m); return; }
    // It sits it out where it is (a hunt it starts still ends the mob: idling, above).
    if (r.bird) r.bird.t = Math.max(r.bird.t, 0.3);
    r.wait = Math.max(r.wait || 0, 0.3);
    const diver = birds.find(a => a.mob.phase === 'dive'), busy = diver && diver.mob.s < 0.4 || birds.some(a => a.mob.phase === 'rise');
    // (it keeps its face to the one coming at it)
    if (diver && diver.mob.s < 0.3) {
      turnTo(r, diver, 4 * dt, 0.5);
    }
    if (busy) return;
    if (m.t >= m.T) {
      let j = lookout(wl, r, AWAY, 0.05);
      if (j < 0) j = lookout(wl, r, [3, AWAY[1]]);
      if (j < 0) j = nearby(wl, r, j => canLand(w, j, def) && !w.fire[j], AWAY[1], AWAY[0]);
      if (j < 0) { end(wl, m); return; }
      perchAt(wl, r, j); off(wl, m, r, birds);
      return;
    }
    if ((m.next -= dt) > 0) return;
    // the one that has dived least and waited longest
    const ready = birds.filter(a => (a.mob.phase === 'perch' || a.mob.phase === 'circle') && a.mob.t > 0.2);
    if (!ready.length) return;
    const a = ready.reduce((p, q) => q.mob.dives - q.mob.t * 0.05 < p.mob.dives - p.mob.t * 0.05 ? q : p);
    const th = Math.atan2(a.y - r.y, a.x - r.x);
    takeOff(a, 'rise'); a.mob.dives++; a.mob.T = between(RISE); a.mob.dir = Math.sin(a.mob.line - th) >= 0 ? 1 : -1;
    post(a, w, -1);
    m.next = between(GAP);
  } else if (!r.flying || m.t >= m.T) end(wl, m); // off
}
function sit(wl, m, r, birds) {
  m.phase = 'sit'; m.t = 0; m.T = sitting(wl, r); m.next = 0.3; m.at = [r.x, r.y];
  const more = callers(wl, r, false).slice(0, MOST - birds.length);
  if (birds.length + more.length < 2) { end(wl, m); return; }
  for (const a of birds) if (a.mob.phase === 'trail') { a.mob.phase = 'go'; a.mob.t = 0; post(a, wl.game.world, -1); }
  more.forEach((a, k) => join(wl, a, r, birds.length + k));
}
function off(wl, m, r, birds) {
  m.phase = 'off'; m.t = 0; m.T = between(OFF);
  let k = 0;
  for (const a of birds) {
    if (k < TRAILERS && trait(wl.game.catalog.animals[a.sp], 'mobsOnWing')) { post(a, wl.game.world, -1); a.mob.wait = a.flying ? 0 : 0.15 + k * 0.25; a.mob.k = k++; a.mob.phase = 'trail'; }
    else done(wl, a, m.crew);
  }
}
function end(wl, m) {
  wl.mobs.delete(m.id);
  for (const a of wl.agents) if (a.mob?.to === m.id && a.mob.phase !== 'home') done(wl, a, m.crew);
}
// Back to its own day: where it sits, or from the nearest perch if it is in the air.
function done(wl, a, crew) {
  a.mobAfter = a.age + REST;
  if (a.mob) a.mob.crew = crew;
  if (a.state !== 'mob') { a.mob = null; return; }
  if (!a.flying) { release(a); return; }
  const w = wl.game.world, r = wl.ids.get(a.mob.to);
  let j = a.mob.phase === 'go' ? a.mob.post : -1;
  if (j < 0) j = findPost(wl, a, [a.x, a.y], [1.2, 8], 0);
  if (j < 0) j = nearby(wl, a, j => canLand(w, j, wl.game.catalog.animals[a.sp]) && !w.fire[j] && !(r && Math.hypot(j % w.w + 0.5 - r.x, (j / w.w | 0) + 0.5 - r.y) < 1.5), 8, 1);
  if (j < 0) { release(a); return; }
  post(a, w, j); takeOff(a, 'home');
}
function release(a) { a.mob = null; a.state = 'idle'; a.wait = a.flying ? 0 : 0.5 + simRandom() * 1.5; }

// flightStep toward (x, y), bending round the others in the mob and the raptor.
function fly(wl, a, x, y, want, sp, dt) {
  const b = a.mob, crew = wl.mobs?.get(b.to)?.crew || b.crew, d = Math.hypot(x - a.x, y - a.y); // (b.crew: going home, the mob over)
  let px = 0, py = 0;
  if (crew && d > 0.4) for (const o of crew) {
    if (o === a) continue;
    // (where the two will be in a moment, not where they are)
    const ax = a.x + Math.cos(b.line) * b.v * 0.15 * 2.8, ay = a.y + Math.sin(b.line) * b.v * 0.15 * 2.8, ov = o.flying ? (o.mob?.v ?? 1) * 0.15 * 2.8 : 0, oh = o.mob?.line ?? o.heading ?? 0;
    const dx = ax - o.x - Math.cos(oh) * ov, dy = ay - o.y - Math.sin(oh) * ov, l = Math.hypot(dx, dy);
    if (l < ROOM && l > 1e-3) { const k = (ROOM - l) / ROOM / l; px += dx * k; py += dy * k; }
  }
  if (px || py) { const l = Math.min(d, 1.2); x = a.x + (x - a.x) / d * l + px * 2.5; y = a.y + (y - a.y) / d * l + py * 2.5; flightStep(wl, a, b, x, y, want, sp, dt); return d; }
  return flightStep(wl, a, b, x, y, want, sp, dt);
}
// Level flight round the raptor (or the ring's middle) at radius R, the way it is already going.
function round(wl, a, r, R, dir, want, sp, dt) {
  const w = wl.game.world, m = R + 0.6, cx = clamp(r.x, m, w.w - m), cy = clamp(r.y, m, w.h - m), th = Math.atan2(a.y - cy, a.x - cx) + dir * 0.55;
  fly(wl, a, cx + Math.cos(th) * R, cy + Math.sin(th) * R, want, sp, dt);
}
const climb = (a, to, dt) => { a.alt = (a.alt || 0) + clamp(to - (a.alt || 0), -dt * 0.8, dt * 3); };

// The state 'mob'.
export function mobUpdate(wl, a, def, sp, dt) {
  const b = a.mob, w = wl.game.world, m = b && wl.mobs?.get(b.to), r = b && wl.ids.get(b.to);
  if (!b || b.phase !== 'home' && !(m && r)) { release(a); return; } // (loaded mid mob, or its mob gone)
  // (any other danger scatters it: birdAlarm leaves out what it mobs)
  if ((b.look = (b.look || 0) - dt) <= 0) { b.look = 0.3; if (birdAlarm(wl, a, def)) return; }
  b.t = (b.t || 0) + dt;
  if (b.wait > 0) { b.wait -= dt; if (!a.flying) { a.alt = Math.max(0, a.alt - dt * 3); return; } }
  const wing = () => { a.run = clamp(b.v, 0.8, 1.5); };
  if (b.phase === 'perch') {
    a.alt = Math.max(0, a.alt - dt * 3); turnTo(a, r, 5 * dt);
    if (w.fire[b.post] || !perchTile(w, b.post)) { takeOff(a, 'go'); post(a, w, -1); }
    return;
  }
  if (b.phase === 'go' || b.phase === 'home') {
    if (b.post < 0) {
      post(a, w, findPost(wl, a, m.at, POST, 0.5));
      if (b.post < 0) { takeOff(a, 'circle'); b.dir = m.dir; return; }
    }
    if (!a.flying) takeOff(a, b.phase);
    climb(a, 1, dt); wing();
    const [x, y] = b.at, d = Math.hypot(x - a.x, y - a.y);
    if (fly(wl, a, x, y, landingPace(1.1, d), sp, dt) < 0.08) {
      a.flying = false; b.v = 0.15;
      if (b.phase === 'home') release(a); else { b.phase = 'perch'; b.t = 0; }
    } else if (b.t > 8) release(a);
    return;
  }
  if (!a.flying) takeOff(a, b.phase);
  wing();
  if (b.phase === 'circle') { climb(a, 1 + b.k * 0.15, dt); round(wl, a, r, 1.9 + b.k * 0.45, b.dir, 0.9, sp, dt); return; }
  if (b.phase === 'rise') {
    climb(a, 1.25, dt); round(wl, a, r, RING, b.dir, 1.2, sp, dt);
    if (b.t >= b.T && Math.abs(dist(a, r) - RING) < 0.7 || b.t > b.T + 2) aim(w, a, r, m.crew, b.t > b.T + 2);
    return;
  }
  if (b.phase === 'dive') {
    // down its line: it steers for a point a tile ahead of it on the line, so it joins it in a curve
    climb(a, 1.25, dt);
    b.s = (a.x - b.q[0]) * b.u[0] + (a.y - b.q[1]) * b.u[1];
    b.dip = diveDepth(b.s);
    if (b.s >= DIVE_OUT || b.t > 3) { b.dip = 0; post(a, w, -1); takeOff(a, 'go'); return; }
    flightStep(wl, a, b, b.q[0] + b.u[0] * (b.s + 1.1), b.q[1] + b.u[1] * (b.s + 1.1), 1.8, sp, dt);
    return;
  }
  // trail: behind the raptor and a little above, one at a time closing in on its back and dropping away again
  const h = r.heading ?? 0, jab = Math.max(0, Math.sin((m.t / 0.9 - b.k) * Math.PI)) * ((Math.floor(m.t / 0.9) % TRAILERS) === b.k ? 1 : 0);
  const back = 1 + b.k * 0.6 - jab * 0.65 * (1 + b.k * 0.6), side = [0, 0.55, -0.55][b.k % 3] * (1 - jab * 0.7);
  climb(a, Math.min(2, (r.alt || 1) + 0.25 + b.k * 0.15 - jab * 0.1), dt);
  const x = r.x - Math.cos(h) * back - Math.sin(h) * side, y = r.y - Math.sin(h) * back + Math.cos(h) * side, d = Math.hypot(x - a.x, y - a.y);
  // (level with its place it keeps pace; it never doubles back for one it has overshot)
  const ahead = (x - a.x) * Math.cos(b.line) + (y - a.y) * Math.sin(b.line) < 0 && d < 1.5;
  fly(wl, a, ahead ? a.x + Math.cos(h) * 2 : x + Math.cos(h) * 0.8, ahead ? a.y + Math.sin(h) * 2 : y + Math.sin(h) * 0.8, ahead ? 0.6 : clamp(0.95 + d * 0.5, 0.6, 1.7), sp, dt);
}
// Its line past the raptor: to the side it turns least for, wide of it where that side is open and close over the top where
// it isn't, and clear of the others on their perches. With no clear line it goes on round (until `now`).
function aim(w, a, r, crew, now) {
  const b = a.mob, d = dist(a, r) || 1, ux = (r.x - a.x) / d, uy = (r.y - a.y) / d, turn = wrap(b.line - Math.atan2(uy, ux)) >= 0 ? 1 : -1;
  const open = side => { const i = tile(w, r.x - uy * side * BESIDE, r.y + ux * side * BESIDE); return i >= 0 && !(w.tree[i] && w.treeG[i] > 0.3); };
  let line = null, score = -Infinity;
  for (const side of [turn, -turn]) for (const off of open(side) ? [BESIDE, 0.9] : [OVER, 0.7]) {
    const q = [r.x - uy * side * off, r.y + ux * side * off], lx = q[0] - a.x, ly = q[1] - a.y, l = Math.hypot(lx, ly) || 1, u = [lx / l, ly / l];
    let room = 1;
    for (const o of crew || []) if (o !== a && o !== r) {
      const s = (o.x - q[0]) * u[0] + (o.y - q[1]) * u[1];
      if (s > -l && s < DIVE_OUT + 0.4) room = Math.min(room, Math.abs((o.x - q[0]) * u[1] - (o.y - q[1]) * u[0]));
    }
    const v = Math.min(room, CLEAR_BY) * 10 + (open(side) ? 1 : 0) + (side === turn ? 0.5 : 0) + off * 0.1;
    if (v > score) { score = v; line = { q, u, l, room }; }
  }
  if (line.room < CLEAR_BY && !now) return;
  if (line.room < 0.3) { post(a, w, -1); takeOff(a, 'go'); return; } // (nowhere to pass: it settles again)
  b.q = line.q; b.u = line.u; b.s = -line.l; b.dip = 0; b.phase = 'dive'; b.t = 0;
}

// What the mob is up to, for the interface: a bird in one, or the raptor.
export const mobbed = (wl, a) => !!wl.mobs?.has(a.id);
