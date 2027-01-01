// Home ranges: each resident land mammal settles a home of its own and remembers the nearest
// water it can reach from there. Settling weighs habitat against the homes its own kind already
// hold, so a population spreads over its habitat, and each animal's "nearest water" starts from
// its own home rather than from wherever it happens to stand. Water trips follow a remembered
// route, so repeated trips wear a trail. Decision 0013.
import { drinkable, inReach } from './animal-positioning.js';
import { clamp, F } from '../config.js';
import { hash2 } from '../rng.js';
import { passable } from './animal-terrain.js';
import { travelSpeed } from './climb-pace.js';
import { followRoute, preferTrailPath } from './animal-trails.js';
import { hasTerritory } from './animal-territory.js';
import { bedOf } from './hunter-rounds.js';
import { riskAt, safety } from './predation-risk.js';
import { simRandom } from './sim-random.js';

// Residents: land mammals that walk to water. Migrants keep migrating; river patrollers keep patrolling.
export function homeEligible(wl, def) {
  return wl.drinks(def) && (def.move === 'ground' || def.move === 'semi') && !def.crossing && !def.patrol && !def.reef;
}
// Game-scale radius in tiles (a tile is about 8 m on the PNW farm): a rabbit about 5, a deer about 7,
// a cougar or bear 16, the largest that fits the farm.
export const homeRadius = def => clamp(2 + Math.sqrt(def.hr) * 0.7, 4, 16);
// How far it will walk for a drink grows faster than its home core: big animals range widely,
// and a bear's or cougar's real range covers the whole farm and more.
export const waterReach = def => clamp(Math.sqrt(def.hr) * 2, 6, 40) * (def.behavior.water?.reach ?? 1);
const at = (w, j) => [j % w.w + 0.5, (j / w.w | 0) + 0.5];
const dist = (w, i, j) => Math.hypot(i % w.w - j % w.w, (i / w.w | 0) - (j / w.w | 0));

// Who holds a home: an independent adult, or the leader of its herd/family. Followers go where
// their leader goes; the young stay with their mother.
function holder(wl, a, def) {
  if (a.leaving || a.juvenile || a.mom != null || a.visit || a.passUntil != null || a.trip != null) return false;
  if ((def.herd || def.familyHerd) && wl.herdLeader(a) !== a) return false;
  return homeEligible(wl, def);
}

// Keep a valid home, settling one when there is none. Returns the home, or null.
export function ensureHome(wl, a, def) {
  if (!holder(wl, a, def)) { if (a.home && a.trip == null && !a.leaving && !a.visit && a.passUntil == null) a.home = null; return null; }
  const w = wl.game.world, map = wl.suit[a.sp];
  let h = a.home;
  const ok = j => Number.isInteger(j) && j >= 0 && j < w.n && !w.fire[j] && passable(w, j, a) && map[j] > 0.1;
  // An established feed-and-rest range (deer, elk, large grazers) or a defended territory is its home.
  const r = homeRadius(def);
  let center = -1, radius = r;
  if (a.range && ok(a.range.rest)) { center = a.range.rest; radius = Math.max(r, dist(w, a.range.feed, a.range.rest) + 3); }
  if (center < 0 && def.damBuilder) center = colonyDam(w, a, j => !w.fire[j] && passable(w, j, a), Math.ceil(r * 3));
  if (center < 0 && hasTerritory(wl, a, def)) center = a.territory.home;
  if (center < 0 && ok(bedOf(def, a))) center = a.rounds.bed; // (one that travels: where it is lying up)
  if (center >= 0) {
    if (!h || h.center !== center) { h = a.home = { center, r: radius, water: null, waterRoute: null, back: false }; }
    else h.r = radius;
    return h;
  }
  // A home where its kind keeps being caught is given up (after kills, not a single scare).
  if (h && ok(h.center) && riskAt(wl, a.sp, h.center) > 1.2 && a.age >= (a.homeAfter || 0)) h = a.home = null;
  if (h && ok(h.center)) return h;
  if (a.age < (a.homeAfter || 0)) return (a.home = null);
  a.homeAfter = a.age + 5;
  const j = settle(wl, a, def, r);
  a.home = j < 0 ? null : { center: j, r, water: null, waterRoute: null, back: false };
  return a.home;
}

// A dam builder lives at its colony's pond: its home is the nearest standing dam within reach, so
// the family stays round the dam it keeps up rather than spreading along the creek (0034). -1: none.
function colonyDam(w, a, ok, reach) {
  const x = Math.floor(a.x), y = Math.floor(a.y);
  let best = -1, bd = reach * reach;
  for (let yy = Math.max(0, y - reach); yy <= Math.min(w.h - 1, y + reach); yy++) for (let xx = Math.max(0, x - reach); xx <= Math.min(w.w - 1, x + reach); xx++) {
    const j = yy * w.w + xx, d = (xx - x) ** 2 + (yy - y) ** 2;
    if (w.feature[j] === F.DAM && !(w.marks[j] & 4) && d <= bd && ok(j)) { best = j; bd = d; }
  }
  return best;
}

// Choose a home center within a bounded search: good habitat around it, little overlap with
// the homes its own kind already hold, and not far from where it is now.
let seen = null, queue = null, steps = null, stampN = 0;
function settle(wl, a, def, r) {
  const w = wl.game.world, map = wl.suit[a.sp], W = w.w;
  const x0 = Math.floor(a.x), y0 = Math.floor(a.y);
  if (!w.inb(x0, y0)) return -1;
  if (!seen || seen.length < w.n) { seen = new Int32Array(w.n); queue = new Int32Array(w.n); }
  const box = Math.ceil(r * 3 + 6), homes = [];
  for (const o of wl.agents) {
    if (o === a || o.sp !== a.sp || o.leaving || !o.home) continue;
    const [cx, cy] = at(w, o.home.center);
    if (Math.abs(cx - x0) < box + 2 * r && Math.abs(cy - y0) < box + 2 * r) homes.push(cx, cy, o.home.r);
  }
  // (an amphibious animal's home follows its water, and a creek is a line, not a patch: each arm
  // counts the best water along it, not only at its end, so a channel can hold a crocodile: 0025)
  const along = a.move === 'semi', reach = Math.max(1, Math.round(r * 0.5));
  const core = (x, y) => { // habitat across the core of a home, not just its central tile
    let s = w.inb(x, y) ? map[w.idx(x, y)] : 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let best = 0;
      if (!along) { const xx = Math.round(x + dx * r * 0.5), yy = Math.round(y + dy * r * 0.5); if (w.inb(xx, yy)) best = map[w.idx(xx, yy)]; }
      else for (let k = 1; k <= reach; k++) {
        const xx = x + dx * k, yy = y + dy * k;
        if (w.inb(xx, yy)) best = Math.max(best, map[w.idx(xx, yy)]);
      }
      s += best;
    }
    return s / 5;
  };
  const start = w.idx(x0, y0); stampN++;
  let head = 0, tail = 0, best = -1, bs = 0;
  queue[tail++] = start; seen[start] = stampN;
  while (head < tail && tail < 2500) {
    const i = queue[head++], x = i % W, y = (i / W) | 0;
    if (map[i] > 0.25) {
      let overlap = 0;
      for (let k = 0; k < homes.length; k += 3) {
        const d = Math.hypot(homes[k] - x - 0.5, homes[k + 1] - y - 0.5), reach = r + homes[k + 2];
        if (d < reach) overlap += 1 - d / reach;
      }
      const d = Math.hypot(x - x0, y - y0);
      const sc = core(x, y) * safety(wl, a.sp, i) / (1 + 2 * overlap) / (1 + 0.04 * d) * (0.85 + 0.3 * hash2(i, a.id, 1301));
      if (sc > bs) { bs = sc; best = i; }
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx, yy = y + dy;
      if (!w.inb(xx, yy) || Math.abs(xx - x0) > box || Math.abs(yy - y0) > box) continue;
      const j = w.idx(xx, yy);
      if (seen[j] === stampN || w.fire[j] || !passable(w, j, a)) continue;
      seen[j] = stampN; queue[tail++] = j;
    }
  }
  return best;
}

// The home's drinking place: the nearest bank reachable from the home's center within the
// species' reach, or -1 when there is none (rechecked now and then: the player may dig a pond).
const bankOk = (wl, a, j) => j >= 0 && wl.game.world.distWater[j] <= 1 && passable(wl.game.world, j, a) && inReach(wl.bankSpot(a, j));
export function homeWater(wl, a, def) {
  const h = a.home, w = wl.game.world;
  if (!h) return -1;
  if (h.water != null && h.water >= 0 && !(w.distWater[h.water] <= 1 && passable(w, h.water, a))) h.water = null;
  if (h.water === -1 && a.age >= (h.waterCheck || 0)) h.water = null;
  // (an ambush at its drinking spot: look again, now and then, while the memory lasts)
  if (h.water != null && h.water >= 0 && riskAt(wl, a.sp, h.water) > 1 && a.age >= (h.waterCheck || 0)) { h.water = null; h.waterCheck = a.age + 10; }
  if (h.water != null) return h.water;
  h.waterRoute = null;
  const reach = waterReach(def), W = w.w, c = h.center, cx = c % W, cy = (c / W) | 0;
  if (!seen || seen.length < w.n) { seen = new Int32Array(w.n); queue = new Int32Array(w.n); }
  if (!steps || steps.length < w.n) steps = new Int16Array(w.n);
  stampN++;
  // The nearest bank, unless its kind has been ambushed there and a safer one is only a little further.
  let head = 0, tail = 0, found = -1, best = Infinity, stop = Infinity;
  queue[tail++] = c; seen[c] = stampN; steps[c] = 0;
  while (head < tail) {
    const i = queue[head++], x = i % W, y = (i / W) | 0;
    if (steps[i] > stop) break;
    if (bankOk(wl, a, i)) {
      const sc = steps[i] + 6 * riskAt(wl, a.sp, i);
      if (sc < best) { best = sc; found = i; }
      if (stop === Infinity) stop = steps[i] + 4;
      continue;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx, yy = y + dy;
      if (!w.inb(xx, yy) || Math.hypot(xx - cx, yy - cy) > reach) continue;
      const j = w.idx(xx, yy);
      if (seen[j] === stampN || w.fire[j] || !passable(w, j, a)) continue;
      seen[j] = stampN; steps[j] = steps[i] + 1; queue[tail++] = j;
    }
  }
  h.water = found;
  if (found < 0) h.waterCheck = a.age + 20;
  return found;
}

// How long between drinks: a water trip (there and back, plus the drink) may take only the
// species' share of the animal's time. Far water means rarer, not endless, trips.
export function drinkEvery(wl, a, def) {
  // (a follower in a herd that lives in its water, move 'semi', holds no home of its own: it drinks on
  // its leader's home's pace, or a hippo lying in its pool sips at the bank beside it every few days.
  // A walking herd's followers keep their own pace, so they drink when the herd reaches a bank:
  // 2026-11-24, ideas phone-creeks-fish s5b)
  const lead = !a.home && a.herdOf != null && def.move === 'semi' ? wl.ids?.get(a.herdOf) : null, owner = lead?.home ? lead : a;
  const base = def.drinkEvery ?? 5 + (a.id % 5), h = owner.home, w = wl.game.world;
  const drink = def.familyHerd ? 1.2 : 3.5, share = def.behavior.water?.share ?? 0.08;
  if (def.move === 'fly') return Math.max(base, drink / share); // (a flight to water is quick; the drink is what takes time)
  if (!h || homeWater(wl, owner, def) < 0) return base;
  const travel = dist(w, h.center, h.water) / Math.max(0.2, travelSpeed(def));
  return Math.max(base, (2 * travel + drink) / share);
}

// Walk to the home's drinking place along its remembered route. Returns true if walking (or
// waiting a turn at a busy bank), false if there is no water within reach.
export function walkToWater(wl, a, def) {
  const water = homeWater(wl, a, def), h = a.home, w = wl.game.world;
  if (water < 0) return false;
  const [wx, wy] = at(w, water), visit = j => !w.fire[j];
  if (Math.hypot(a.x - wx, a.y - wy) < 3) {
    // At its drinking place but the spot is taken: a free spot along the same stretch, or wait a turn.
    if (wl.pathTo(a, j => dist(w, j, water) <= 3 && w.distWater[j] <= 1 && drinkable(wl.bankSpot(a, j)), 120, null, visit)) { a.waterTrip = true; return true; }
    a.wait = 0.5 + simRandom(); return true;
  }
  if (followRoute(wl, a, h.waterRoute, true, Math.max(6, h.r))) { a.waterTrip = true; return true; }
  // Learn the route from the home's center, so later trips from anywhere in the home join it.
  const [cx, cy] = at(w, h.center), probe = { ...a, x: cx, y: cy, path: null };
  if (wl.pathTo(probe, j => j === water, 4000, null, visit)) {
    probe.path = preferTrailPath(wl, probe, def, probe.path, visit, passable, true);
    h.waterRoute = [h.center, ...probe.path.slice().reverse()];
    if (followRoute(wl, a, h.waterRoute, true, Math.max(6, h.r))) { a.waterTrip = true; return true; }
  }
  if (wl.pathTo(a, j => j === water, 4000, null, visit)) { a.waterTrip = true; return true; }
  h.water = -1; h.waterCheck = a.age + 20; // cut off since it was chosen
  return false;
}

// Head home: back from the water along the same route, or back from wherever a hunt, a scare
// or a chase took it. Returns true if it set off.
export function homeChoose(wl, a, def) {
  const h = a.home, w = wl.game.world;
  // (in the rut a bull's harem, not his home, decides where he and his cows go)
  if (!h || bedOf(def, a) >= 0 || a.leaving || a.follow || a.drinkT || a.rutActive || a.haremOf != null) return false;
  const [cx, cy] = at(w, h.center), d = Math.hypot(a.x - cx, a.y - cy), back = h.back;
  h.back = false;
  if (back ? d < h.r * 0.6 : d < h.r * 1.5) return false;
  if (back && followRoute(wl, a, h.waterRoute, false, 4)) { a.trip = null; return true; }
  const goal = Math.max(1.5, h.r * 0.6);
  if (wl.pathTo(a, (j, x, y) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < goal, 4000)) { a.trip = null; return true; }
  a.home = null; a.homeAfter = a.age + 5; // cut off from home: settle somewhere it can reach
  return false;
}

// Local wandering keeps mostly within the home.
export function homeFalloff(w, a, i) {
  const h = a.home;
  if (!h || a.rutActive || a.haremOf != null) return 1;
  const d = dist(w, i, h.center);
  return d <= h.r ? 1 : 1 / (1 + (d - h.r) * 0.7);
}
