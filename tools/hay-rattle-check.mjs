// Yellow rattle and the hay cut (sim/hay.js, decision 0062).
//   1. rattle weakens the grass on and beside it: ryegrass grows at 30%, a native grass at 50%,
//      two tiles away not at all; a wildflower seed gets into rattled grass far more often
//   2. a sown meadow holds less grass over four years with its rattle than with the rattle swapped
//      for another flower
//   3. a July cut sets grass back (but not below the meadow-hold line), mows scrub and tree seedlings
//      (not a planted, guarded one), leaves grown bushes, charges like a tool and keeps the flowers'
//      seed; a spring cut costs the flowers that year's seed and kills the annual rattle
//   4. the cut opens the sward to wildflower seed; stubble by the month; saved and undone
//   5. other maps: no rattle map; a cut on the savanna is only a cut
//   node tools/hay-rattle-check.mjs
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { ToolActions } from '../js/tool-actions.js';
import { Undo } from '../js/undo.js';
import { T, DAYS_PER_MONTH, DAYS_PER_YEAR } from '../js/config.js';
import { markRattle, rattleDrain, seedCut, stubble, swardOpened } from '../js/sim/hay.js';
import { trySeed, updatePlants } from '../js/sim/plants.js';
import { GUARDED } from '../js/sim/tree-guard.js';
import { mulberry32 } from '../js/rng.js';

const fresh = (map = 'weald', seed = 1987) => { const g = new Game(); g.newGame(seed, 'free', 'standard', map); g.money = 1e7; return g; };
const atMonth = (g, m) => { g.day = Math.floor(g.day / DAYS_PER_YEAR + 1) * DAYS_PER_YEAR + m * DAYS_PER_MONTH; };
// a block of open ley, well away from water, trees and bushes
function leyBlock(g, size) {
  const w = g.world, P = g.catalog.plant;
  const ok = i => w.ground[i] === P.ryegrass.id && w.terrain[i] === T.PASTURE && !w.shrub[i] && !w.tree[i] && w.distWater[i] > 3 && w.struct[i] < 0;
  for (let y = 4; y < w.h - size - 4; y++) for (let x = 4; x < w.w - size - 4; x++) {
    const tiles = [];
    for (let yy = 0; yy < size; yy++) for (let xx = 0; xx < size; xx++) tiles.push((y + yy) * w.w + x + xx);
    if (tiles.every(ok)) return { x, y, tiles };
  }
  throw new Error(`no ${size}x${size} block of open ley`);
}

// 1. what rattle does to the grass round it
{
  const g = fresh(), w = g.world, P = g.catalog.plant;
  const { x, y } = leyBlock(g, 6), at = (dx, dy) => (y + dy) * w.w + x + dx;
  const r = at(1, 1), near = at(2, 1), far = at(4, 1), bentTile = at(1, 2);
  w.setPlant(r, P.rattle, 1);
  w.setPlant(bentTile, P.bent, 0.3);
  for (const i of [near, far]) w.groundG[i] = 0.3;
  markRattle(w, g.catalog, g.day);
  assert.ok(Math.abs(rattleDrain(w, near, P.ryegrass) - 0.7) < 0.01, `ryegrass beside rattle loses 70% (${rattleDrain(w, near, P.ryegrass)})`);
  assert.ok(Math.abs(rattleDrain(w, bentTile, P.bent) - 0.5) < 0.01, 'a native grass loses half');
  assert.equal(rattleDrain(w, far, P.ryegrass), 0, 'two tiles away: nothing');
  assert.equal(rattleDrain(w, near, P.knapweed), 0, 'wildflowers are not touched');
  // a day's growth, beside rattle and away from it (same plant, same suitability bar a hair)
  atMonth(g, 3);
  const before = [w.groundG[near], w.groundG[far]];
  updatePlants(g);
  const dn = w.groundG[near] - before[0], df = w.groundG[far] - before[1];
  assert.ok(df > 0 && dn > 0 && Math.abs(dn / df - 0.3) < 0.08, `ryegrass beside rattle grows at ~30% (${(dn / df).toFixed(2)})`);
  // a wildflower seed landing on full ryegrass, same tile, with rattle beside it and without
  const tries = rattled => {
    let n = 0;
    w.setPlant(r, rattled ? P.rattle : P.oxeye, 1); markRattle(w, g.catalog, g.day);
    const rng = mulberry32(5);
    for (let k = 0; k < 3000; k++) { w.ground[near] = P.ryegrass.id; w.groundG[near] = 1; if (trySeed(w, P.knapweed, near, rng)) n++; }
    return n;
  };
  const withR = tries(true), without = tries(false);
  assert.ok(withR > Math.max(30, 3 * without), `knapweed takes rattled ryegrass more often (${withR} vs ${without} of 3000)`);
  console.log(`rattle: ryegrass growth x${(dn / df).toFixed(2)} beside it; knapweed into ryegrass ${withR} vs ${without} of 3000`);
}

// 2. a sown meadow over four years, with its rattle and with the rattle swapped for oxeye: less grass
// with rattle (summed over three seeds; the wildflower count moves less and is noisier, so it is only reported)
{
  const run = (seed, keep) => {
    const g = fresh('weald', seed), w = g.world, P = g.catalog.plant, act = new ToolActions(g, { refreshEnvironment: false });
    const { tiles } = leyBlock(g, 16);
    act.apply('mix_meadow', tiles);
    if (!keep) for (const i of tiles) if (w.ground[i] === P.rattle.id) w.ground[i] = P.oxeye.id;
    for (let d = 0; d < 4 * DAYS_PER_YEAR; d++) g.dailyTick();
    const type = i => w.ground[i] && g.catalog.plants[w.ground[i]].look.type;
    return { grass: tiles.filter(i => ['grass', 'tallgrass'].includes(type(i))).length, forb: tiles.filter(i => ['forb', 'tallforb'].includes(type(i))).length };
  };
  const a = { grass: 0, forb: 0 }, b = { grass: 0, forb: 0 };
  for (const seed of [1987, 7, 42]) { const r = run(seed, true), q = run(seed, false); a.grass += r.grass; a.forb += r.forb; b.grass += q.grass; b.forb += q.forb; }
  assert.ok(a.grass < b.grass * 0.95, `less grass with rattle after four years (${a.grass} vs ${b.grass})`);
  console.log(`sown meadow after 4 years (three seeds): grass ${a.grass} with rattle, ${b.grass} without; wildflowers ${a.forb} vs ${b.forb}`);
}

// 3–4. the hay cut
{
  const g = fresh(), w = g.world, P = g.catalog.plant, undo = new Undo(g), act = new ToolActions(g, { refreshEnvironment: false, undo });
  const { x, y, tiles } = leyBlock(g, 8), at = (dx, dy) => (y + dy) * w.w + x + dx;
  const grass = at(0, 0), forb = at(1, 0), scrub = at(2, 0), bush = at(3, 0), sap = at(4, 0), caged = at(5, 0), rat = at(6, 0);
  w.groundG[grass] = 1;
  w.setPlant(forb, P.knapweed, 1);
  w.setPlant(scrub, P.hawthorn, 0.2);
  w.setPlant(bush, P.blackthorn, 0.8);
  w.setPlant(sap, P.oak, 0.1);
  w.setPlant(caged, P.oak, 0.1); w.guard[caged] = GUARDED;
  w.setPlant(rat, P.rattle, 1);
  atMonth(g, 4); // July
  const money = g.money, row = [grass, forb, scrub, bush, sap, caged, rat];
  const s = act.apply('hay', row);
  assert.ok(Math.abs(w.groundG[grass] - 0.42) < 1e-6, `grass cut to 0.42, above the meadow-hold line (${w.groundG[grass]})`);
  assert.ok(w.groundG[forb] <= 0.45 && w.ground[forb] === P.knapweed.id, 'the wildflower is cut, not killed');
  assert.equal(w.shrub[scrub], 0, 'a hawthorn seedling is mowed');
  assert.ok(w.shrub[bush] === P.blackthorn.id && Math.abs(w.shrubG[bush] - 0.8) < 1e-6, 'a grown blackthorn is mowed round');
  assert.equal(w.tree[sap], 0, 'an oak seedling is mowed');
  assert.equal(w.tree[caged], P.oak.id, 'a guarded oak is left');
  assert.equal(w.ground[rat], P.rattle.id, 'July: the rattle has seeded and stays');
  assert.equal(s.count, 6, `six tiles cut (the grown bush refused; the guarded oak's grass is cut round it): ${s.count}`);
  assert.ok(Math.abs(money - g.money - 6 * g.catalog.tools.hay.cost) < 1e-6, 'charged as a tool');
  assert.equal(seedCut(w, forb, P.knapweed, g.day), false, 'a July cut keeps the flowers\' seed');
  assert.equal(stubble(w, grass, g.day), 1, 'stubble this month');
  assert.equal(stubble(w, grass, g.day + DAYS_PER_MONTH), 0.5, 'fading next month');
  assert.equal(stubble(w, grass, g.day + 2 * DAYS_PER_MONTH), 0, 'grown back after that');
  // the cut sward is open to wildflower seed for a while
  markRattle(w, g.catalog, g.day);
  assert.ok(swardOpened(w, grass, P.oxeye, P.ryegrass), 'the cut grass is open to wildflower seed');
  w.today = g.day + 8 * DAYS_PER_MONTH;
  assert.ok(!swardOpened(w, grass, P.oxeye, P.ryegrass), 'and closes again by next year');
  assert.ok(!swardOpened(w, grass, P.oak, P.ryegrass), 'not to trees');
  // the cut short grass still keeps scrub seed out as a full sward does
  {
    const seeds = cut => { let n = 0; const rng = mulberry32(9);
      for (let k = 0; k < 3000; k++) { w.shrub[grass] = 0; w.shrubG[grass] = 0; w.groundG[grass] = cut ? 0.42 : 1; if (!cut) w.hayDay[grass] = 0; else w.hayDay[grass] = g.day + 1; if (trySeed(w, P.hawthorn, grass, rng)) n++; }
      w.shrub[grass] = 0; w.shrubG[grass] = 0; w.groundG[grass] = 0.42; w.hayDay[grass] = g.day + 1; return n; };
    w.today = g.day;
    const c = seeds(true), u = seeds(false);
    assert.ok(c <= u * 1.2 + 5, `hawthorn seed takes no more often on cut grass (${c} vs ${u} of 3000)`);
  }
  // saved and loaded
  const data = JSON.parse(JSON.stringify(g.saveData()));
  assert.ok(data.world.arrays.hayDay, 'hay days are saved');
  // undo takes the cut back, including the hay days
  undo.undo(null);
  assert.equal(w.groundG[grass], 1, 'undo: the grass is back');
  assert.ok(row.every(i => !w.hayDay[i]), 'undo: no cut recorded');
  // a spring cut: the flowers lose the year's seed, and the annual rattle is gone
  atMonth(g, 1); // April
  w.setPlant(forb, P.knapweed, 1); w.setPlant(rat, P.rattle, 1);
  act.apply('hay', [forb, rat]);
  assert.equal(w.ground[rat], 0, 'April: the rattle is cut before it seeds');
  assert.equal(seedCut(w, forb, P.knapweed, g.day + 3 * DAYS_PER_MONTH), true, 'April: no seed this summer');
  assert.equal(seedCut(w, forb, P.ryegrass, g.day + 3 * DAYS_PER_MONTH), false, '(grass isn\'t held to the flowers\' seed)');
  assert.equal(seedCut(w, forb, P.knapweed, g.day + DAYS_PER_YEAR), false, 'and seeds again next year');
  // nothing to cut: open water, the road, short grass
  assert.equal(act.apply('hay', [forb])?.count ?? 0, 0, 'already cut short: nothing to cut');
  console.log('hay cut: July and April cuts, undo and save as expected');
}

// 5. other maps
{
  const g = fresh('pnw'), w = g.world;
  updatePlants(g);
  assert.equal(w.rattled, null, 'no rattle on Hollis: no rattle map');
  assert.ok(g.catalog.tools.hay, 'the hay tool is on Hollis');
  const sv = fresh('serengeti'), act = new ToolActions(sv, { refreshEnvironment: false });
  atMonth(sv, 1);
  let i = 0; const v = sv.world;
  while (i < v.n && !(v.ground[i] && v.groundG[i] > 0.6 && !v.tree[i] && !v.shrub[i] && v.terrain[i] !== T.ROAD)) i++;
  const s = act.apply('hay', [i]);
  assert.equal(s.count, 1, 'a cut on the savanna');
  assert.ok(!(v.hayDay[i] < 0), 'the savanna has no spring cut: no seed lost to timing');
  // every terrain on the reef answers null or true
  const reef = fresh('reef');
  for (let k = 0; k < reef.world.n; k += 3) { const r = reef.catalog.tools.hay.apply(reef, k, () => 0, { count: 0 }); assert.ok(r === null || r === true); }
  console.log('other maps: no rattle map on Hollis, a plain cut on the savanna');
}
console.log('hay-rattle-check: ok');
