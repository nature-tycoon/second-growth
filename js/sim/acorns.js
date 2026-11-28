// Acorns: mast years and the animals that cache them (idea batch flight-acorns s3).
//
// An oak drops most of its acorns under its own crown, where they rot, get eaten or come up in
// the parent's shade and die. The ones that make new oaks are mostly the ones an animal carried
// off and buried: a Steller's or blue jay flies off with several in its throat and pushes each into
// the ground hundreds of metres away, a squirrel buries them one by one tens of metres off. Jays
// pick open ground near a wood edge, and that is where forgotten caches come up in the sun an oak
// needs (Bossema 1979, Behaviour 70; Steele & Smallwood 2002, in Seed Dispersal and Frugivory).
// And oaks bear in mast years: every few years all the oaks of a region bear a heavy crop together,
// with lean years between. The jays and squirrels can't eat a mast crop, so many more caches are
// forgotten and most new oaks date from a mast year (Koenig & Knops 2005, Am Sci 93).
//
// Data: a plant with `cached` is buried by caching animals; `masting` bears by the map-wide mast
// year. An animal's `caches` trait (js/data/animal-kinds.js; squirrels by kind, jays by species)
// is how far, in tiles, it typically carries a seed before burying it.
//
// The mast crop comes from the run seed and the year, so it is the same on every oak of the map,
// the same after a reload, and draws nothing from game.rng.
import { hash2 } from '../rng.js';
import { trait } from '../data/animal-kinds.js';

export const ACORN_MONTHS = [6, 7]; // September and October (months count from March)
const MAST = 2.4, LEAN = 0.15, MID = 0.65; // crop sizes, a mean year about 1
const MAST_ODDS = 0.4; // a year bears a mast crop when its roll is under this and the last year's wasn't
// the share of a day's seed that comes up as a new oak, by crop size: crop^1.5 (more caches
// forgotten when the cachers are glutted), divided so a run of years averages what the oak's own
// `spread` gave before. A mast year comes on MAST_ODDS of the years not just after one, so on
// MAST_ODDS / (1 + MAST_ODDS) of years (29%), as many are lean, and the rest (43%) middling.
const P_MAST = MAST_ODDS / (1 + MAST_ODDS);
const SATIATION_NORM = P_MAST * (MAST ** 1.5 + LEAN ** 1.5) + (1 - 2 * P_MAST) * MID ** 1.5;
const CACHE_LOG = 64; // the newest caches kept for the drawing (cacheSpots)

// a mast year: its roll comes up, and the year before wasn't one (the trees spent themselves).
// (Each step back needs the roll to come up, odds 0.4, so the chain is short; capped all the same.)
function isMast(seed, year, depth = 0) {
  if (year < 1 || depth > 24 || hash2(seed >>> 0, year * 7 + 3) >= MAST_ODDS) return false;
  return !isMast(seed, year - 1, depth + 1);
}
/** The map's acorn crop in a year: MAST (about 1 year in 3.5), LEAN the year after one, else MID. */
export function mastCrop(game, year = game.year) {
  const seed = game.runSeed ?? 0;
  return isMast(seed, year - 1) ? LEAN : isMast(seed, year) ? MAST : MID;
}

/**
 * The day's acorn plan, worked out once a day in updatePlants: null outside the acorn months or
 * where no plant is cached. rate[id] is the daily odds a grown oak sends out an acorn that may
 * come up; far / near are the caching species living here (the longest and shortest carriers).
 */
export function acornDay(game) {
  const cat = game.catalog, m = game.month;
  if (!ACORN_MONTHS.includes(m)) return null;
  let any = false;
  for (const p of cat.plants) if (p?.cached) { any = true; break; }
  if (!any) return null;
  const sp = cat.definition.climate.spread;
  const yearSf = sp.reduce((a, b) => a + b, 0); // (all of a year's seed falls in the acorn months)
  const crop = mastCrop(game), boost = crop ** 1.5 / SATIATION_NORM;
  const rate = [];
  for (const p of cat.plants) if (p?.cached) rate[p.id] = p.spread * yearSf / ACORN_MONTHS.length * (p.masting ? boost : 1);
  let far = null, near = null;
  const st = game.wildlife?.state;
  if (st) for (const a of cat.animals) {
    const reach = trait(a, 'caches');
    if (!reach || !(st[a.index]?.pop > 0)) continue;
    if (!far || reach > trait(far, 'caches')) far = a;
    if (!near || reach < trait(near, 'caches')) near = a;
  }
  if (far === near) near = null;
  return { rate, crop, far, near, day: game.day };
}

// Where a carried acorn gets buried: of a few spots the carrier's reach away, the one most like a
// wood edge (open ground with grown trees close by), then open ground, then under the canopy.
function cacheSite(w, x, y, reach, rng, tries) {
  let best = -1, bestScore = -1;
  for (let t = 0; t < tries; t++) {
    const d = reach * (0.4 + rng() * 1.2), a = rng() * 2 * Math.PI;
    const xx = Math.round(x + d * Math.cos(a)), yy = Math.round(y + d * Math.sin(a));
    if ((xx === x && yy === y) || !w.inb(xx, yy)) continue;
    const j = w.idx(xx, yy);
    const open = !(w.tree[j] && w.treeG[j] > 0.4);
    let edge = false;
    if (open) for (let dy = -2; dy <= 2 && !edge; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (!w.inb(xx + dx, yy + dy)) continue;
      const k = w.idx(xx + dx, yy + dy);
      if (w.tree[k] && w.treeG[k] > 0.4) { edge = true; break; }
    }
    const score = (open ? 1 : 0) + (edge ? 1 : 0) + rng() * 0.5;
    if (score > bestScore) { bestScore = score; best = j; }
  }
  return best;
}

const SURFACE_ODDS = 0.25; // an acorn left lying on the ground dries out or is eaten far more often than a buried one
const FAR_SHARE = 0.45, NEAR_SHARE = 0.4; // of a crop, the share the jays and the squirrels take

/**
 * One acorn from the grown oak on (x, y): carried and cached, or dropped under the parent.
 * Returns the tile it ends on (or -1) and leaves the establishing to trySeed.
 */
export function acornFall(w, p, x, y, rng, plan, trySeed) {
  const r = rng();
  let by = null;
  if (plan.far && r < FAR_SHARE) by = plan.far;
  else if (plan.near && r < (plan.far ? FAR_SHARE : 0) + NEAR_SHARE) by = plan.near;
  if (by) {
    const j = cacheSite(w, x, y, trait(by, 'caches'), rng, by === plan.far ? 3 : 2);
    if (j < 0) return -1;
    logCache(w, y * w.w + x, j, by.key, plan.day);
    w.seedFrom = 'cache';
    trySeed(w, p, j, rng);
    w.seedFrom = 'parent';
    return j;
  }
  // dropped: it lands under the crown or rolls a little way, and mostly comes to nothing
  if (rng() > SURFACE_ODDS) return -1;
  const dx = Math.round((rng() * 2 - 1) * 1.5), dy = Math.round((rng() * 2 - 1) * 1.5);
  if ((!dx && !dy) || !w.inb(x + dx, y + dy)) return -1;
  const j = w.idx(x + dx, y + dy);
  trySeed(w, p, j, rng);
  return j;
}

// The hook for showing animals burying acorns: the newest caches, oldest first, each
// { from, to, by, day } (tile the acorn came from, tile it was buried in, the cacher's species
// key, game day). Made in the acorn months only; not saved (after a load the next autumn fills it).
function logCache(w, from, to, by, day) {
  const log = w.acornCaches;
  if (log.length >= CACHE_LOG) log.shift();
  log.push({ from, to, by, day });
}
/** @returns {{from:number, to:number, by:string, day:number}[]} the newest acorn caches on the map */
export const cacheSpots = w => w.acornCaches;
