// Pine marten follow-ups (decision 0068, idea batch backlog s5), through game.update and
// Actors.update with the trees built (tools/marten-motion-probe.mjs):
// - coming down from the crown to hunt on the ground it is drawn climbing down the trunk, letting go
//   of the wood, not popping to the ground (it popped up to 0.39 a frame, held on 74-377 frames);
// - a catch on the ground is eaten there, not drawn up in the tree;
// - its paws stay on the ground walking there (no sinking into hollows, no floating);
// - it is drawn where it makes its catch, not still running down the trunk (trunk-run.js);
// - a thirsty marten goes to drink before it hunts (climbers.js climberDrink);
// - in spring it takes eggs and chicks from a nest in reach, which then ends empty (nest-raids.js).
import assert from 'node:assert/strict';
import { martenRun } from './marten-motion-probe.mjs';
globalThis.localStorage ||= { getItem() { return null; }, setItem() {}, removeItem() {} };

let raids = 0;
for (const [seed, prey] of [[7, 'vole'], [11, 'greysquirrel'], [23, 'vole']]) {
  const r = martenRun({ seconds: 40, prey, seed, nests: 5 }), name = `seed ${seed}, ${prey}`;
  assert.ok(r.ground > 200 && r.caught >= 1, `${name}: the marten must come down and catch on the ground in the test (${r.ground} frames, ${r.caught} caught)`);
  assert.equal(r.held, 0, `${name}: on the ground it is never drawn holding a branch up in the tree`);
  assert.ok(r.down < 0.1, `${name}: climbs down and back up at a climbing pace, not a drop (${r.down.toFixed(3)} a frame)`);
  assert.equal(r.feedUp, 0, `${name}: a catch made on the ground is eaten on the ground`);
  assert.ok(r.sunk === 0 && r.maxSunk < 0.03, `${name}: paws not in the ground (${r.sunk} frames, deepest ${r.maxSunk.toFixed(3)})`);
  assert.ok(r.catchLag < 0.3, `${name}: a catch is made where the marten is drawn, not tiles ahead of it (${r.catchLag.toFixed(2)})`);
  assert.equal(r.raidedEmpty, r.raids, `${name}: every raided nest is drawn empty`);
  raids += r.raids;
  console.log(`PASS ${name}: ${r.ground} ground frames, never held, step ≤ ${r.down.toFixed(3)}, deepest paw ${r.maxSunk.toFixed(3)}, ${r.raids} nest raided`);
}
assert.ok(raids >= 2, `martens with jays sitting on eggs in their oaks take some (${raids} raids over three runs)`);

// thirst first: a marten that is hungry but thirstier walks to water rather than hunt
{
  const { Game } = await import('../js/game.js');
  const g = new Game(); g.newGame(1987, 'free', 'standard', 'weald');
  const w = g.world, wl = g.wildlife, def = g.catalog.animal.pinemarten;
  let at = -1;
  for (let i = 0; i < w.n && at < 0; i++) if (w.tree[i] && w.treeG[i] > 0.6 && w.distWater[i] >= 3 && w.distWater[i] <= 6) at = i;
  assert.ok(at >= 0, 'a tree a few tiles from water');
  wl.agents = [];
  const a = wl.spawn(def, at % w.w, at / w.w | 0, { silent: true, age: 800 });
  a.move = 'tree'; a.hunger = 9; a.thirst = 40;
  const v = wl.spawn(g.catalog.animal.vole, at % w.w + 2, (at / w.w | 0) + 1, { silent: true, age: 300 });
  v.move = 'ground';
  wl.chooseTarget(a, def);
  assert.notEqual(a.state, 'hunt', 'a thirsty marten does not hunt first');
  assert.ok(a.waterTrip || a.drinkT > 0 || a.state === 'approach', `it walks to the water to drink (${a.state})`);
  assert.equal(a.move, 'ground', 'down the trunk to walk there');
  console.log(`PASS thirst first: ${a.state}, water trip ${!!a.waterTrip}`);
}
console.log('marten-check: ok');
process.exit(0);
