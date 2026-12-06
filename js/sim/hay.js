// Hay meadows: yellow rattle weakening the grass round it, and the player's hay cut (decision 0062).
//
// Rattle (any plant with `weakensGrass`, the share of a grass's vigour it takes) is a hemiparasite:
// its roots tap the grasses beside it. Grass on or next to grown rattle grows and seeds more weakly,
// and wildflower seed gets into it as into a grazed sward, so a sown meadow stays flowery longer.
// `markRattle` stamps that onto `w.rattled` once a day (derived, never saved: rebuilt on the first
// day after a load); on maps without such a plant it costs nothing and the array stays null.
//
// The hay cut (tool 'hay'): `w.hayDay` keeps the day of each tile's last cut (+1; 0 = never; negative
// for a spring cut; saved).
// Cut in July or August, after the wildflowers and rattle have shed their seed, it sets the grass
// back, mows down scrub seedlings and opens the sward for seed for a while. Cut in spring, before
// they seed, the flowers lose that year's seed and the rattle (an annual) is gone.

import { DAYS_PER_MONTH, DAYS_PER_YEAR } from '../config.js';
import { GUARDED, PLANTED } from './tree-guard.js';
import { removeTree } from './plants.js';

const GRASS = { grass: 1, tallgrass: 1 }; // (what rattle feeds on: not rushes and sedges)
const SWARD = { grass: 1, tallgrass: 1, sedge: 1 }, FORB = { forb: 1, tallforb: 1 };
export const RATTLE_G = 0.4; // rattle this grown weakens the grass round it
const LEY_K = 1.4; // a sown, fertilised ley (exotic grass) is hit hardest
export const isGrass = p => !!GRASS[p.look.type];

const parasites = new WeakMap(); // catalog -> plant ids with weakensGrass
function parasiteIds(catalog) {
  let a = parasites.get(catalog);
  if (!a) parasites.set(catalog, a = catalog.plants.filter(p => p?.weakensGrass > 0).map(p => p.id));
  return a;
}

// Once a day, before the plants grow: where grown rattle stands, its tile and the eight round it.
export function markRattle(w, catalog, day) {
  w.today = day;
  const ids = parasiteIds(catalog);
  if (!ids.length) { w.rattled = null; return; }
  const r = w.rattled && w.rattled.length === w.n ? w.rattled.fill(0) : (w.rattled = new Uint8Array(w.n));
  const W = w.w, H = w.h, plants = catalog.plants;
  for (let i = 0; i < w.n; i++) {
    const id = w.ground[i];
    if (!id || w.groundG[i] <= RATTLE_G) continue;
    const k = plants[id].weakensGrass;
    if (!(k > 0)) continue;
    const v = Math.round(Math.min(1, k) * 255), x = i % W, y = (i / W) | 0;
    for (let yy = Math.max(0, y - 1); yy <= Math.min(H - 1, y + 1); yy++) {
      for (let xx = Math.max(0, x - 1); xx <= Math.min(W - 1, x + 1); xx++) {
        const j = yy * W + xx;
        if (r[j] < v) r[j] = v;
      }
    }
  }
}

// How much of a grass's vigour rattle takes on tile i (0 = none): growth and seeding are scaled by 1 − this.
export function rattleDrain(w, i, p) {
  const v = w.rattled?.[i];
  if (!v || !GRASS[p.look.type]) return 0;
  return Math.min(0.9, (v / 255) * (p.exotic ? LEY_K : 1));
}

// A wildflower seed landing on grass that rattle has weakened, or that was cut for hay a short while
// ago, gets in as it would in a grazed sward (trySeed, like grazedForbEdge).
export const HAY_OPEN = 6 * DAYS_PER_MONTH; // a cut sward stays open to seed for about half a year
export function swardOpened(w, i, p, cp) {
  if (p.layer !== 0 || p.invasive || !FORB[p.look.type] || !SWARD[cp.look.type]) return false;
  if (GRASS[cp.look.type] && w.rattled?.[i]) return true;
  const d = cutDay(w, i);
  return d >= 0 && w.today - d < HAY_OPEN; // (w.today: set by markRattle each day)
}
// A sward cut for hay a short while ago still keeps woody seedlings out as a full one does (trySeed):
// mowing is what keeps scrub out of a hay meadow, so the short grass mustn't let it in.
export const cutLately = (w, i) => { const d = cutDay(w, i); return d >= 0 && w.today - d < HAY_OPEN; };
// A grass seed doesn't outlive a wildflower out of its tile where rattle is weakening the grass.
export const grassHeldBack = (w, i, p) => !!w.rattled?.[i] && !!GRASS[p.look.type];

// ---- the hay cut
const SPRING = new Set([1, 2, 3]); // Apr–Jun: before the meadow has seeded (months: 0 = Mar)
export const HAY_MONTHS = [4, 5]; // Jul–Aug: the traditional cut, after the rattle's pods rattle
// (cut grass stays above 0.35, so a meadow that holds trees out still does (meadowsHold) and plants
// counted for goals over 0.4 still count; below 0.6 it sets no seed until it grows back)
const GRASS_CUT = 0.42, FORB_CUT = 0.45, SHRUB_SEEDLING = 0.35, TREE_SEEDLING = 0.2, ESTABLISHED = 0.35;
const monthOf = day => Math.floor(day / DAYS_PER_MONTH) % 12;
const yearOf = day => Math.floor(day / DAYS_PER_YEAR);
// The July hay calendar belongs to maps with a temperate year (month 0 is spring there); on tropical and
// savanna maps a cut is only a cut: no seed lost to timing, no word on it.
const temperate = game => game.catalog.definition.climate?.seasons?.[0] === 'Spring';
const springCut = (game, day) => temperate(game) && SPRING.has(monthOf(day));

// Cut tile i (the tool's apply). Returns true if anything was cut, else null (tool-actions skips it).
export function cutHay(game, i, isLand) {
  const w = game.world, P = game.catalog.plants, day = game.day;
  if (!isLand(w.terrain[i]) || w.struct[i] >= 0) return null;
  // the mower goes round grown trees and thorn bushes, not through them
  if ((w.tree[i] && w.treeG[i] > ESTABLISHED) || (w.shrub[i] && w.shrubG[i] > ESTABLISHED)) return null;
  const gp = w.ground[i] ? P[w.ground[i]] : null;
  const tallEnough = gp && !gp.aquatic && w.groundG[i] > (SWARD[gp.look.type] ? GRASS_CUT : FORB_CUT);
  const sapling = w.tree[i] && w.guard[i] !== GUARDED && w.guard[i] !== PLANTED && w.treeG[i] < TREE_SEEDLING;
  const scrub = w.shrub[i] && w.shrubG[i] < SHRUB_SEEDLING;
  const early = springCut(game, day);
  if (!tallEnough && !sapling && !scrub && !(gp && !gp.aquatic && early && gp.life <= 2)) return null;
  if (gp && !gp.aquatic) {
    if (early && gp.life <= 2) { w.ground[i] = 0; w.groundG[i] = 0; } // (an annual cut before it seeds leaves nothing for next year)
    else w.groundG[i] = Math.min(w.groundG[i], SWARD[gp.look.type] ? GRASS_CUT : FORB_CUT);
  }
  if (scrub) { w.shrub[i] = 0; w.shrubG[i] = 0; }
  if (sapling) removeTree(w, i, 'player', null, { deadwood: false });
  (w.hayDay ||= new Int32Array(w.n))[i] = day + 1;
  // (a spring cut is marked by its sign: seedCut reads it without knowing the map)
  if (early) w.hayDay[i] = -(day + 1);
  return true;
}

// Cut in spring (a negative hayDay): the wildflowers on the tile set no more seed that year (updatePlants).
export function seedCut(w, i, p, day) {
  const h = w.hayDay?.[i];
  if (!(h < 0) || SWARD[p.look.type]) return false;
  return yearOf(-h - 1) === yearOf(day);
}
// The day of a tile's last cut, or -1.
const cutDay = (w, i) => { const h = w.hayDay?.[i]; return h ? Math.abs(h) - 1 : -1; };

// Drawing: stubble on a tile cut this month (1) or last month (0.5), else 0. By the month, not the
// day, so every tile's stubble fades at the same moment, when the whole map is redrawn anyway (0051).
export function stubble(w, i, day) {
  const d = cutDay(w, i);
  if (d < 0) return 0;
  const months = Math.floor(day / DAYS_PER_MONTH) - Math.floor(d / DAYS_PER_MONTH);
  return months === 0 ? 1 : months === 1 ? 0.5 : 0;
}

// The one-time word on timing, after a stroke that cut something.
export function hayTimingNote(game) {
  const m = game.month, f = game.flags;
  if (!temperate(game)) return null;
  if (SPRING.has(m) && !f.hayEarlyHint) { f.hayEarlyHint = true; return ['Cut too early: the wildflowers and yellow rattle hadn\'t seeded yet, so this patch loses this year\'s seed. Hay meadows are cut in July, once the rattle\'s ripe seed pods rattle.', 'warn']; }
  if (HAY_MONTHS.includes(m) && !f.hayHint) { f.hayHint = true; return ['Cut at the right time: the flowers have seeded, and the cut knocks back the grass and the scrub seedlings. Next year more wildflowers get in.', 'info']; }
  return null;
}
