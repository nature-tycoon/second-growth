// Herds wear back the edge of a grown thicket (decision 0033, `edgeBrowsed` in sim/grazing.js): a bush
// with open ground on 3+ of its 8 sides can be eaten back where herds feed, more the heavier the
// stocking and the tastier the bush, thorns taking most of it; a thicket's middle, a young bush (the
// seedling rules' job) and a farm with no herds are never touched.
//   node tools/edge-browse-check.mjs
const root = new URL('../js/', import.meta.url).href;
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import(root + 'game.js');
const { herbivoryDay } = await import(root + 'sim/herbivory.js');
const { edgeBrowsed } = await import(root + 'sim/grazing.js');
const { T, F } = await import(root + 'config.js');

let failed = 0;
const check = (ok, what, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail ? ` (${detail})` : ''}`); if (!ok) failed++; };

const g = new Game(); g.newGame(7, 'free', 'standard', 'pnw');
const w = g.world, P = g.catalog.plant;
// an empty field, then a 5x5 thicket of snowberry in the middle of it
const x0 = 60, y0 = 60;
for (let y = y0 - 4; y <= y0 + 8; y++) for (let x = x0 - 4; x <= x0 + 8; x++) {
  const i = w.idx(x, y);
  w.terrain[i] = T.MEADOW ?? T.FIELD; w.tree[i] = 0; w.treeG[i] = 0; w.shrub[i] = 0; w.shrubG[i] = 0; w.feature[i] = 0;
}
for (let y = y0; y < y0 + 5; y++) for (let x = x0; x < x0 + 5; x++) { const i = w.idx(x, y); w.shrub[i] = P.snowberry.id; w.shrubG[i] = 1; }
// a herbivory field with nobody on it, then filled flat
w.herbivory = null;
herbivoryDay({ world: w, map: 'pnw', catalog: g.catalog, rng: () => 0, month: 0, stats: {}, wildlife: { agents: [] } });
const stock = kg => { const f = w.herbivory; f.graze.fill(kg); f.browse.fill(0); f.heavy.fill(0); };

// The day's odds a bush is eaten back: the rule rolls them first, so a constant draw v is browsed
// exactly when v is below them. Bisect on v.
const odds = (i, p, g = 1) => {
  let lo = 0, hi = 1;
  for (let k = 0; k < 40; k++) { const v = (lo + hi) / 2; if (edgeBrowsed(w, i, p, g, () => v)) lo = v; else hi = v; }
  return lo;
};
for (let y = y0 - 1; y <= y0 + 5; y++) for (let x = x0 - 1; x <= x0 + 5; x++) w.distWater[w.idx(x, y)] = 9; // (well away from water)
const corner = w.idx(x0, y0), side = w.idx(x0 + 2, y0), middle = w.idx(x0 + 2, y0 + 2);

stock(0);
check(odds(corner, P.snowberry) === 0, 'no herds, no browsing back');
stock(40);
const light = odds(corner, P.snowberry);
stock(120);
const heavy = odds(corner, P.snowberry);
check(light > 0 && heavy > light * 1.5, 'heavier stocking eats the edge back faster', `${(light * 120).toFixed(3)} vs ${(heavy * 120).toFixed(3)} a year`);
check(heavy * 120 < 0.6, 'even heavy stocking takes under 60% of edge bushes a year', `${(heavy * 120).toFixed(2)}`);
check(odds(side, P.snowberry) > 0, 'a bush on the thicket\'s side (open on 3 sides) is an edge bush');
check(odds(middle, P.snowberry) === 0, 'a thicket\'s middle is never touched');
check(odds(corner, P.snowberry, 0.3) === 0, 'a young bush is left to the seedling rules');

// thorns: a rose in the same spot takes less than a snowberry of the same taste would
const rose = P.rose, snow = P.snowberry;
check(rose.thorny && !snow.thorny, 'fixture: rose is thorny, snowberry is not');
w.shrub[corner] = rose.id;
const thorn = odds(corner, rose);
w.shrub[corner] = snow.id;
const expect = (0.5 + 0.5 * rose.browse) / (0.5 + 0.5 * snow.browse) * 0.45;
check(thorn > 0 && Math.abs(thorn / heavy - expect) < 0.02, 'thorns take most of the bite', `${(thorn / heavy).toFixed(2)} of a snowberry's`);

// a fence or brush pile shelters a bush beside it
w.feature[corner] = F.FENCE;
check(odds(corner, P.snowberry) < heavy * 0.2, 'a fence shelters the bush');
w.feature[corner] = 0;

// bank scrub by the water shades the creek: never browsed back
const dw = w.distWater[corner]; w.distWater[corner] = 1;
check(odds(corner, P.snowberry) === 0, 'no browsing back of bank scrub by the water');
w.distWater[corner] = dw;

// a bush under a grown tree is woodland, not a grazed edge
w.tree[corner] = P.alder?.id || P.douglasfir?.id; w.treeG[corner] = 0.8;
check(odds(corner, P.snowberry) === 0, 'no browsing back under a grown tree');

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
