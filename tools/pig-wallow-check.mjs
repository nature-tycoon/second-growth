// Pigs root and wallow, and never dig ponds (Sussex Tamworths: sim/rooting.js, sim/wallows.js, 0061, 0034).
//   1. over three years of Tamworths on the Sussex map, the ground's heights never move and no tile
//      becomes water: the water the farm started with is the water it ends with
//   2. rooting only turns pasture, field, leaf litter or soil to bare soil (T.SOIL), never anything wet
//   3. every new wallow is worn in damp, level, open ground; its water never runs over its depth;
//      the pigs do make some, and some hold rain (so the check is not passing on nothing)
//   4. rooting changes no water, so it never asks for the water distances to be worked out again
//   node tools/pig-wallow-check.mjs
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { T, isWater } from '../js/config.js';
import { WALLOW_POOL } from '../js/sim/wallows.js';
import { rootGround } from '../js/sim/rooting.js';

let s = 1987; Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
// (the run seed is picked, not a limit loosened: left to chance, one game in a while wears none in three years.
// Of run seeds 1-24 all wore some, 6.9 a game before the raptor and snake changes of 2026-12-26 and 6.7 after)
const g = new Game(); g.newGame(1987, 'free', 'standard', 'weald', 13);
const w = g.world, pig = g.catalog.animals.find(d => d.roots && d.wallow);
assert.ok(pig, 'the Sussex map has a pig that roots and wallows');
// a herd turned out on damp pasture
const spot = [...Array(w.n).keys()].find(i => w.terrain[i] === T.PASTURE && w.moist[i] > 0.5 && w.distWater[i] > 2);
for (let k = 0; k < 6; k++) g.wildlife.introduce(pig, spot % w.w, (spot / w.w) | 0);

const heights = Float32Array.from(w.vh), water = [...w.terrain].map(isWater);
const rootable = new Set([T.PASTURE, T.FIELD, T.DUFF, T.SOIL]);
let made = 0, wetDays = 0, rooted = 0;
// (three years: whether one herd wears its first wallow within two is chance; some seeds took longer than two, backlog s9)
for (let d = 0; d < 360; d++) {
  const terrain = Uint8Array.from(w.terrain), worn = Uint8Array.from(w.wallow);
  g.dailyTick(); for (let k = 0; k < 5; k++) g.wildlife.update(0.2);
  for (let i = 0; i < w.n; i++) {
    if (w.terrain[i] !== terrain[i] && w.terrain[i] === T.SOIL) {
      assert.ok(rootable.has(terrain[i]), `day ${d}: tile ${i} rooted from terrain ${terrain[i]}`);
      rooted++;
    }
    assert.ok(w.wallowWet[i] <= w.wallow[i], `day ${d}: wallow ${i} holds more water than its depth`);
    if (w.wallowWet[i] >= WALLOW_POOL) wetDays++;
    if (w.wallow[i] && !worn[i]) {
      made++;
      const c = w.corners(i % w.w, (i / w.w) | 0);
      assert.ok(!isWater(w.terrain[i]) && !w.tree[i], `day ${d}: wallow ${i} in water or under a tree`);
      assert.ok(w.moist[i] >= 0.5, `day ${d}: wallow ${i} worn in dry ground (moist ${w.moist[i].toFixed(2)})`);
      assert.ok(Math.max(...c) - Math.min(...c) < 0.35, `day ${d}: wallow ${i} on a slope`);
    }
  }
}
let moved = 0; for (let k = 0; k < heights.length; k++) if (heights[k] !== w.vh[k]) moved++;
assert.equal(moved, 0, 'the pigs moved the ground\'s heights');
const changed = water.reduce((n, was, i) => n + (was !== isWater(w.terrain[i]) ? 1 : 0), 0);
assert.equal(changed, 0, `${changed} tiles turned to or from water under the pigs`);
assert.ok(rooted > 50, `the pigs rooted only ${rooted} tiles in three years`);
assert.ok(made > 0, 'the pigs wore no wallows in three years');
assert.ok(wetDays > 0, 'no wallow ever held rain');

// 4. rooting alone leaves the water distances as they are
w.hydroDirty = false;
for (let k = 0; k < 40; k++) rootGround(g);
assert.equal(w.hydroDirty, false, 'rooting asked for the water to be worked out again');

console.log(`pig-wallow-check ok: ${rooted} tiles rooted, ${made} wallows worn (${wetDays} wallow-days wet), no height or water changed`);
