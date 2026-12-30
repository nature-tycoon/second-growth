// The beaver's tail slap (trait tailSlap: the animals it warns of; the PNW beaver, decision 0083). A dangerous animal
// comes near: one grown beaver smacks the water with its tail and dives, and the others in hearing make for the water
// and dive too. A warning only: nothing here hunts beavers, and no number changes (docs/ideas/2026-12-29-beaver-slap).
//
// The errand is a.slap { phase, by, quiet, t, T, x, y, hit }: 'go' (an ordinary walk to deep water), then the state
// 'slap' (animal-states.js):
//   heed   (quiet: one answering a slap) a beat, listening;
//   raise  the tail goes up and comes down: the slap lands as this ends;
//   dive, under, up   rolling under, swimming off below, surfacing.
// Drawn by render3d/animals/tail-slap-pose.js. a.slap isn't saved: one loaded mid slap goes back to idle.
import { RAISE, STRIKE, DIVE, UP } from '../data/tail-slap.js';
import { lifeAge, DAYS_PER_YEAR } from '../config.js';
import { trait } from '../data/animal-kinds.js';
import { swimDepth } from './waterline.js';
import { facePoint } from './animal-positioning.js';
import { bolt } from './animal-life.js';
import { simRandom } from './sim-random.js';

const HEED = [0.1, 0.5], UNDER = [2, 3.5], LONGER = 3;            // days: a beat before answering; under water; and more while the danger is right there
const SEE = 6, HEAR = 8, CLOSE = 2.5;                            // tiles (6: as other prey, animal-life.js watch)
const DEEP = 0.3, FLOAT = 0.1;                                   // water to dive in, and the least to stay in (height levels, as swimDepth)
const AGAIN = 15, RETRY = 4, HOLD = 8;                           // days: between alarms; after one with no water in reach; kept to the water at most

export const slaps = []; // for the sound to hear (audio/water-slap.js drains it)

// Which species slap, and at which (by species index). Empty on most maps.
function slappers(wl) {
  const c = wl.game.catalog;
  if (wl.slapKinds?.catalog !== c) {
    const by = new Map();
    for (const d of c.animals) { const at = trait(d, 'tailSlap'); if (at) by.set(d.index, new Set(at.map(k => c.animal[k]?.index))); }
    wl.slapKinds = { catalog: c, by };
  }
  return wl.slapKinds.by;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const able = a => !a.leaving && !a.fromFire && a.state !== 'dormant' && a.state !== 'flee';
const kit = (a, def) => a.juvenile || a.mom != null || lifeAge(a) < (def.mature || 0) * DAYS_PER_YEAR / 2;

// The nearest animal it warns of within r tiles (a stalker in cover is made out only closer), or null.
function danger(wl, a, r) {
  const at = slappers(wl).get(a.sp);
  let near = null, best = r;
  if (at) for (const o of wl.agents) {
    if (!at.has(o.sp) || o.leaving || o.juvenile || o.state === 'dormant' || o.state === 'feed') continue;
    const d = dist(a, o) / (1 - (o.hunt?.hide || 0));
    if (d < best) { best = d; near = o; }
  }
  return near;
}

// Every 0.2 days, after the hunters' own watch (Wildlife.update).
export function slapWatch(wl, dt) {
  if (!slappers(wl).size || (wl.slapWait = (wl.slapWait || 0) - dt) > 0) return;
  wl.slapWait = 0.2;
  for (const a of wl.agents) {
    if (!slappers(wl).has(a.sp) || a.slap || !able(a) || a.age < (a.slapAfter || 0)) continue;
    const by = danger(wl, a, SEE);
    // (one of a colony slaps: the others answer it)
    if (!by || wl.agents.some(o => o.sp === a.sp && o.slap && !o.slap.quiet && dist(o, a) < HEAR)) continue;
    begin(wl, a, by, kit(a, wl.game.catalog.animals[a.sp]));
  }
}

function drop(a) {
  a.path = null; a.trip = null; a.restSpot = null; a.localGoal = null; a.bankGoal = null; a.waterTrip = false; a.follow = false;
  a.drinkT = 0; a.drinkAt = null; a.forage = null; a.forageGoal = null; a.greet = null; a.greetT = 0; a.goal = null;
  a.socialWith = null; a.socialUntil = 0; a.sparPath = null; a.sparT = 0; a.sparWith = null; a.sparAt = null; a.play = false; a.run = null;
}
// Off to slap (or, quiet, only to dive): here, or at the nearest water deep enough.
function begin(wl, a, by, quiet) {
  const w = wl.game.world, i = w.idx(Math.floor(a.x), Math.floor(a.y)), deep = (x, y) => swimDepth(w, x + 0.5, y + 0.5) >= DEEP;
  a.slapAfter = a.age + AGAIN;
  drop(a);
  a.slap = { phase: 'go', by: by.id, quiet, t: 0, T: 0, x: a.x, y: a.y, hit: false };
  if (swimDepth(w, a.x, a.y) >= DEEP) { ready(a); return; }
  if (deep(i % w.w, i / w.w | 0)) { a.path = [i]; a.state = 'walk'; }
  else if (!wl.pathTo(a, (j, x, y) => deep(x, y) && Math.hypot(x + 0.5 - by.x, y + 0.5 - by.y) > 1.5, 200)) {
    a.slapAfter = a.age + RETRY; // (no water in reach: it just runs)
    bolt(wl, a, by, wl.game.catalog.animals[a.sp].speed * 1.8, 1.2);
    return;
  }
  const j = a.path[0];
  a.restSpot = [j, j % w.w + 0.5, (j / w.w | 0) + 0.5]; a.run = 1.8;
}
function ready(a) {
  const s = a.slap;
  a.state = 'slap'; a.path = null; a.run = null; a.wait = 0;
  s.phase = s.quiet ? 'heed' : 'raise'; s.t = 0; s.T = s.quiet ? HEED[0] + (HEED[1] - HEED[0]) * simRandom() : RAISE;
}
// A walk has ended (walkStep, beside the other arrive hooks): in the water it gets on with it, anywhere else it's off.
export function slapArrive(wl, a) {
  if (!a.slap) return;
  if (a.state === 'idle' && a.slap.phase === 'go' && swimDepth(wl.game.world, a.x, a.y) >= DEEP / 2) ready(a);
  else a.slap = null;
}

// The tail lands: heard by the sound and the player, and answered by every beaver within HEAR.
function strike(wl, a) {
  const g = wl.game, s = a.slap, by = wl.ids.get(s.by) || s;
  s.hit = true;
  if (slaps.length < 8) slaps.push({ x: a.x, y: a.y });
  if (!g.flags.tailSlapSeen) {
    g.flags.tailSlapSeen = true;
    g.notify('A beaver slapped its tail on the water: a predator is close by. The others hear it and dive for safety.', 'info', { x: a.x, y: a.y });
  }
  for (const o of wl.agents) if (o !== a && o.sp === a.sp && able(o) && (!o.slap || o.slap.phase === 'go') && dist(o, a) < HEAR) {
    if (o.slap) o.slap.quiet = true; else begin(wl, o, by, true);
  }
}
// Under it goes, toward the deep water furthest from the danger that it can reach without surfacing.
function dive(wl, a) {
  const w = wl.game.world, s = a.slap, by = wl.ids.get(s.by) || s;
  s.phase = 'dive'; s.t = 0; s.x = a.x; s.y = a.y;
  let best = Math.hypot(a.x - by.x, a.y - by.y);
  for (let k = 0; k < 16; k++) {
    const c = Math.cos(k * Math.PI / 8), d = Math.sin(k * Math.PI / 8);
    for (let r = 0.3; r <= 2.7; r += 0.3) {
      const x = a.x + c * r, y = a.y + d * r, away = Math.hypot(x - by.x, y - by.y);
      if (!w.inb(Math.floor(x), Math.floor(y)) || !(swimDepth(w, x, y) >= DEEP)) break;
      if (away > best) { best = away; s.x = x; s.y = y; }
    }
  }
}
function end(a) {
  if (a.slap) a.slapHold = a.age + HOLD;
  a.slap = null; a.state = 'idle'; a.wait = 0.8 + simRandom(); a.path = null;
}

// The state 'slap'.
export function slapUpdate(wl, a, def, sp, dt) {
  const s = a.slap;
  if (!s || s.phase === 'go' || !(swimDepth(wl.game.world, a.x, a.y) >= FLOAT)) { end(a); return; } // (loaded mid slap, or its water gone)
  s.t += dt;
  if (s.phase === 'raise') { if (s.t >= RAISE) { strike(wl, a); dive(wl, a); } return; }
  if (s.phase === 'heed') { const by = wl.ids.get(s.by); if (by) facePoint(a, by.x, by.y); if (s.t >= s.T) dive(wl, a); return; }
  if (s.phase === 'up') { if (s.t >= UP) end(a); return; }
  const there = Math.hypot(a.x - s.x, a.y - s.y) < 0.12;
  if (!there) wl.stepToward(a, s.x, s.y, sp * (s.phase === 'dive' ? 0.5 : 0.9));
  if (s.phase === 'dive') { if (s.t >= DIVE) { s.phase = 'under'; s.t = 0; s.T = UNDER[0] + (UNDER[1] - UNDER[0]) * simRandom(); } }
  else if (s.t >= s.T && (s.t >= s.T + LONGER || !danger(wl, a, CLOSE))) { s.phase = 'up'; s.t = 0; }
}

// At a decision (chooseTarget): up again with the danger still about, it keeps to the water. True when it stays.
export function slapChoose(wl, a) {
  if (!(a.slapHold > a.age)) return false;
  if (!(swimDepth(wl.game.world, a.x, a.y) >= DEEP) || !danger(wl, a, SEE + 1)) { a.slapHold = 0; return false; }
  a.state = 'idle'; a.path = null; a.wait = 0.8 + simRandom();
  return true;
}
