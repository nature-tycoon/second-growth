// River fish don't pile at a marsh lip (decision 0034): node tools/fish-marsh-pile-check.mjs
// - A river fish sent to a marsh tile with only a sliver of water along its near edge (an escape:
//   evadeHunt) reaches it and stops there. Its waypoint, too shallow at the tile's spot, was nudged to
//   the nearest deep water, which can lie in the next tile past the dry part: it pressed at the lip
//   for days, and the rest of its kind fleeing the same way piled up behind it (Sumatra snakeheads
//   269 per 1000 fish samples, seed 1987, 2026-11-24). Now the waypoint stays in that tile, at the
//   point its route reached it by (swimPoint).
// - Sumatra grown three years, five farms with enough snakeheads: they don't pile (river-fish-pile-probe's
//   measure). This also covers the other two causes found then: a fish's roam (and disperse) route
//   now keeps to water it can swim (swimRoute), as its other routes did, and fish fleeing a hunter
//   scatter rather than all darting into the one tile farthest from it (evadeHunt).
import assert from 'node:assert/strict';
import { restoredGame } from './map-audit-fixtures.mjs';
import { mulberry32 } from '../js/rng.js';
import { animalRadius } from '../js/sim/animal-positioning.js';
import { swimDepth, fishDepth, deepWaterNear } from '../js/sim/waterline.js';
import { swimRoute } from '../js/sim/swim-routes.js';
globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS ' + name); };

check('a fish sent to a marsh tile with a sliver of water reaches it, fresh Sumatra', () => {
  Math.random = mulberry32(1987);
  const g = restoredGame('sumatra', 1987), wl = g.wildlife, w = g.world, cat = g.catalog;
  const a = wl.agents.find(o => o.key === 'snakehead'), def = cat.animals[a.sp], need = fishDepth(def);
  wl.agents = [a]; wl.ids = new Map([[a.id, a]]); // (just this fish: nothing to flee, nobody in the way)
  // tiles i (deep) next to j (shallow at its spot) that a route allows, with j's nearest deep water in a third tile
  const cases = [];
  for (let i = 0; i < w.n; i++) {
    const x = i % w.w, y = (i / w.w) | 0;
    if (swimDepth(w, x + 0.5, y + 0.5) < need) continue;
    a.x = x + 0.5; a.y = y + 0.5;
    const swim = swimRoute(wl, a, def);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!w.inb(x + dx, y + dy)) continue;
      const j = w.idx(x + dx, y + dy);
      if (swimDepth(w, x + dx + 0.5, y + dy + 0.5) >= need || !swim(i, j)) continue;
      const p = deepWaterNear(w, x + dx + 0.5, y + dy + 0.5, 0.9, need), k = p && w.idx(Math.floor(p[0]), Math.floor(p[1]));
      if (p && k !== i && k !== j) cases.push([i, j]);
    }
  }
  assert.ok(cases.length >= 1, 'the fixture has a marsh tile with a sliver of water by deep water (map changed?)');
  for (const [i, j] of cases) {
    Object.assign(a, { x: i % w.w + 0.5, y: ((i / w.w) | 0) + 0.5, state: 'walk', path: [j], restSpot: null, moveProgress: null, wait: 0, dormancy: null, run: null, threat: null });
    wl.update(0.05);
    const at = a.restSpot && w.idx(Math.floor(a.restSpot[1]), Math.floor(a.restSpot[2]));
    assert.ok(a.state !== 'walk' || at === j, `its waypoint for tile ${j % w.w},${(j / w.w) | 0} lies in tile ${at % w.w},${(at / w.w) | 0}, past where its route reached`);
    let t = 0.05;
    for (; t < 8 && a.state === 'walk' && a.path?.length; t += 0.05) { wl.update(0.05); }
    assert.ok(t < 8, `the fish never got into tile ${j % w.w},${(j / w.w) | 0} from ${i % w.w},${(i / w.w) | 0}: at ${a.x.toFixed(2)},${a.y.toFixed(2)}`);
    assert.ok(swimDepth(w, a.x, a.y) >= need, `it stopped in water too shallow for it at ${a.x.toFixed(2)},${a.y.toFixed(2)}`);
  }
});

// Judged on the median of five farms: one seed's rate is chaotic (0 to 64 per 1000 on a Mac across ten
// seeds on main, 102.7 for seed 13 on CI's Linux machine, 2026-12-12), the pile-up it guards against was
// 269 and 324 on every seed. Snakeheads are hunted, and a farm now and then is down to a few by year 3:
// a pile is four fish, so a farm with under ten (MIN_FISH) can't show one and the next spare seed is
// grown instead. Seed 13 had 3 to 2 fish and passed, or failed, without telling anything (2026-12-26).
// Too few on four of the eight is not chance (1 to 6 farms in 77), and fails.
const PILE_SEEDS = [1987, 13, 2, 3, 6, 101, 102, 103], FARMS = 5, FRAMES = 80, MIN_FISH = 10, rates = [], thin = [];
for (const seed of PILE_SEEDS) {
  if (rates.length === FARMS) break;
  Math.random = mulberry32(seed);
  const g = restoredGame('sumatra', seed), wl = g.wildlife, w = g.world, cat = g.catalog;
  for (let d = 0; d < 360; d++) { g.dailyTick(); for (let k = 0; k < 10; k++) wl.update(0.1); }
  let samples = 0, piled = 0;
  for (let f = 0; f < FRAMES; f++) {
    if (f % 40 === 0) g.dailyTick();
    wl.update(0.025);
    const fish = wl.agents.filter(a => a.key === 'snakehead' && !a.leaving && w.inb(Math.floor(a.x), Math.floor(a.y)));
    for (const a of fish) {
      samples++;
      const len = animalRadius(a, cat) / 0.65 * 1.5;
      if (fish.filter(b => b !== a && Math.hypot(a.x - b.x, a.y - b.y) < len).length >= 3) piled++;
    }
  }
  const fish = samples / FRAMES, rate = piled / Math.max(1, samples) * 1000;
  if (fish < MIN_FISH) thin.push(seed); else rates.push(rate);
  console.log(`  seed ${seed}, year 3: ${fish.toFixed(1)} snakeheads, ${fish < MIN_FISH ? 'too few to judge, trying a spare seed' : `${rate.toFixed(1)} per 1000 piled`}`);
}
check('most Sumatra farms still have enough snakeheads in year 3 to judge', () => {
  assert.ok(rates.length === FARMS, `only ${rates.length} of ${PILE_SEEDS.length} farms had ${MIN_FISH} snakeheads (too few on seeds ${thin.join(', ')})`);
});
check(`Sumatra snakeheads don't pile up in peat marsh: median of ${FARMS} farms`, () => {
  const median = [...rates].sort((a, b) => a - b)[rates.length >> 1];
  console.log(`  median ${median.toFixed(1)} per 1000 piled (${rates.map(r => r.toFixed(0)).join(', ')})`);
  assert.ok(median < 40, `snakeheads piled ${median.toFixed(1)} per 1000 samples, median of ${FARMS} farms`);
});

console.log(`fish-marsh-pile-check: ${checks} checks passed`);
