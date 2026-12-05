// The Sussex Weald starts as one big ryegrass ley (weald-world.js), so groundcover has to go in over it:
// sowing over an `exotic` farm ley harrows it in (plantTool in js/tools.js). Before that fix the meadow
// brush, and the opening's guided meadow step, planted nothing anywhere on the map (2026-12-05).
// This drives the real tools through ToolActions: the meadow mix over ley, the opening's meadow patch,
// and every planting tool on the map planting somewhere. Native groundcover is still never replaced.
//   node tools/weald-planting-check.mjs
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { ToolActions } from '../js/tool-actions.js';
import { stepPlan, MEADOW } from '../js/ui/opening-plan.js';
import { T } from '../js/config.js';

const fresh = () => { const g = new Game(); g.newGame(1987, 'free', 'standard', 'weald'); g.money = 1e7; return g; };

// 1. The meadow mix sown over the ley: it takes, with its wildflowers and yellow rattle among the seed.
{
  const g = fresh(), w = g.world, P = g.catalog.plant, act = new ToolActions(g, { refreshEnvironment: false });
  const ley = [];
  for (let i = 0; i < w.n; i++) if (w.ground[i] === P.ryegrass.id && w.terrain[i] === T.PASTURE && !w.shrub[i] && !w.tree[i]) ley.push(i);
  assert.ok(ley.length > 2000, `the map starts as ley (${ley.length} tiles)`);
  const tiles = ley.slice(0, 600);
  const s = act.apply('mix_meadow', tiles);
  assert.ok(s && s.count > 300, `meadow mix sown over ley plants (${s?.count} of ${tiles.length})`);
  const sown = new Set(tiles.filter(i => w.ground[i] !== P.ryegrass.id).map(i => g.catalog.plants[w.ground[i]].key));
  for (const k of ['bent', 'knapweed', 'oxeye', 'rattle']) assert.ok(sown.has(k), `${k} among the sown meadow (${[...sown]})`);
  // native groundcover the player sowed is never sown over
  const before = tiles.map(i => w.ground[i]);
  act.apply('plant_buttercup', tiles);
  assert.ok(tiles.every((i, k) => before[k] === P.ryegrass.id || w.ground[i] === before[k]), 'native groundcover is not replaced');
  console.log(`meadow over ley: ${s.count} of ${tiles.length} tiles, species ${[...sown].join(', ')}`);
}

// 2. The opening's guided meadow step can be finished by dragging over its patch.
{
  const g = fresh(), act = new ToolActions(g, { refreshEnvironment: false });
  const plan = stepPlan(g, 'meadow');
  assert.ok(plan, 'the opening has a meadow step on the Weald');
  const s = act.apply(plan.tool, plan.tiles);
  assert.ok(s.count >= MEADOW, `the opening's meadow patch takes ${MEADOW} plants (${s.count} of ${plan.tiles.length})`);
  console.log(`opening meadow step: ${s.count} planted (needs ${MEADOW})`);
}

// 3. Every planting tool on the map plants somewhere on the starting farm.
{
  const g = fresh(), w = g.world, failed = [];
  const tools = Object.values(g.catalog.tools).filter(t => t.cat === 'plants');
  assert.ok(tools.length > 30, `planting tools found (${tools.length})`);
  for (const t of tools) {
    let ok = false;
    for (let i = 0; i < w.n && !ok; i += 7) ok = t.apply(g, i, () => 0, { count: 0, changed: [] }) === true;
    if (!ok) failed.push(t.key);
  }
  assert.deepEqual(failed, [], `every planting tool plants somewhere on the Weald (failed: ${failed})`);
  console.log(`all ${tools.length} planting tools plant on the Weald`);
}
console.log('weald-planting-check: ok');
