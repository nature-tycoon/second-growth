// Birds' nests in spring (idea batch grazing-necks s5): drawn on the existing breeding timing,
// never changing who breeds or how many (births stay in wildlife-population.js, untouched).
//
// Each species nests in the month before its first breed month (nestMonth), so its chicks fledge
// at the month's end, just as the population's monthly tick adds the young; a migrant that only
// arrives in its first breed month nests in that month instead. Over that month a resident adult
// female (about one bird a pair) builds, sits, then feeds chicks:
//   build  carriers (cup and platform nests) fly back and forth with a twig or grass in the bill;
//          hole, ground and bank nesters dig or shape theirs with long stays at it
//   sit    long still stays on the nest (in a hole: out of sight inside)
//   chicks short visits, flying in with food (not ducks: their ducklings feed themselves)
// After that the nest is left empty and fades over EMPTY months. The nest is a.nest, a record made
// once a year and replaced, never changed in place (undo snapshots share it: decision 0060's rule);
// everything else lives in a.bird and a.birdGoal (load, inside), which every interruption clears.
//
// Where each kind nests is the trait nestType (animal-kinds.js): 'cup' in a tree fork or a shrub,
// 'platform' of sticks high in a tall tree, 'hole' in a snag, a big trunk or a nest box, 'ground'
// a scrape or bowl (near water for waterfowl and waders), 'bank' a burrow in a creek bank;
// false for a bird that builds none (the cuckoo lays in other birds' nests).
//
// Two kinds of nester go further (idea batch cud-and-squirrels s4):
//   leadsBrood (ducks)   the ducklings leave the nest about LEAVE after hatching: the hen walks
//                        them to the nearest water and paddles about with them there; the brood
//                        itself is drawing only (render3d/bird-nests.js), births stay as they were
//   colonial (herons, egrets, storks)  nest together, up to COLONY_SLOTS platforms a tree in one
//                        tall stand near water (a heronry); the platforms stand the year round
//                        (COLONY_STAY) and the birds come back to the same stand while it stands
import { trait, NEST_TYPES } from '../data/animal-kinds.js';
import { isMale, preyFor } from '../data/animals.js';
import { DAYS_PER_MONTH, DAYS_PER_YEAR, F, isWater, lifeAge } from '../config.js';
import { passable } from './animal-terrain.js';
import { treeTrunk, shrubSpot, dryPoint, snagPose, snagTop } from './ground-obstacles.js';
import { visibleLevel, groundAt } from './waterline.js';
import { simRandom } from './sim-random.js';
import { hold, flyTo, nearby, isBird, birdAlarm } from './bird-behavior.js';
import { huntHunger } from '../data/animal-activity.js';

export { NEST_TYPES };
// phases over the nest month, in calendar days from its start
export const BUILD = 3.5, SIT = 6.5;
export const EMPTY = 3; // months the empty nest stays after fledging, fading through the last
export const COLONY_STAY = 11; // months a colony's empty platform stands: till the next spring's (nest.stay)
export const COLONY_SLOTS = 4; // platforms one tree in a heronry holds
const COLONY_REACH = 80; // tiles a colonial bird will go to join its colony (herons fly 10 km and more from a heronry to feed)
export const LEAVE = 0.4; // days after hatching a duck's brood leaves the nest (about a day, on the month's scale)
export const RAISE = 20; // days a duck's brood stays with her after hatching (nest.raise): real ducklings follow the hen 50-60 days, two months
const BROOD_NEAR = 3, HOLE_NEAR = 8, NEST_REACH = 16; // tiles: how near her water a duck's nest is, on the ground or in a tree hole, and how far she looks for a site
export const BROOD_PACE = 0.3; // a hen's pace walking or paddling with her brood, of her own (animals.js)
const BUSY = { build: 0.85, sit: 0.9, chicks: 0.85 }; // share of decisions given to the nest
const CARRIES = new Set(['cup', 'platform']); // nest builders that carry twigs and grass to it

// (the species' own nestType first, then a cavity nester's hole, then its kind's default: a wood
// duck, a duck that nests in a tree hole, isn't given its kind's ground scrape)
export function nestType(def) {
  if (def.nestType !== undefined) return def.nestType || null;
  return trait(def, 'nestHole') ? 'hole' : trait(def, 'nestType') || null;
}

// The first month of the species' first run of breed months (a run wrapping the year's end starts
// at its own first month: an owl breeding [11, 0] starts in 11).
function firstBreed(def) {
  const b = def.breed;
  if (!b?.length) return -1;
  for (const m of b) if (!b.includes((m + 11) % 12)) return m;
  return b[0];
}
export function nestMonth(def) {
  const b = firstBreed(def);
  if (b < 0) return -1;
  const before = (b + 11) % 12;
  return !def.season || def.season.includes(before) ? before : b;
}

// The calendar now, in days (the day under way plus how far through it the clock is).
export const calendar = game => game.day + Math.min(1, game.acc || 0);

// A nest's phase at calendar day t: 'build', 'sit', 'chicks', 'empty' (u: 0 just left, 1 gone), or
// null once it has gone. k is the day of the nest month.
export function nestPhase(nest, t) {
  const k = t - nest.start;
  if (k < 0) return null;
  // (raided by a pine marten, nest-raids.js: empty from that day, fading as any empty nest does)
  if (nest.raided != null && t >= nest.raided) {
    const u = (t - nest.raided) / ((nest.stay || EMPTY) * DAYS_PER_MONTH);
    return u < 1 ? { phase: 'empty', u, raided: true } : null;
  }
  if (k < BUILD) return { phase: 'build', u: k / BUILD };
  if (k < SIT) return { phase: 'sit', u: (k - BUILD) / (SIT - BUILD) };
  const fledge = nest.raise ? SIT + nest.raise : DAYS_PER_MONTH; // (a duck's brood stays with her past the nest month: RAISE)
  if (k < fledge) return { phase: 'chicks', u: (k - SIT) / (fledge - SIT) };
  const u = (k - fledge) / ((nest.stay || EMPTY) * DAYS_PER_MONTH);
  return u < 1 ? { phase: 'empty', u } : null;
}

// A big snag, for a platform on its broken top (trait snagNest: Sussex's white storks nest on dead
// oaks): the dead wood of a big tree (or one the map or player put there), not a storm's stub or
// rotted short, with no grown tree sharing the tile.
const BIG_TREE_M = 25, BIG_SNAG = 0.75; // (the dead tree's height in metres; the least of snagPose's height)
export const onSnag = (w, i) => w.feature[i] === F.SNAG && !(w.tree[i] && w.treeG[i] > 0.5);
function bigSnag(w, i) {
  if (!onSnag(w, i)) return false;
  const wood = w.catalog.plants[w.deadwoodId[i]];
  return (!wood || wood.heightM >= BIG_TREE_M) && snagPose(w, i % w.w, i / w.w | 0, i)[2] >= BIG_SNAG;
}

// Where a nest of this type can go.
export function nestSiteOk(w, i, type, def) {
  if (i < 0 || w.fire[i]) return false;
  const dry = !isWater(w.terrain[i]) && w.struct[i] < 0;
  switch (type) {
    case 'hole': return w.feature[i] === F.NESTBOX || w.feature[i] === F.SNAG || w.tree[i] && w.treeG[i] > 0.85;
    case 'platform': return w.tree[i] && w.treeG[i] > 0.85 && !!treeTrunk(w, i % w.w, i / w.w | 0) || !!trait(def, 'snagNest') && bigSnag(w, i);
    case 'ground': return dry && !w.tree[i] && w.feature[i] !== F.SNAG && w.feature[i] !== F.NESTBOX &&
      (!(trait(def, 'floats') || trait(def, 'wades')) || w.distWater[i] <= 3);
    case 'bank': return dry && w.distWater[i] === 1 && !w.tree[i];
    default: return w.tree[i] && w.treeG[i] > 0.55 || w.shrub[i] && w.shrubG[i] > 0.6;
  }
}

// The bird that builds: a resident adult female of a nesting bird.
export function nester(game, a, def) {
  return isBird(def) && !!nestType(def) && !a.leaving && !a.passing && a.passUntil == null && !a.juvenile &&
    a.state !== 'dormant' && lifeAge(a) >= (def.mature || 0) * DAYS_PER_YEAR && !isMale(def, a);
}

// A burrow on a bank tile: { x, y } where its bird stands and `face`, the way to the water (radians),
// with the burrow's mouth MOUTH further on. The drawn water covers most of a bank tile (waterline.js),
// so both are kept above it, as near the water as is dry, on a steep side for choice and out from under
// the tile's bush, which would hide them. null when no spot is dry; with `any`, the highest ground
// then (an old save's nest on a tile with no dry bank).
export const MOUTH = 0.12;
const LIP = 0.08; // (how far above the drawn water the mouth is, in height levels)
export function bankLip(w, i, any = false) {
  const x = i % w.w, y = i / w.w | 0, L = visibleLevel(w, x, y) ?? -Infinity;
  const bush = w.shrub[i] ? dryPoint(w, x, y, ...shrubSpot(x, y, w.catalog.plants[w.shrub[i]], false)) : null; // (as flora.js draws it)
  let best = null, score = -Infinity, high = null, top = -Infinity;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!w.inb(x + dx, y + dy) || !isWater(w.terrain[w.idx(x + dx, y + dy)])) continue;
    const face = Math.atan2(dy, dx);
    for (const s of [0, 0.15, -0.15, 0.3, -0.3]) for (let t = 0.44; t >= -0.32; t -= 0.04) { // (t: the mouth, from the water back)
      const mx = x + 0.5 + dx * t + dy * s, my = y + 0.5 + dy * t + dx * s, bx = mx - dx * MOUTH, by = my - dy * MOUTH;
      const gm = Math.min(groundAt(w, mx, my), w.heightAt(mx, my)), gb = Math.min(groundAt(w, bx, by), w.heightAt(bx, by)), low = Math.min(gm, gb);
      if (low > top) { top = low; high = { x: bx, y: by, face }; }
      if (low < L + LIP) continue;
      const v = t * 0.5 + gb - gm - Math.abs(s) * 0.05 - (bush ? 2 * Math.max(0, 0.45 - Math.hypot(mx - bush[0], my - bush[1])) : 0);
      if (v > score) { score = v; best = { x: bx, y: by, face }; }
      break; // (the first dry spot from the water on this line)
    }
  }
  return best || (any ? high : null);
}
// Can a bird start a nest here: nestSiteOk and, for a burrow, a dry bank to dig in. (A nest already
// there asks only nestSiteOk, so an old one is never lost for want of a dry lip.)
export const nestStartOk = (w, i, type, def) => nestSiteOk(w, i, type, def) && (type !== 'bank' || !!bankLip(w, i));
// A nest dug before burrows kept above the drawn water (no `face`) moves to its tile's dry lip when
// the save loads, and its bird with it if it is there or on the way.
export function settleBurrow(w, a) {
  const old = a.nest;
  if (old?.type !== 'bank' || old.face != null) return;
  const lip = bankLip(w, old.i, true);
  if (!lip) return; // (its water is gone)
  a.nest = { ...old, ...lip };
  if (a.state === 'bird' && a.bird?.nest && atNest(a, w)) { a.x = lip.x; a.y = lip.y; }
  else if (a.state === 'fly' && a.birdGoal?.kind === 'nest' && a.birdGoal.i === old.i) { a.tx = lip.x; a.ty = lip.y; }
}

// Where on the tile the bird stands at its nest: just off a tree's trunk for a cup (in a fork) or a
// hole (on the bark), on the trunk's top for a platform, a little off the middle on the ground.
function nestSpot(w, i, type, side, slot = 0) {
  const x = i % w.w, y = i / w.w | 0;
  if (type === 'platform' && onSnag(w, i)) { // (on the snag's broken top, kept on its tile: atNest)
    const bank = !isWater(w.terrain[i]) && w.distWater[i] <= 2 && visibleLevel(w, x, y) != null; // (as flora.js stands it)
    const [sx, sy] = snagTop(w, x, y, i, bank);
    return [Math.min(x + 0.96, Math.max(x + 0.04, sx)), Math.min(y + 0.96, Math.max(y + 0.04, sy))];
  }
  const t = w.tree[i] && treeTrunk(w, x, y);
  if (t && (type === 'cup' || type === 'hole' || type === 'platform')) {
    const off = type === 'platform' ? colonyOff(slot) : t[2] + 0.1; // (render3d/bird-nests.js draws the cup here; chicks sit between it and the bark)
    // (a heronry's outer platform kept on its own tile: the bird is at its nest only there, atNest)
    const keep = (v, lo) => type === 'platform' && slot > 0 ? Math.min(lo + 0.92, Math.max(lo + 0.08, v)) : v;
    return [keep(t[0] + Math.cos(side) * off, x), keep(t[1] + Math.sin(side) * off, y)];
  }
  if (type === 'cup' && !w.tree[i] && w.shrub[i]) { // (in the bush as flora.js draws it, a little off its middle)
    const [bx, by] = shrubSpot(x, y, w.catalog.plants[w.shrub[i]], false);
    return [bx + Math.cos(side) * 0.2, by + Math.sin(side) * 0.2]; // (at its edge, so it shows from one side)
  }
  return [x + 0.3 + (Math.sin(side * 3.1) + 1) * 0.2, y + 0.3 + (Math.cos(side * 2.3) + 1) * 0.2];
}

// The record of this year's nest: tile, type, where on it, its side of the trunk, and how many chicks.
// In a colony, slot is which of the tree's platforms it is (k: 0 on top, the others round the crown
// a little lower, render3d colonyUp) and it stands till next spring (stay).
function makeNest(w, def, a, i, start, slot = null) {
  const type = nestType(def), side = slot != null ? (i * 0.7 + slot * 2.4) % (Math.PI * 2) : ((a.id * 2.399) % (Math.PI * 2));
  const lip = type === 'bank' ? bankLip(w, i, true) : null, [x, y] = lip ? [lip.x, lip.y] : nestSpot(w, i, type, side, slot || 0);
  const [l0, l1] = def.litter || [2, 3];
  // (a duck's brood is drawn at 5-8 ducklings, as real broods are big; her litter, and births, are as before)
  const n = trait(def, 'leadsBrood') ? 5 + a.id % 4 : Math.min(4, Math.max(1, l0 + (a.id % (l1 - l0 + 1))));
  const nest = { i, type, start, x, y, side, n };
  if (lip) nest.face = lip.face;
  if (trait(def, 'leadsBrood')) nest.raise = RAISE;
  if (slot != null) { nest.k = slot; nest.stay = COLONY_STAY; }
  return nest;
}
// How far from the trunk a colony's platform is, in tiles (the first on the top, the rest round it).
export const colonyOff = k => k ? 0.2 + 0.07 * k : 0;

// Colonies: the platforms standing now (any colonial bird's but a's own), by tile, as the set of
// slots taken there.
function colonyTaken(wl, a, t) {
  const taken = new Map();
  for (const b of wl.agents) {
    // (last spring's platform stands for exactly a year, so it ends as this spring's nests begin: it still
    // counts through this spring's building days, or the first heron back never sees the colony)
    if (b === a || !b.nest || b.nest.k == null || b.leaving || !(nestPhase(b.nest, t) || t - b.nest.start < DAYS_PER_YEAR + BUILD)) continue;
    let set = taken.get(b.nest.i);
    if (!set) taken.set(b.nest.i, set = new Set());
    set.add(b.nest.k);
  }
  return taken;
}
// (a tree holds COLONY_SLOTS platforms; a snag's broken top, one)
const freeSlot = (w, taken, i) => {
  const set = taken.get(i), most = onSnag(w, i) ? 1 : COLONY_SLOTS;
  for (let k = 0; k < most; k++) if (!set?.has(k)) return k;
  return -1;
};
// A few tall trees together (a stand to found a colony in).
function tallStand(w, i) {
  const x = i % w.w, y = i / w.w | 0;
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!w.inb(x + dx, y + dy)) continue;
    const j = w.idx(x + dx, y + dy);
    if (w.tree[j] && w.treeG[j] > 0.85) n++;
  }
  return n >= 3;
}
// Where a colonial bird nests: its own tree again while it stands and has room, if it stands in a
// colony; else a tree in the biggest colony in reach (one already holding platforms first, then a
// tall tree beside them), a lone platform's bird too, so colonies gather; else its own lone tree
// again; else it starts a colony in a tall stand near water. [tile, slot], or null.
function colonySite(wl, a, ok, t) {
  const w = wl.game.world, taken = colonyTaken(wl, a, t);
  const near = (i, j) => Math.abs(i % w.w - j % w.w) <= 2 && Math.abs((i / w.w | 0) - (j / w.w | 0)) <= 2;
  const size = i => { let n = 0; for (const [j, set] of taken) if (near(i, j)) n += set.size; return n; };
  const own = a.nest?.k != null ? a.nest.i : -1; // (last spring's platform: not the old breed-month perch, nestSite)
  const ownOk = own >= 0 && ok(own) && freeSlot(w, taken, own) >= 0;
  if (ownOk && size(own) > 0) return [own, freeSlot(w, taken, own)];
  let best = -1, score = Infinity;
  for (const s of taken.keys()) {
    const sx = s % w.w, sy = s / w.w | 0;
    if (Math.hypot(sx + 0.5 - a.x, sy + 0.5 - a.y) > COLONY_REACH) continue;
    const big = size(s);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (!w.inb(sx + dx, sy + dy)) continue;
      const j = w.idx(sx + dx, sy + dy);
      if (!ok(j) || freeSlot(w, taken, j) < 0) continue;
      // (the bigger colony, then a tree that already has platforms, then beside them; a full tree is passed over)
      const v = -4 * big + Math.hypot(sx + dx + 0.5 - a.x, sy + dy + 0.5 - a.y) * 0.05 + (taken.has(j) ? 0 : 2) + simRandom();
      if (v < score) { score = v; best = j; }
    }
  }
  if (best < 0 && ownOk) return [own, freeSlot(w, taken, own)];
  const room = j => ok(j) && freeSlot(w, taken, j) >= 0; // (never a fifth platform on a full tree)
  if (best < 0) best = nearby(wl, a, j => room(j) && w.distWater[j] <= 8 && (tallStand(w, j) || onSnag(w, j)), 16); // (or a big snag, if it nests on them)
  if (best < 0) best = nearby(wl, a, room);
  return best < 0 ? null : [best, freeSlot(w, taken, best)];
}

// A bird at its own nest (on the nest's tile).
export const atNest = (a, w) => !!a.nest && w.idx(Math.floor(a.x), Math.floor(a.y)) === a.nest.i;
// What a parent flies in with: a twig or grass while it builds, food for the chicks.
export const nestLoad = a => a.state === 'fly' && a.birdGoal?.kind === 'nest' ? a.birdGoal.load || null
  : a.state === 'bird' && a.bird?.kind === 'nest' && a.bird.load && a.bird.t > a.bird.T * 0.45 ? a.bird.load : null;
// Out of sight inside a hole nest (the drawing skips it).
// Its own nest is being built, sat on or fed (so the old breed-month perch visit stands aside).
export const nestBusy = (game, a) => { const p = a.nest && nestPhase(a.nest, calendar(game)); return !!p && p.phase !== 'empty'; };
export const insideNest = a => a.state === 'bird' && a.bird?.kind === 'nest' && !!a.bird.inside;

// A duck's brood out of the nest and still with her (LEAVE after hatching, till it is grown: RAISE).
export function broodOut(game, a, def) {
  const nest = a.nest;
  if (!nest || !trait(def, 'leadsBrood')) return false;
  const t = calendar(game);
  return t - nest.start - SIT >= LEAVE && nestPhase(nest, t)?.phase === 'chicks';
}
// Is there water the bird lives on within r tiles? A duck's habitat (def.suit) is water only, while
// its nest is on dry land or in a tree beside it: asked of the nest's own tile, no duck on the
// Pacific Northwest map ever found a site.
function nearHabitat(w, suit, j, r) {
  const x = j % w.w, y = j / w.w | 0;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (w.inb(x + dx, y + dy) && suit[w.idx(x + dx, y + dy)] > 0.05) return true;
  }
  return false;
}

// At a decision (birdChoose): the nest month's work. True when it has set the bird going.
export function nestChoose(wl, a, def) {
  const game = wl.game, w = game.world, m = nestMonth(def);
  const leads = m >= 0 && broodOut(game, a, def); // (a duck's brood outlasts the nest month)
  if (m < 0 || game.month !== m && !leads || !nester(game, a, def) || a.fromFire) return false;
  if (preyFor(def, game) ? a.hunger >= huntHunger(def) : def.carrionSoar && a.hunger >= 3) return false; // (a hungry hunter hunts first)
  if (birdAlarm(wl, a, def)) return true; // (a hawk about: off first)
  if (leads) return leadBrood(wl, a, w, a.nest); // (she keeps with it whatever else she'd do)
  const start = game.day - game.day % DAYS_PER_MONTH, t = calendar(game), type = nestType(def);
  let nest = a.nest;
  if (nest && nest.start === start && !nestSiteOk(w, nest.i, type, def)) nest = a.nest = null; // (its tree burned or was cut: build again while there's time)
  if (!nest || nest.start !== start) {
    if (t - start >= BUILD) return false; // (too late to start one this year)
    const suit = wl.suit[a.sp];
    if (trait(def, 'colonial') && type === 'platform') { // (a heronry: colonySite)
      const site = colonySite(wl, a, j => nestSiteOk(w, j, type, def) && (suit[j] > 0.05 || w.distWater[j] <= 6), t);
      if (!site) return false;
      a.nestSite = site[0];
      nest = a.nest = makeNest(w, def, a, site[0], start, site[1]);
    } else {
      const brood = trait(def, 'leadsBrood');
      const ok = j => nestStartOk(w, j, type, def) && (brood ? nearHabitat(w, suit, j, type === 'hole' ? HOLE_NEAR : BROOD_NEAR) : suit[j] > 0.05);
      let i = a.nestSite != null && a.nestSite >= 0 && ok(a.nestSite) ? a.nestSite : -1;
      // (a duck on the ground hides it under a bush if there is one by her water, else in the open grass)
      if (i < 0 && brood && type === 'ground') i = nearby(wl, a, j => w.shrub[j] && w.shrubG[j] > 0.4 && ok(j), NEST_REACH);
      if (i < 0) i = nearby(wl, a, ok, brood ? NEST_REACH : undefined);
      if (i < 0) return false;
      a.nestSite = i;
      nest = a.nest = makeNest(w, def, a, i, start);
    }
  }
  const p = nestPhase(nest, t);
  if (!p || p.phase === 'empty') return false;
  const brood = trait(def, 'leadsBrood');
  if (simRandom() > BUSY[p.phase]) return false;
  const here = atNest(a, w), carrier = CARRIES.has(type);
  const feeds = !brood && !(trait(def, 'floats') && type === 'ground'); // (ducklings leave the nest and feed themselves)
  // (a stay never runs past the phase's end: the animals' clock runs at least as fast as the
  // calendar's, decision 0021, so a sitter is up when the chicks hatch)
  const left = Math.max(0.3, (p.phase === 'build' ? BUILD : p.phase === 'sit' ? SIT : DAYS_PER_MONTH) - (t - start));
  if (p.phase === 'sit') return toNest(wl, a, w, nest, here, Math.min(left, 4 + simRandom() * 3), null, type === 'hole');
  if (p.phase === 'build' && !carrier) return toNest(wl, a, w, nest, here, Math.min(left, 1.5 + simRandom() * 2), null, false);
  // (brooding them in the nest till they leave: LEAVE after hatching for a duck)
  if (p.phase === 'chicks' && !feeds) return toNest(wl, a, w, nest, here, Math.min(brood ? Math.max(0.1, SIT + LEAVE - (t - start)) : left, 2 + simRandom() * 2), null, false);
  // off to fetch a twig (or food) a few tiles away, then back with it (gatherDone)
  const load = p.phase === 'build' ? 'twig' : 'food';
  // (round the nest, not wherever a long flight left it: far off, it goes home first)
  if (Math.hypot(a.x - nest.x, a.y - nest.y) > 8) return toNest(wl, a, w, nest, here, 0.5, null, false);
  const j = nearby(wl, { x: nest.x, y: nest.y }, k => k !== nest.i && gatherTile(w, k, load), 6, 2);
  if (j < 0) return toNest(wl, a, w, nest, here, 0.8, null, false);
  flyTo(a, w, j, 'gather', j % w.w + 0.2 + simRandom() * 0.6, (j / w.w | 0) + 0.2 + simRandom() * 0.6);
  a.birdGoal.load = load;
  return true;
}
// A duck with her brood (leadsBrood): down from a tree hole first, then on foot to the nearest
// water, the ducklings in a line behind her; on the water she paddles a few tiles at a time with
// them close round her, or rests. A walk or paddle is a path (state 'walk', birdGoal 'brood', at
// BROOD_PACE); a rest is a 'brood' stay. Where no water is in reach she keeps them at the nest.
function leadBrood(wl, a, w, nest) {
  const x = Math.floor(a.x), y = Math.floor(a.y), i = w.idx(x, y);
  const wet = j => isWater(w.terrain[j]) && w.feature[j] !== F.CULVERT;
  if (a.state === 'fly' || a.bird?.cling || a.bird?.inside || w.tree[i] && a.bird?.nest) {
    // (off the tree to the ground beside it: a wood duck's young jump from the hole after her)
    const j = nearby(wl, a, k => !wet(k) && !w.tree[k] && !w.fire[k] && w.struct[k] < 0, 2, 1);
    if (j >= 0) { flyTo(a, w, j, 'brood'); return true; }
  }
  if (wet(i)) {
    // (now and then out onto the bank with them for a while, to rest and dry: broodArrive)
    if (simRandom() < 0.08 && wl.pathTo(a, j => !wet(j) && !w.tree[j] && !w.fire[j] && w.struct[j] < 0 && passable(w, j, a), 40)) return broodWalk(a);
    if (simRandom() < 0.45) { hold(wl, a, 'brood', 0.6 + simRandom() * 1.2); return true; }
    const sx = nest.x, sy = nest.y; // (paddling about, not far from where they came down to the water)
    if (wl.pathTo(a, (j, jx, jy) => wet(j) && Math.hypot(jx - x, jy - y) >= 2 && Math.hypot(jx + 0.5 - sx, jy + 0.5 - sy) < 14, 160, null, wet)) {
      if (a.path.length > 5) a.path = a.path.slice(a.path.length - 5); // (a short paddle: the end of the path is its first steps)
      return broodWalk(a);
    }
    hold(wl, a, 'brood', 0.6 + simRandom() * 1.2);
    return true;
  }
  // (put up away from them by a hawk: back down on the water nearest the nest, where she'd lead them)
  if (Math.hypot(a.x - nest.x, a.y - nest.y) > 3) {
    const j = nearby(wl, { x: nest.x, y: nest.y }, wet, 6);
    if (j >= 0) { flyTo(a, w, j, 'brood'); return true; }
  }
  if (wl.pathTo(a, j => wet(j), 700, null, j => !w.fire[j] && w.struct[j] < 0 && passable(w, j, a))) return broodWalk(a);
  return toNest(wl, a, w, nest, atNest(a, w), 1 + simRandom(), null, false);
}
function broodWalk(a) {
  a.bird = null; a.flying = false; a.alt = 0; a.birdGround = true; a.birdGoal = { kind: 'brood' };
  return true;
}
// With her brood: walking or paddling them (a path), or a rest (on her way: the drawing trails
// them after her: render3d/bird-nests.js).
export const withBrood = a => a.state === 'bird' ? a.bird?.kind === 'brood' : (a.state === 'walk' || a.state === 'fly') && a.birdGoal?.kind === 'brood'; // (not a stale goal on an idle hen just loaded)
export const broodWalking = a => a.state === 'walk' && a.birdGoal?.kind === 'brood';
// Arriving with the brood (birdArrive): a short stop on the water, a longer one on the bank, then on
// (the next choice leads on).
export function broodArrive(wl, a) {
  const ashore = !isWater(wl.game.world.terrain[wl.game.world.idx(Math.floor(a.x), Math.floor(a.y))]);
  hold(wl, a, 'brood', ashore ? 1.5 + simRandom() * 2.5 : 0.2 + simRandom() * 0.4);
  a.birdGround = ashore;
}

function gatherTile(w, i, load) {
  if (w.fire[i] || isWater(w.terrain[i]) || w.struct[i] >= 0 || w.feature[i] === F.SNAG) return false;
  // twigs and grass from the ground or a shrub, food from the ground or a crown
  return load === 'twig' ? !w.tree[i] || w.shrub[i] > 0 : true;
}
function toNest(wl, a, w, nest, here, t, load, inside) {
  // (at a burrow, on its lip: not wherever on the tile it was, which can be in the water)
  if (here && !(nest.type === 'bank' && Math.hypot(a.x - nest.x, a.y - nest.y) > 0.1)) { holdNest(wl, a, t, load, inside, nest); return true; }
  flyTo(a, w, nest.i, 'nest', ...landing(nest, nestPhase(nest, calendar(wl.game))?.phase));
  a.birdGoal.load = load; a.birdGoal.stay = t; a.birdGoal.inside = inside;
  return true;
}
function holdNest(wl, a, t, load, inside, nest) {
  hold(wl, a, 'nest', t);
  a.bird.nest = true; // (at this year's nest: drawn sitting in it)
  a.bird.phase = nestPhase(nest, calendar(wl.game))?.phase; // (a stay ends when the phase turns: nestStayOver)
  // (inside the hole only to sit: one that set off to sit and lands as the eggs hatch stays at the mouth)
  a.bird.T = t; a.bird.load = load; a.bird.inside = inside && nest.type === 'hole' && a.bird.phase === 'sit';
  // at a hole in a tree it clings to the bark at the hole, facing in, like a woodpecker on a trunk
  if (nest.type === 'hole' && wl.game.world.tree[nest.i]) {
    a.bird.h = HOLE_H; a.bird.side = nest.side; a.bird.cling = true;
    a.heading = Math.atan2(-Math.sin(nest.side), -Math.cos(nest.side));
  }
}
export const HOLE_H = 0.3; // (how far up the trunk a hole is, on bird-behavior's trunk scale: treeLevel)

// Arriving at the gathering spot: a short stop picking up the twig or the food.
export function gatherArrive(wl, a, goal) {
  hold(wl, a, 'gather', 0.3 + simRandom() * 0.3);
  a.bird.load = goal.load;
  const w = wl.game.world, i = w.idx(Math.floor(a.x), Math.floor(a.y));
  a.birdGround = !w.tree[i] || goal.load === 'twig';
}
// Where a parent lands: in the nest, or with chicks in it on its outer rim (away from the trunk; render3d's
// chicks sit on the trunk side), so they show as it feeds them. A hole's or burrow's mouth is the spot.
export const RIM = 0.07;
function landing(nest, phase) {
  if (phase !== 'chicks' || nest.type === 'hole' || nest.type === 'bank') return [nest.x, nest.y];
  return [nest.x + Math.cos(nest.side) * RIM, nest.y + Math.sin(nest.side) * RIM];
}
// The stop is over: back to the nest with it (false when the nest has gone).
export function gatherDone(wl, a) {
  const w = wl.game.world, nest = a.nest, load = a.bird?.load;
  const p = nest && nestPhase(nest, calendar(wl.game));
  if (!p || p.phase === 'empty' || !nestSiteOk(w, nest.i, nest.type, wl.game.catalog.animals[a.sp])) return false;
  flyTo(a, w, nest.i, 'nest', ...landing(nest, p.phase));
  // (only what the nest still wants: a twig gathered as the building ended isn't brought to the eggs)
  a.birdGoal.load = (load === 'twig') === (p.phase === 'build') && p.phase !== 'sit' ? load : null;
  a.birdGoal.stay = 0.4 + simRandom() * 0.4;
  return true;
}
// Arriving at its nest (birdArrive): settle on it for the stay the trip was for.
export function nestArrive(wl, a, goal) {
  const nest = a.nest, w = wl.game.world;
  if (!nest || !atNest(a, w) || goal.stay == null) return false;
  // (a twig that arrives after the building is done, or food before the chicks, isn't shown handed over)
  const p = nestPhase(nest, calendar(wl.game))?.phase, load = goal.load === 'twig' && p === 'build' || goal.load === 'food' && p === 'chicks' ? goal.load : null;
  holdNest(wl, a, goal.stay, load, !!goal.inside, nest);
  return true;
}

// What a nesting bird is doing, for its info card (null when it isn't at its nest's work).
export function nestStatus(a, game) {
  const nest = a.nest, p = nest && nestPhase(nest, calendar(game));
  if (!p || p.phase === 'empty') return null;
  const load = a.birdGoal?.load ?? a.bird?.load;
  if (a.state === 'fly' && a.birdGoal?.kind === 'gather') return load === 'twig' ? 'Off to gather nest material' : 'Off to find food for its chicks';
  if (a.state === 'bird' && a.bird?.kind === 'gather') return load === 'twig' ? 'Gathering nest material' : 'Finding food for its chicks';
  if (a.state === 'fly' && a.birdGoal?.kind === 'nest' && load) return load === 'twig' ? 'Carrying nest material home' : 'Carrying food to its chicks';
  if (withBrood(a)) {
    const w = game.world, wet = isWater(w.terrain[w.idx(Math.floor(a.x), Math.floor(a.y))]);
    return wet ? a.state === 'walk' ? 'Swimming with her ducklings' : 'Resting on the water with her ducklings' : 'Leading her ducklings to water';
  }
  if (a.state === 'bird' && a.bird?.nest) return insideNest(a) ? 'Inside its nest hole' : p.phase === 'build' ? a.nest.k != null ? 'Building its nest in the heronry' : 'Building its nest'
    : p.phase === 'sit' ? 'Sitting on its eggs' : 'Feeding its chicks';
  return null;
}

// A stay at the nest is over once its phase has turned (the eggs hatched while it sat: it comes out).
export function nestStayOver(wl, a) {
  const b = a.bird;
  return !!b?.nest && (!a.nest || nestPhase(a.nest, calendar(wl.game))?.phase !== b.phase);
}
