// Jays and squirrels acting out the acorn caches the plants make (idea batch flight-acorns s4).
//
// sim/acorns.js decides, once a day in September and October, which acorns get carried off and
// where each is buried, and logs the newest caches (cacheSpots). This shows a few of them being
// made: an animal with the `caches` trait goes to the oak a cache came from, picks up an acorn, takes
// it to the cache's tile and buries it. A Steller's jay plucks it in the crown and flies off with it
// in its bill, comes down on open ground and hammers it into the soil or under the leaf litter
// (Bossema 1979); a squirrel takes one from the ground under the oak, runs off with it in its teeth,
// scrapes a quick hole, pushes it in and pats it over. More of this in a mast year, little in a lean
// one. The log stays the source of truth: acting it out plants nothing (the cache's seedling, if
// any, was already settled by the plants), and costs nothing per acorn or per frame.
//
// The errand is a.acorn = { phase, from, to, t, T }: 'fetch' (on the way to the oak), 'pick' (at it),
// 'carry' (on the way to the cache), 'bury'. The two legs are ordinary flights and walks (states
// 'fly' and 'walk'), so the steering, trunks, flight clearance and trails all apply as usual; the
// stops at either end are the state 'stash' (animal-states.js), stepped here by cacheUpdate.
import { trait } from '../data/animal-kinds.js';
import { isWater } from '../config.js';
import { ACORN_MONTHS, mastCrop, cacheSpots } from './acorns.js';
import { passable } from './animal-terrain.js';
import { facePoint } from './animal-positioning.js';
import { danger } from './climbers.js';
import { simRandom } from './sim-random.js';

export const MAX_RUNS = 6; // errands under way on the map at once: a few animals at a time
const ODDS = 0.3; // at a decision in the acorn months, times the year's crop (0.15 lean, 0.65, 2.4 mast)
const FRESH = 5; // days a logged cache stays worth acting out
const REACH = { fly: 40, ground: 15 }; // how far off (tiles) an animal goes for an oak: a jay ranges far, a squirrel keeps to its patch
const tileOf = (w, x, y) => w.inb(Math.floor(x), Math.floor(y)) ? w.idx(Math.floor(x), Math.floor(y)) : -1;
const flier = a => a.move === 'fly';
const oakAt = (w, i) => !!(w.tree[i] && w.treeG[i] > 0.6 && w.catalog.plants[w.tree[i]]?.cached) && !w.fire[i];
const burial = (w, i) => i >= 0 && !isWater(w.terrain[i]) && !w.fire[i];
// (near enough: settle nudges a walker off the oak's trunk, steering.js)
const atTile = (w, a, i) => Math.hypot(a.x - (i % w.w + 0.5), a.y - ((i / w.w | 0) + 0.5)) < 1.5;

/** An errand under way (the drawing reads it: the acorn in the bill or mouth). */
export const carrying = a => !!a.acorn && !a.leaving && (a.acorn.phase === 'carry' || a.acorn.phase === 'pick' && a.acorn.t < a.acorn.T * 0.4);

// At a decision (chooseTarget): now and then in the acorn months, a cacher sets off to act out a
// fresh cache of its own species near it. True when it has set off.
export function acornChoose(wl, a, def) {
  const reach = trait(def, 'caches'), g = wl.game;
  if (!reach || a.leaving || a.juvenile || !ACORN_MONTHS.includes(g.month)) return false;
  if (simRandom() >= ODDS * mastCrop(g)) return false;
  const log = cacheSpots(g.world);
  if (!log?.length || danger(wl, a)) return false;
  let busy = 0;
  for (const o of wl.agents) if (o.acorn && ++busy >= MAX_RUNS) return false;
  const w = g.world, ground = !flier(a), R = REACH[ground ? 'ground' : 'fly'];
  for (let k = log.length - 1; k >= 0; k--) {
    const c = log[k];
    if (c.by !== def.key || c.taken || c.day < g.day - FRESH) continue;
    const ox = c.from % w.w + 0.5, oy = (c.from / w.w | 0) + 0.5;
    if (Math.abs(ox - a.x) > R || Math.abs(oy - a.y) > R || !oakAt(w, c.from) || !burial(w, c.to)) continue;
    if (ground && !passable(w, c.to, { key: a.key, move: 'ground' })) continue;
    if (!setOff(wl, a, c.from)) return false;
    c.taken = a.id;
    a.acorn = { phase: 'fetch', from: c.from, to: c.to, t: 0, T: 0 };
    return true;
  }
  return false;
}

// Off to tile i: a flier flies there, a squirrel comes down (if it's up a tree) and runs.
function setOff(wl, a, i) {
  const w = wl.game.world;
  // (nothing else's goal left to fire when the leg ends: the arrive hooks run before acornArrive)
  a.climb = null; a.goal = null; a.greet = null; a.birdGoal = null; a.forageGoal = null; a.bout = null; a.trip = null;
  if (flier(a)) {
    a.bird = null; a.birdGround = false; a.path = null;
    a.tx = i % w.w + 0.3 + simRandom() * 0.4; a.ty = (i / w.w | 0) + 0.3 + simRandom() * 0.4;
    a.state = 'fly'; a.flying = true;
    return true;
  }
  const was = a.move;
  a.move = 'ground'; a.cache = null; a.gapTo = null;
  if (wl.pathTo(a, j => j === i, 900)) return true;
  a.move = was;
  return false;
}

// A walk or a flight has ended (walkStep and the 'fly' landing call this, beside the other arrive
// hooks): at the oak it picks an acorn up, at the cache it buries it; anywhere else the errand is off.
export function acornArrive(wl, a) {
  const c = a.acorn;
  if (!c) return;
  if (a.state !== 'idle') { a.acorn = null; return; } // (another hook took over first)
  const w = wl.game.world;
  const goal = c.phase === 'fetch' ? c.from : c.phase === 'carry' ? c.to : -1;
  if (goal < 0 || !atTile(w, a, goal) || (c.phase === 'fetch' ? !oakAt(w, goal) : !burial(w, goal))) { a.acorn = null; return; }
  c.phase = c.phase === 'fetch' ? 'pick' : 'bury';
  c.T = c.t = c.phase === 'pick' ? 1.2 + simRandom() * 0.8 : flier(a) ? 2 + simRandom() : 3 + simRandom() * 2;
  a.state = 'stash'; a.path = null; a.wait = 0;
  if (flier(a)) { a.flying = false; a.birdGround = c.phase === 'bury'; a.bird = null; } // (a jay picks in the crown and buries on the ground)
  if (c.phase === 'bury') facePoint(a, a.x + Math.cos(a.heading ?? 0), a.y + Math.sin(a.heading ?? 0));
}

// The state 'stash' (named apart from the climbers' own a.cache nose-down pause): stopped at the oak or at the cache.
export function cacheUpdate(wl, a, def, dt) {
  const c = a.acorn;
  if (!c || (c.phase !== 'pick' && c.phase !== 'bury')) { a.acorn = null; a.state = 'idle'; a.wait = 0; return; }
  if (flier(a)) a.alt = Math.max(0, (a.alt || 0) - dt * 3);
  if ((c.t -= dt) > 0) return;
  if (c.phase === 'pick') {
    c.phase = 'carry'; c.t = c.T = 0;
    if (setOff(wl, a, c.to)) return;
    a.acorn = null; a.state = 'idle'; a.wait = 0.5; return;
  }
  a.acorn = null; a.state = 'idle'; a.wait = 0.5 + simRandom();
}
