// Rooting: pigs and boar (`roots` on a species' definition) turn the turf over where they feed,
// hunting worms, roots and bulbs. The ground they leave is bare, loosened soil (T.SOIL) with the
// grass and herbs on it gone, the shrubs and trees above left standing; windblown seed (sallow,
// thistle, birch) and buried seed come up in it. Most rooting is in the soft months from autumn to
// spring, little in a dry summer when the clay sets hard. Under trees, where the ground is the
// woodland flora's, they root less (Sussex rewilders watch their bluebells).
// A map turns it on by calling rootGround(game) from its daily hook (the Sussex's Tamworths).

import { T, isWater } from '../config.js';

// a pig's daily odds of turning over the tile it is on, by month (March = 0)
const BY_MONTH = [0.25, 0.2, 0.12, 0.06, 0.04, 0.04, 0.12, 0.25, 0.3, 0.3, 0.25, 0.3];

export function rootGround(game) {
  const W = game.wildlife, w = game.world, cat = game.catalog;
  const p = BY_MONTH[game.month] ?? 0.1;
  let n = 0;
  for (const a of W.agents) {
    const def = cat.animals[a.sp];
    if (!def?.roots || a.leaving || game.rng() > p) continue;
    const x = Math.floor(a.x), y = Math.floor(a.y);
    if (!w.inb(x, y)) continue;
    const i = w.idx(x, y), t = w.terrain[i];
    if (isWater(t) || w.struct[i] >= 0 || w.feature[i] || (t !== T.PASTURE && t !== T.FIELD && t !== T.DUFF && t !== T.SOIL)) continue;
    if (w.tree[i] && w.treeG[i] > 0.5 && game.rng() < 0.7) continue; // (under the canopy, mostly leaves it)
    if (w.ground[i]) { w.ground[i] = 0; w.groundG[i] = 0; }
    if (t !== T.SOIL) { w.terrain[i] = T.SOIL; n++; }
    w.soil[i] = Math.min(1, w.soil[i] + 0.01); // (turned over and dunged: a little richer)
  }
  return n; // (bare soil is not water: the water distances stand as they are)
}

// Tiles of bare, rooted or loosened soil not yet grown over: seed ground for turtle doves and sallow.
export function rootedTiles(w) {
  let n = 0;
  for (let i = 0; i < w.n; i++) if (w.terrain[i] === T.SOIL && w.groundG[i] < 0.4) n++;
  return n;
}
