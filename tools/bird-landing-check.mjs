// node tools/bird-landing-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { wingsOpen } = await import('../js/render3d/actors-fly.js');
const { Actors } = await import('../js/render3d/actors.js');
const { waterSurfaceY } = await import('../js/render3d/terrain.js');
import { Game } from '../js/game.js';
import { ANIMAL, ANIMALS } from '../js/data/animals.js';
import { canLand, passable } from '../js/sim/animals.js';
import { T, LEVEL } from '../js/config.js';
import { biome } from '../js/biome.js';
import { mulberry32 } from '../js/rng.js';

Math.random = mulberry32(1987);
let checks = 0;
function check(name, fn) { fn(); checks++; console.log(`PASS ${name}`); }
function setup(map = 'pnw') {
  const g = new Game(); g.newGame(1987, 'free', 'standard', map);
  g.wildlife.agents = []; g.visitors.agents = []; g.residents = [];
  const w = g.world;
  w.terrain.fill(T.RIVER); w.tree.fill(0); w.treeG.fill(0); w.struct.fill(-1);
  w.vh.fill(-4); w.distWater.fill(0);
  // One narrow bank, easily missed by random sampling.
  for (let y = 0; y < w.h; y++) w.terrain[w.idx(25, y)] = T.SOIL;
  return g;
}
function spawn(g, key, x = 30, y = 30) {
  const a = g.wildlife.spawn(ANIMAL[key], x, y, { silent: true });
  a.wait = 10; a.x = x + 0.5; a.y = y + 0.5; return a;
}
const tile = (g, a) => g.world.idx(Math.floor(a.x), Math.floor(a.y));

check('Land birds can cross rivers but sample and roam toward valid landing tiles on all maps', () => {
  for (const map of ['pnw', 'atlanta', 'amazon', 'serengeti', 'chinandega', 'sumatra', 'reef']) {
    const g = setup(map), w = g.world;
    for (const def of ANIMALS.filter(d => d.move === 'fly')) {
      g.wildlife.suit[def.index].fill(1);
      const a = spawn(g, def.key);
      assert.equal(passable(w, tile(g, a), def), true);
      for (let k = 0; k < 12; k++) {
        const [x, y] = g.wildlife.bestTileSample(def, a.x, a.y, 14, 10);
        assert.ok(canLand(w, w.idx(x, y), def), `${map}/${def.key}: sampled landing`);
        if (g.wildlife.roam(a, def)) {
          assert.ok(canLand(w, w.idx(Math.floor(a.tx), Math.floor(a.ty)), def), `${map}/${def.key}: roaming landing`);
        }
      }
    }
  }
});
check('A missed bank is found even when every random sample is open water', () => {
  const g = setup(), def = ANIMAL.kingfisher;
  const [x, y] = g.wildlife.bestTileSample(def, 30, 30, 0, 10);
  assert.equal(x, 25); assert.equal(y, 30);
});
check('Ducks float, waders choose shallows, and water trees remain valid perches', () => {
  const g = setup(), w = g.world, i = w.idx(30, 30);
  assert.equal(canLand(w, i, ANIMAL.mallard), true);
  assert.equal(canLand(w, i, ANIMAL.heron), false);
  for (const t of [T.CREEK, T.MARSH]) {
    w.terrain[i] = t; assert.equal(canLand(w, i, ANIMAL.heron), true);
    assert.equal(canLand(w, i, ANIMAL.robin), false);
  }
  w.tree[i] = 1; w.treeG[i] = 1;
  assert.equal(canLand(w, i, ANIMAL.robin), true);
});
check('Legacy landings and destinations flooded during flight take off toward the bank', () => {
  const g = setup(), a = spawn(g, 'kingfisher');
  a.wait = 0; g.wildlife.load(g.wildlife.serialize());
  const restored = g.wildlife.agents[0]; restored.wait = 0;
  g.wildlife.update(0.05);
  assert.equal(restored.state, 'fly'); assert.equal(restored.flying, true);
  assert.equal(Math.floor(restored.tx), 25);
  restored.tx = restored.x; restored.ty = restored.y; restored.state = 'fly';
  g.wildlife.update(0.05);
  assert.equal(restored.flying, true); assert.equal(restored.wait, 0);
  g.wildlife.update(0.05);
  assert.equal(Math.floor(restored.tx), 25);
  for (let k = 0; k < 300 && restored.state === 'fly'; k++) g.wildlife.update(0.05);
  assert.equal(restored.state, 'idle'); assert.equal(restored.flying, false);
  assert.equal(Math.floor(restored.x), 25);
});
check('Bird bodies stay above water through landing, including deeply carved creeks and marshes', () => {
  for (const [map, key] of [['pnw', 'heron'], ['pnw', 'mallard'], ['pnw', 'kingfisher'], ['serengeti', 'crane']]) {
    const g = setup(map), w = g.world, a = spawn(g, key);
    const actors = new Actors(new THREE.Scene()), right = new THREE.Vector3(1, 0, 0);
    for (const t of [T.RIVER, T.POND, T.CREEK, T.MARSH]) {
      w.terrain[tile(g, a)] = t;
      const surface = waterSurfaceY(w, a.x, a.y);
      for (const altitude of [1, 0.2, 0.06, 0]) {
        a.alt = altitude; a.flying = altitude > 0;
        actors.update(g, right, altitude + 2);
        const pose = actors.pose.get(a.id);
        assert.ok(pose.center.y > surface, `${key}/${t}/${altitude}: body submerged`);
        if (a.flying) assert.ok(pose.y > surface, `${key}: flight is below the surface`);
        else if (key === 'kingfisher') assert.ok(pose.y >= surface, 'legacy land bird has submerged feet');
      }
    }
  }
});
check('Resting reef seabirds keep their bodies above sea level', () => {
  const g = setup('reef'), actors = new Actors(new THREE.Scene());
  const sea = biome.look.underwater.level * LEVEL;
  for (const key of ['booby', 'noddy']) {
    const a = spawn(g, key);
    actors.update(g, new THREE.Vector3(1, 0, 0), 1);
    const pose = actors.pose.get(a.id);
    assert.ok(pose.center.y > sea, `${key}: body below sea level`);
    if (key === 'noddy') assert.ok(Math.abs(pose.y - sea) < 0.01);
  }
});
check('Birds glide between perch, treetop and flight heights instead of jumping', () => {
  const g = setup(), w = g.world, maple = g.catalog.plants.find(p => p && p.key === 'maple').id;
  for (let x = 20; x < 40; x++) { const i = w.idx(x, 30); w.terrain[i] = T.SOIL; w.tree[i] = x % 3 ? maple : 0; w.treeG[i] = 1; }
  const a = spawn(g, 'robin', 22, 30), actors = new Actors(new THREE.Scene()), right = new THREE.Vector3(1, 0, 0);
  a.state = 'idle'; a.flying = false; a.alt = 0;
  let time = 0, last = null, worst = 0;
  const frame = () => { actors.update(g, right, time += 1 / 60); const y = actors.pose.get(a.id).y; if (last != null) worst = Math.max(worst, Math.abs(y - last)); last = y; };
  for (let k = 0; k < 30; k++) frame(); // perched in the crown
  Object.assign(a, { flying: true, state: 'fly', birdGoal: { kind: 'perch' } });
  for (let k = 0; k < 180; k++) { a.alt = Math.min(1, a.alt + 0.05); a.x += 0.06; frame(); } // over trees and the gaps between
  Object.assign(a, { flying: false, state: 'idle', alt: 0, birdGoal: null, x: 34.5 }); // lands in a crown
  for (let k = 0; k < 60; k++) frame();
  assert.ok(worst < 0.25, `a bird's height jumped ${worst.toFixed(2)} in one frame`);
});
check('An owl beats through the descent and folds once at the perch', () => {
  const g = setup(), w = g.world, maple = g.catalog.plants.find(p => p?.key === 'maple').id;
  for (let x = 20; x < 40; x++) {
    const i = w.idx(x, 30);
    w.terrain[i] = T.SOIL; w.tree[i] = x % 3 ? maple : 0; w.treeG[i] = 1;
  }
  const a = spawn(g, 'owl', 22, 30), actors = new Actors(new THREE.Scene()), right = new THREE.Vector3(1, 0, 0);
  Object.assign(a, { flying: false, state: 'idle', alt: 0, phase: 0 });
  let time = 0;
  function frame() {
    a.phase += 0.04;
    actors.update(g, right, time += 1 / 60);
    return actors.pose.get(a.id);
  }
  for (let n = 0; n < 30; n++) frame();
  Object.assign(a, { flying: true, state: 'fly', birdGoal: { kind: 'perch' } });
  for (let n = 0; n < 180; n++) { a.alt = Math.min(1, a.alt + 0.05); a.x += 0.06; frame(); }
  Object.assign(a, { flying: false, state: 'idle', alt: 0, birdGoal: null, x: 34.5 });
  let last = 1, descent = 0, firstPhase, lastPhase;
  for (let n = 0; n < 180; n++) {
    const st = frame(), open = wingsOpen(st.drawFly);
    if (st.birdY - st.restY > 0.08) {
      descent++;
      firstPhase ??= st.drawPhase;
      lastPhase = st.drawPhase;
      assert.ok(open > 0.95, `folded in midair to ${open}`);
    }
    assert.ok(open <= last + 0.001 && last - open < 0.18, `wing opening jumped ${last} to ${open}`);
    last = open;
  }
  assert.ok(descent > 20 && lastPhase - firstPhase > Math.PI, 'wings froze during descent');
  assert.ok(last < 0.01, 'wings stayed open on the perch');
});
console.log(`${checks} bird landing checks passed.`);
