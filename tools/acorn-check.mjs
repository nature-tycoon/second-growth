// Clonal shrubs and acorns (docs/decisions/0027-plant-succession.md, sim/acorns.js): a clonal
// shrub's suckers come up beside it; mast years are map-wide, about 2 years in 7, each followed by
// a lean one, and the same after a reload; acorns fall only in September and October; a jay buries
// them hundreds of metres off, a squirrel tens, preferring open ground by a wood edge, and logs each
// cache for the drawing; with no cacher they drop under the parent.
//   node tools/acorn-check.mjs
// tools/acorn-clump-probe.mjs measures the long-run effect (clumpiness, oak seedling distances).
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const { Game } = await import('../js/game.js');
const { World } = await import('../js/world.js');
const { setBiome } = await import('../js/biome.js');
const { PLANT } = await import('../js/data/plants.js');
const { sucker } = await import('../js/sim/plants.js');
const { mastCrop, acornDay, acornFall, cacheSpots, ACORN_MONTHS } = await import('../js/sim/acorns.js');
const { mulberry32 } = await import('../js/rng.js');
const { T, DAYS_PER_MONTH } = await import('../js/config.js');

let checks = 0;
function check(name, fn) { fn(); checks++; console.log('PASS ' + name); }

function plot(size) {
  setBiome('pnw');
  const w = new World(size, size);
  w.terrain.fill(T.SOIL); w.moist.fill(0.4); w.baseMoist.fill(0.4); w.soil.fill(0.6); w.distWater.fill(10); w.distLog.fill(255);
  return w;
}
const g = new Game();
g.newGame(1987, 'free', 'standard', 'pnw');
const jay = g.catalog.animal.jay, squirrel = g.catalog.animal.squirrel;

check('mast years: about 2 in 7, a lean year after each, never two in a row', () => {
  const c = [];
  for (let y = 1; y <= 3000; y++) c.push(mastCrop(g, y));
  const top = Math.max(...c), low = Math.min(...c);
  const mast = c.filter(v => v === top).length / c.length;
  assert.ok(mast > 0.25 && mast < 0.33, `mast share ${mast}`);
  for (let k = 1; k < c.length; k++) {
    if (c[k - 1] === top) assert.equal(c[k], low, `year ${k + 1} follows a mast year`);
    else assert.notEqual(c[k], low, `a lean year only after a mast (year ${k + 1})`);
  }
});

check('the crop is the same for the same run seed and differs with another', () => {
  const g2 = new Game(); g2.newGame(1987, 'free', 'standard', 'pnw', g.runSeed);
  const g3 = new Game(); g3.newGame(1987, 'free', 'standard', 'pnw', g.runSeed + 1);
  const seq = gg => Array.from({ length: 60 }, (_, y) => mastCrop(gg, y + 1)).join();
  assert.equal(seq(g2), seq(g));
  assert.notEqual(seq(g3), seq(g));
});

check('acorns fall only in the acorn months', () => {
  for (let m = 0; m < 12; m++) {
    g.day = m * DAYS_PER_MONTH;
    const plan = acornDay(g);
    if (ACORN_MONTHS.includes(m)) assert.ok(plan && plan.rate[PLANT.oak.id] > 0, `month ${m}`);
    else assert.equal(plan, null, `month ${m}`);
  }
});

// one grown oak in the middle of an open plot with a wood edge to the east
function carried(plan, n = 400) {
  const w = plot(160), rng = mulberry32(11), cx = 80, cy = 80;
  for (let y = 0; y < 160; y++) for (let x = 120; x < 160; x++) { const i = w.idx(x, y); w.tree[i] = PLANT.fir.id; w.treeG[i] = 1; }
  const o = w.idx(cx, cy); w.tree[o] = PLANT.oak.id; w.treeG[o] = 1;
  const ds = [], tried = [];
  for (let k = 0; k < n; k++) {
    const j = acornFall(w, PLANT.oak, cx, cy, rng, plan, (ww, p, i) => { tried.push(i); return false; });
    if (j >= 0) ds.push(Math.hypot(j % w.w - cx, ((j / w.w) | 0) - cy));
  }
  ds.sort((a, b) => a - b);
  return { w, ds, med: ds[ds.length >> 1] ?? 0, tried };
}

check('a jay carries acorns far, a squirrel near; without either they drop under the oak', () => {
  const both = { rate: [], crop: 1, far: jay, near: squirrel, day: 5 };
  const r = carried(both);
  const jays = cacheSpots(r.w).filter(c => c.by === 'jay').length;
  assert.ok(jays > 0 && cacheSpots(r.w).some(c => c.by === 'squirrel'), 'both cache');
  assert.ok(cacheSpots(r.w).length <= 64, 'the cache log stays short');
  const sq = carried({ ...both, far: null }), none = carried({ ...both, far: null, near: null });
  const jayOnly = carried({ ...both, near: null });
  assert.ok(jayOnly.med > 12, `jay median ${jayOnly.med}`);
  assert.ok(sq.med >= 1 && sq.med < 8, `squirrel median ${sq.med}`);
  assert.ok(none.ds.length < 400 * 0.4 && none.ds.every(d => d <= 2.9), 'dropped acorns land under the crown and mostly come to nothing');
  assert.equal(cacheSpots(none.w).length, 0, 'nothing cached without a cacher');
});

check('a jay prefers open ground by a wood edge', () => {
  const r = carried({ rate: [], crop: 1, far: jay, near: null, day: 5 }, 300);
  const w = r.w;
  const atEdge = cacheSpots(w).filter(c => { const x = c.to % w.w; return x >= 117 && x < 120; }).length;
  const underWood = cacheSpots(w).filter(c => (c.to % w.w) >= 120).length;
  assert.ok(atEdge > underWood, `edge ${atEdge}, under the wood ${underWood}`);
});

check('a clonal shrub suckers onto the tiles beside it', () => {
  const w = plot(20), rng = mulberry32(3);
  assert.ok(PLANT.snowberry.clonal);
  const seen = [];
  for (let k = 0; k < 200; k++) {
    const before = new Set(); for (let i = 0; i < w.n; i++) if (w.shrub[i]) before.add(i);
    w.seedLog = (p, i, reason) => { if (!reason) seen.push({ i, from: w.seedFrom }); };
    sucker(w, PLANT.snowberry, 10, 10, rng);
  }
  assert.ok(seen.length > 0, 'some suckers take');
  for (const s of seen) {
    assert.equal(s.from, 'sucker');
    assert.ok(Math.max(Math.abs(s.i % 20 - 10), Math.abs(((s.i / 20) | 0) - 10)) === 1, 'right beside the parent');
  }
  assert.equal(w.seedFrom, 'parent');
});

console.log(`${checks} acorn and clonal shrub checks passed.`);
