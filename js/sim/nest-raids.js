// Nest raids: a hunter with the trait raidsNests (a pine marten, animal-kinds.js) takes eggs and
// chicks from birds' nests in spring, as real martens do: only from nests it can climb to (a cup in
// a tree or bush, a hole in a trunk, snag or nest box, a platform on a crown: not the ground nests
// and bank burrows), only within its reach, and only some of them. A raided nest ends there: its
// record gets `raided` (the calendar day), and nestPhase (bird-nests.js) reads it as empty from that
// day, so the parents stop tending it, no chicks are drawn and it fades as an empty nest does.
// Births stay as they were (decision 0064: nests never change who breeds), so raids are behaviour
// and drawing, never a cut in birds.
//
// The trip is an ordinary walk (a.climb 'raid', a.raid the nesting bird's id) ended by
// climberArrive (climbers.js), so no new a.state. raidAfter (saved) spaces the raids out.
import { trait } from '../data/animal-kinds.js';
import { calendar, nestPhase, SIT, LEAVE } from './bird-nests.js';
import { F, DAYS_PER_MONTH } from '../config.js';
import { paceNow } from './climb-pace.js';
import { facePoint } from './animal-positioning.js';
import { simRandom } from './sim-random.js';

const RAID_TYPES = new Set(['cup', 'hole', 'platform']); // (climbable: nestType's tree and cavity nests)
export const RAID_REACH = 12; // tiles: nests it finds about its wood
const FIND = 0.6; // the chance it finds the nearest nest in reach on a try (nests are hidden; only some are found)
const REST = [3, 6]; // days before it goes after another nest (it hunts and forages in between)
const MEAL = 4; // days off its hunger: a clutch of eggs or a brood of chicks is a good meal, not a full one
const TRIP = 0.6; // its pace over the way it takes, against the straight line (round trunks, along limbs)
const HUNGER = 3; // days since its last meal before it takes eggs it finds (not only when hungry enough to hunt: a
// hungry-only raider met a nest's six days of eggs and chicks at hardly one decision)

// Eggs or chicks in it now: the parents are sitting or feeding.
export const raidable = (nest, t) => !!nest && nest.raided == null && RAID_TYPES.has(nest.type) &&
  ['sit', 'chicks'].includes(nestPhase(nest, t)?.phase);

const tileOf = (w, a) => { const x = Math.floor(a.x), y = Math.floor(a.y); return w.inb(x, y) ? w.idx(x, y) : -1; };
const climbTile = (w, i) => !!(w.tree[i] && w.treeG[i] > 0.45) || w.feature[i] === F.SNAG;

// At a decision, once it has digested its last meal: off to the nearest nest in reach with eggs or
// chicks, now and then (the raidsNests share of such decisions). True if it is on its way.
export function raidChoose(wl, a, def) {
  const share = trait(def, 'raidsNests');
  if (!share || a.leaving || a.juvenile || a.state === 'dormant' || (a.hunger || 0) < HUNGER || a.age < (a.raidAfter || 0)) return false;
  const g = wl.game, w = g.world, t = calendar(g);
  let best = null, bd = RAID_REACH * RAID_REACH;
  // (only a nest it can get to before its chicks have flown: a marten covers a few tiles a day on the
  // animals' clock and a nest holds eggs and chicks for about six days of its ten, so a first version
  // set off for nests 5-8 tiles away and found five in six empty when it got there)
  const pace = paceNow(def, a) * TRIP;
  for (const o of wl.agents) {
    if (o === a || o.leaving || !raidable(o.nest, t)) continue;
    const d = (o.nest.x - a.x) ** 2 + (o.nest.y - a.y) ** 2, left = DAYS_PER_MONTH - (t - o.nest.start);
    if (d >= bd || Math.sqrt(d) / pace > left - 0.5) continue;
    // (a duck's brood that has left the nest is out on the water with her: bird-nests.js leadBrood)
    if (trait(g.catalog.animals[o.sp], 'leadsBrood') && t - o.nest.start - SIT >= LEAVE) continue;
    bd = d; best = o;
  }
  if (!best || simRandom() > share) return false;
  // (it doesn't find every nest: a miss and it goes on with its hunting for a day before looking again)
  if (simRandom() > FIND) { a.raidAfter = a.age + 1; return false; }
  const to = best.nest.i, was = a.move;
  // through the crowns if the nest's tree joins its own, else down and over the ground to it
  let ok = a.move === 'tree' && climbTile(w, to) && wl.pathTo(a, j => j === to, 1500);
  if (!ok) { a.move = 'ground'; ok = wl.pathTo(a, j => j === to, 1500); }
  if (!ok) { a.move = was; a.raidAfter = a.age + 1; return false; }
  a.gapTo = null; a.cache = null; a.climb = 'raid'; a.raid = best.id;
  a.raidAfter = a.age + REST[0] + simRandom() * (REST[1] - REST[0]);
  return true;
}

// At the end of the walk (climberArrive): up to the nest and the eggs or chicks eaten there.
export function raidArrive(wl, a) {
  const o = wl.ids.get(a.raid), w = wl.game.world, i = tileOf(w, a), t = calendar(wl.game);
  a.raid = null;
  if (climbTile(w, i)) { a.move = 'tree'; a.gapTo = null; } // (up the trunk to it)
  if (!o || o.leaving || !o.nest || o.nest.i !== i || !raidable(o.nest, t)) return;
  o.nest = { ...o.nest, raided: t }; // (a nest record is replaced, never changed in place: 0064)
  a.hunger = Math.max(0, (a.hunger || 0) - MEAL);
  a.wait = 0.3 + simRandom() * 0.4; // (it stays at the nest a while, eating)
  facePoint(a, o.nest.x, o.nest.y);
  wl.raids = (wl.raids || 0) + 1; // (a count for the probes and checks: not saved)
}
