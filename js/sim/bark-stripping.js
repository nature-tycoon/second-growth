// Grey squirrels stripping bark (idea batch cud-and-squirrels s6). In May, June and July greys peel
// the bark off young broadleaf stems, oak and the smooth-barked maples and hornbeam most, to lick the
// sweet sap layer under it. A tree stripped high loses its top (it grows on smaller, from lower
// limbs); a thin stem ringed right round dies. It hits pole-stage trees, about 10 to 40 years old:
// seedlings are too small to bother with, and old trees' bark is too thick. More greys, more damage,
// one squirrel at a time. A tree in a wire guard (sim/tree-guard.js) is spared.
//
// An animal does it with the trait `stripsBark` (its daily odds of stripping a tree in season); a
// tree is taken by its plant's `barkStrip` (0..1, how much they go for it; none on a tree without).
// w.stripped per tile (saved): 3 stripped this summer, 2 and 1 the scar in the years after, 0 healed.
// Drawn as a pale band of bare wood on the trunk (render3d/flora.js).

import { DAYS_PER_YEAR, DAYS_PER_MONTH, isWater } from '../config.js';
import { trait } from '../data/animal-kinds.js';
import { removeTree } from './plants.js';
import { guarded, PLANTED } from './tree-guard.js';

export const STRIP_MONTHS = [2, 3, 4]; // May, June, July (0 = March)
const AGE = [5, 10, 40, 55]; // (years: none below the first, full between the middle two, none past the last)
const REACH = 10; // tiles: how far from where it lives a grey goes to the young trees (a home range of a few hectares)
const LOOKS = 6; // trees it looks at a day it strips
const SETBACK = [0.06, 0.14]; // growth lost: the top above the wound dies back
const RING = { age: 15, odds: 0.06 }; // a stem this young ringed right round, and how often: it dies

const ageWeight = years => years <= AGE[0] || years >= AGE[3] ? 0
  : years < AGE[1] ? (years - AGE[0]) / (AGE[1] - AGE[0])
  : years <= AGE[2] ? 1 : (AGE[3] - years) / (AGE[3] - AGE[2]);

export const stripSeason = game => STRIP_MONTHS.includes(game.month);

// The trees a grey might strip, by tile, made afresh each day of the season (barkDay, before the
// animals move; or the first time a squirrel asks, as in the checks). Squirrels live in the grown
// trees and go out to the young ones, so a grey looks over this list, not the tiles round it, which
// are mostly its own big oaks. Not saved: a day's list depends only on that morning's trees.
const lists = new WeakMap();
function youngTrees(game) {
  let l = lists.get(game);
  if (l && l.day === game.day && l.world === game.world) return l;
  const w = game.world, plants = game.catalog.plants, tiles = [];
  for (let i = 0; i < w.n; i++) {
    const p = w.tree[i] ? plants[w.tree[i]] : null;
    if (p?.barkStrip && ageWeight(w.treeAge[i] / DAYS_PER_YEAR) > 0) tiles.push(i);
  }
  lists.set(game, l = { day: game.day, world: w, tiles });
  return l;
}

// One squirrel's day (wildlife-population.js, in the daily loop over animals).
export function stripBark(game, a, def, x, y) {
  const odds = trait(def, 'stripsBark');
  if (!odds || !stripSeason(game) || a.leaving || a.state === 'dormant' || a.juvenile) return;
  const w = game.world, rng = game.rng;
  if (rng() >= odds) return;
  const tiles = youngTrees(game).tiles;
  if (!tiles.length) return;
  for (let k = 0; k < LOOKS; k++) {
    const i = tiles[Math.floor(rng() * tiles.length)], p = game.catalog.plants[w.tree[i]];
    if (!p?.barkStrip || Math.abs(i % w.w - x) > REACH || Math.abs((i / w.w | 0) - y) > REACH) continue; // (gone since the list, or out of its range)
    if (isWater(w.terrain[i]) || guarded(w, i) || w.stripped[i] === 3) continue; // (in a wire guard: sim/tree-guard.js)
    const years = w.treeAge[i] / DAYS_PER_YEAR;
    if (rng() >= p.barkStrip * ageWeight(years)) continue;
    strip(game, i, years);
    return;
  }
}

function strip(game, i, years) {
  const w = game.world, rng = game.rng, st = game.stats, planted = w.guard[i] === PLANTED;
  st.barkStripped = (st.barkStripped || 0) + 1;
  if (years < RING.age && rng() < RING.odds) {
    removeTree(w, i, 'bark', rng); // (ring-barked: it dies standing)
    st.barkKilled = (st.barkKilled || 0) + 1;
  } else {
    w.treeG[i] = Math.min(w.treeG[i], Math.max(0.2, w.treeG[i] - (SETBACK[0] + rng() * (SETBACK[1] - SETBACK[0])))); // (never grows it)
    w.stripped[i] = 3;
  }
  noteStripping(game, i, planted);
}

// Once a year, before the season, last summer's wounds weather into scars and old scars heal over.
// In season, the list of trees worth stripping is made each morning, before any squirrel moves.
const strippers = new WeakMap(); // (catalog -> whether any of its animals strips bark)
export function barkDay(game) {
  const c = game.catalog;
  if (!strippers.has(c)) strippers.set(c, c.animals.some(d => trait(d, 'stripsBark')));
  if (!strippers.get(c)) return; // (only on maps with greys: other maps skip the daily list and the scars)
  if (stripSeason(game)) youngTrees(game);
  if (game.day % DAYS_PER_YEAR !== STRIP_MONTHS[0] * DAYS_PER_MONTH - 1) return;
  const s = game.world.stripped;
  for (let i = 0; i < s.length; i++) if (s[i]) s[i]--; // (the plant drawing sees it at its daily look: flora-changes.js)
}

// The first stripping on a farm says so in a note pointing to tree guards (in the campaign the tool
// opens with it: sim/campaign.js). Greys stripping a tree the player planted, before guards were
// offered, is their offer instead, as beavers cutting one is (sim/wildlife-beavers.js offerGuards: the
// time-lapse stops for it, so the rest of the planting can still be guarded).
export const barkNote = 'Grey squirrels have been stripping the bark off young trees here. In early summer they peel oaks and maples about 10 to 40 years old for the sap underneath, which stunts the tree or kills its top. Most come through, smaller. A wire tree guard (Habitat → Tree guard) keeps them off a young tree while it\'s on.';
function noteStripping(game, i, planted) {
  const f = game.flags;
  if (game.visiting) return;
  if (planted && game.catalog.tools?.guard && !f.guardOffered) {
    f.barkStripped = true; f.guardOffered = true; f.guardAt = i; f.guardWhy = 'bark';
    game.emit('guardOffer', i);
    return;
  }
  if (f.barkStripped) return;
  f.barkStripped = true;
  game.notify(barkNote, 'info', { x: i % game.world.w + 0.5, y: (i / game.world.w | 0) + 0.5 });
}
