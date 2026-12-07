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
import { trait, NEST_TYPES } from '../data/animal-kinds.js';
import { isMale, preyFor } from '../data/animals.js';
import { DAYS_PER_MONTH, DAYS_PER_YEAR, F, isWater, lifeAge } from '../config.js';
import { treeTrunk, shrubSpot } from './ground-obstacles.js';
import { simRandom } from './sim-random.js';
import { hold, flyTo, nearby, isBird, birdAlarm } from './bird-behavior.js';
import { huntHunger } from '../data/animal-activity.js';

export { NEST_TYPES };
// phases over the nest month, in calendar days from its start
export const BUILD = 3.5, SIT = 6.5;
export const EMPTY = 3; // months the empty nest stays after fledging, fading through the last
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
  if (k < BUILD) return { phase: 'build', u: k / BUILD };
  if (k < SIT) return { phase: 'sit', u: (k - BUILD) / (SIT - BUILD) };
  if (k < DAYS_PER_MONTH) return { phase: 'chicks', u: (k - SIT) / (DAYS_PER_MONTH - SIT) };
  const u = (k - DAYS_PER_MONTH) / (EMPTY * DAYS_PER_MONTH);
  return u < 1 ? { phase: 'empty', u } : null;
}

// Where a nest of this type can go.
export function nestSiteOk(w, i, type, def) {
  if (i < 0 || w.fire[i]) return false;
  const dry = !isWater(w.terrain[i]) && w.struct[i] < 0;
  switch (type) {
    case 'hole': return w.feature[i] === F.NESTBOX || w.feature[i] === F.SNAG || w.tree[i] && w.treeG[i] > 0.85;
    case 'platform': return w.tree[i] && w.treeG[i] > 0.85 && !!treeTrunk(w, i % w.w, i / w.w | 0);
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

// Where on the tile the bird stands at its nest: just off a tree's trunk for a cup (in a fork) or a
// hole (on the bark), on the trunk's top for a platform, a little off the middle on the ground.
function nestSpot(w, i, type, side) {
  const x = i % w.w, y = i / w.w | 0, t = w.tree[i] && treeTrunk(w, x, y);
  if (t && (type === 'cup' || type === 'hole' || type === 'platform')) {
    const off = type === 'platform' ? 0 : t[2] + 0.1; // (render3d/bird-nests.js draws the cup here; chicks sit between it and the bark)
    return [t[0] + Math.cos(side) * off, t[1] + Math.sin(side) * off];
  }
  if (type === 'cup' && !w.tree[i] && w.shrub[i]) { // (in the bush as flora.js draws it, a little off its middle)
    const [bx, by] = shrubSpot(x, y, w.catalog.plants[w.shrub[i]], false);
    return [bx + Math.cos(side) * 0.2, by + Math.sin(side) * 0.2]; // (at its edge, so it shows from one side)
  }
  if (type === 'bank') { // (on the bank's lip, toward the water)
    let bx = 0, by = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (w.inb(x + dx, y + dy) && isWater(w.terrain[w.idx(x + dx, y + dy)])) { bx += dx; by += dy; }
    const l = Math.hypot(bx, by) || 1;
    return [x + 0.5 + bx / l * 0.3, y + 0.5 + by / l * 0.3];
  }
  return [x + 0.3 + (Math.sin(side * 3.1) + 1) * 0.2, y + 0.3 + (Math.cos(side * 2.3) + 1) * 0.2];
}

// The record of this year's nest: tile, type, where on it, its side of the trunk, and how many chicks.
function makeNest(w, def, a, i, start) {
  const type = nestType(def), side = ((a.id * 2.399) % (Math.PI * 2)), [x, y] = nestSpot(w, i, type, side);
  const [l0, l1] = def.litter || [2, 3];
  return { i, type, start, x, y, side, n: Math.min(4, Math.max(1, l0 + (a.id % (l1 - l0 + 1)))) };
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

// At a decision (birdChoose): the nest month's work. True when it has set the bird going.
export function nestChoose(wl, a, def) {
  const game = wl.game, w = game.world, m = nestMonth(def);
  if (m < 0 || game.month !== m || !nester(game, a, def) || a.fromFire) return false;
  if (preyFor(def, game) ? a.hunger >= huntHunger(def) : def.carrionSoar && a.hunger >= 3) return false; // (a hungry hunter hunts first)
  if (birdAlarm(wl, a, def)) return true; // (a hawk about: off first)
  const start = game.day - game.day % DAYS_PER_MONTH, t = calendar(game), type = nestType(def);
  let nest = a.nest;
  if (nest && nest.start === start && !nestSiteOk(w, nest.i, type, def)) nest = a.nest = null; // (its tree burned or was cut: build again while there's time)
  if (!nest || nest.start !== start) {
    if (t - start >= BUILD) return false; // (too late to start one this year)
    const suit = wl.suit[a.sp];
    const ok = j => nestSiteOk(w, j, type, def) && suit[j] > 0.05;
    const i = a.nestSite != null && a.nestSite >= 0 && ok(a.nestSite) ? a.nestSite : nearby(wl, a, ok);
    if (i < 0) return false;
    a.nestSite = i;
    nest = a.nest = makeNest(w, def, a, i, start);
  }
  const p = nestPhase(nest, t);
  if (!p || p.phase === 'empty' || simRandom() > BUSY[p.phase]) return false;
  const here = atNest(a, w), carrier = CARRIES.has(type);
  const feeds = !(trait(def, 'floats') && type === 'ground'); // (ducklings leave the nest and feed themselves)
  // (a stay never runs past the phase's end: the animals' clock runs at least as fast as the
  // calendar's, decision 0021, so a sitter is up when the chicks hatch)
  const left = Math.max(0.3, (p.phase === 'build' ? BUILD : p.phase === 'sit' ? SIT : DAYS_PER_MONTH) - (t - start));
  if (p.phase === 'sit') return toNest(wl, a, w, nest, here, Math.min(left, 4 + simRandom() * 3), null, type === 'hole');
  if (p.phase === 'build' && !carrier) return toNest(wl, a, w, nest, here, Math.min(left, 1.5 + simRandom() * 2), null, false);
  if (p.phase === 'chicks' && !feeds) return toNest(wl, a, w, nest, here, Math.min(left, 2 + simRandom() * 2), null, false);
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
function gatherTile(w, i, load) {
  if (w.fire[i] || isWater(w.terrain[i]) || w.struct[i] >= 0 || w.feature[i] === F.SNAG) return false;
  // twigs and grass from the ground or a shrub, food from the ground or a crown
  return load === 'twig' ? !w.tree[i] || w.shrub[i] > 0 : true;
}
function toNest(wl, a, w, nest, here, t, load, inside) {
  if (here) { holdNest(wl, a, t, load, inside, nest); return true; }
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
  if (a.state === 'bird' && a.bird?.nest) return insideNest(a) ? 'Inside its nest hole' : p.phase === 'build' ? 'Building its nest'
    : p.phase === 'sit' ? 'Sitting on its eggs' : 'Feeding its chicks';
  return null;
}

// A stay at the nest is over once its phase has turned (the eggs hatched while it sat: it comes out).
export function nestStayOver(wl, a) {
  const b = a.bird;
  return !!b?.nest && (!a.nest || nestPhase(a.nest, calendar(wl.game))?.phase !== b.phase);
}
