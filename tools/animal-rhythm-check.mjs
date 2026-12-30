// node tools/animal-rhythm-check.mjs
// Species traits that gate everyday behaviour (data in js/data/animal-behavior.js):
// - plays: only the young of mammals that play-chase do (Cole saw a Pacific chorus frog "Playing").
// - nocturnal: bats (and flying squirrels) are out from sunset to before dawn as drawn, and in their
//   roosts by day (Cole saw a bat flying around in daylight). Counts bats drawn by day and by night.
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
import { Game } from '../js/game.js';
import { BIOME_LIST, mapCatalog } from '../js/biome.js';
import { DAYS_PER_YEAR, T, F } from '../js/config.js';
import { play } from '../js/sim/animal-life.js';
import { roostingNow } from '../js/data/animal-activity.js';
import { tr } from '../js/i18n.js';
import '../js/lang/es.js';
const THREE = await import('three');
const { Actors } = await import('../js/render3d/actors.js');
let checks = 0;
function check(name, fn) { fn(); checks++; console.log(`PASS ${name}`); }
const fixed = (v, fn) => { const r = forcedSimRandom(); forceSimRandom(() => v); try { return fn(); } finally { forceSimRandom(r); } };
function setup(map) {
  const g = new Game(); g.newGame(1987, 'free', 'standard', map);
  g.wildlife.agents = []; g.wildlife.flyovers = []; g.wildlife.passageWait = 1e6; g.wildlife.recount();
  const w = g.world;
  for (let y = 20; y < 40; y++) for (let x = 20; x < 50; x++) { const i = w.idx(x, y); w.terrain[i] = T.SOIL; w.struct[i] = -1; w.tree[i] = 0; w.feature[i] = 0; w.fire[i] = 0; }
  return g;
}
const spawnYoung = (g, key, x, y) => { const a = g.wildlife.spawn(g.catalog.animal[key], x, y, { silent: true }); Object.assign(a, { x: x + 0.5, y: y + 0.5, juvenile: true, age: 5, state: 'idle', wait: 99 }); return a; };

check('Only mammals play, and never the slow solitary ones; no amphibian, reptile, fish, bird or insect', () => {
  for (const b of BIOME_LIST) for (const d of mapCatalog(b.id).animals) {
    const plays = d.behavior.plays;
    if (d.group !== 'Mammals') assert.equal(plays, false, `${b.id}/${d.key} (${d.group}) must not play`);
    if (['sloth', 'armadillo', 'anteater', 'pangolin', 'bat'].includes(d.sprite.kind)) assert.equal(plays, false, `${b.id}/${d.key}`);
  }
  assert.equal(mapCatalog('pnw').animal.elk.behavior.plays, true);
});
check('Two young chorus frogs side by side never start a game of tag; two fawns do', () => {
  const g = setup('pnw'), wl = g.wildlife;
  const f = spawnYoung(g, 'treefrog', 30, 30); spawnYoung(g, 'treefrog', 31, 30);
  assert.equal(fixed(0, () => play(wl, f, g.catalog.animal.treefrog)), false);
  assert.notEqual(f.state, 'play');
  const d = spawnYoung(g, 'deer', 30, 34); spawnYoung(g, 'deer', 31, 34);
  assert.equal(fixed(0, () => play(wl, d, g.catalog.animal.deer)), true);
  assert.equal(d.state, 'play');
});
check('Bats (and flying squirrels) are the night animals, on every map that has them', () => {
  for (const b of BIOME_LIST) for (const d of mapCatalog(b.id).animals)
    assert.equal(d.behavior.nocturnal, d.sprite.kind === 'bat' || d.key === 'flyingsquirrel', `${b.id}/${d.key}`);
});
check('Bats fly into cover before disappearing; they come out one by one at dusk and all are out at night', () => {
  for (const map of ['pnw', 'atlanta', 'weald', 'chinandega', 'sumatra']) {
    const g = setup(map), bat = g.catalog.animals.find(d => d.sprite.kind === 'bat');
    const bats = [];
    for (let k = 0; k < 20; k++) { const a = g.wildlife.spawn(bat, 25 + k, 30, { silent: true }); Object.assign(a, { x: 25.5 + k, y: 30.5, state: 'fly', flying: true, alt: 1, tx: 25.5 + k, ty: 31 }); bats.push(a); }
    const w = g.world;
    for (let x = 25; x < 45; x++) {
      const i = w.idx(x, 32);
      if (bat.behavior.dayRoost === 'canopy') { w.tree[i] = 1; w.treeG[i] = 1; }
      else w.feature[i] = F.NESTBOX;
    }
    const robin = g.catalog.animals.find(d => d.group === 'Birds');
    const bird = g.wildlife.spawn(robin, 22, 22, { silent: true });
    const actors = new Actors(new THREE.Scene());
    const drawn = (out, t) => { actors.nightOut = out; actors.update(g, new THREE.Vector3(1, 0, 0), t); return bats.filter(a => actors.pose.get(a.id)).length; };
    g.nightOut = 0;
    g.wildlife.update(0.04);
    assert.equal(drawn(0, 0.1), bats.length, map + ' visible in transit');
    assert.ok(bats.every(a => a.y > 30.5 && a.y < 30.7 && a.state === 'fly'));
    for (let n = 0; n < 30; n++) g.wildlife.update(0.1);
    assert.ok(bats.every(a => a.state === 'idle' && a.y === 32.5 && !a.flying), map + ' reached cover');
    assert.equal(drawn(0, 1), 0, `${map}: bats drawn at midday`);
    assert.ok(actors.pose.get(bird.id), `${map}: day animals still drawn`);
    for (let n = 0; n < 30; n++) g.wildlife.update(0.1);
    assert.ok(bats.every((a, k) => a.x === k + 25.5 && a.y === 32.5), map + ' still in shelter');
    assert.equal(roostingNow(bats[0], bat, 0), true);
    g.nightOut = 0.5; g.wildlife.update(0.02);
    const dusk = drawn(0.5, 2);
    assert.ok(dusk > 0 && dusk < bats.length, `${map}: some out at dusk, not all (${dusk}/${bats.length})`);
    g.nightOut = 1; g.wildlife.update(0.02);
    assert.ok(bats.every(a => !a.dayRoost));
    assert.equal(drawn(1, 3), bats.length, `${map}: all out at night`);
    assert.equal(drawn(undefined, 4), bats.length, 'with no drawn clock (the day cycle off) bats fly as before');
    assert.notEqual(tr('Roosting until dusk', 'es'), 'Roosting until dusk');
  }
});
check('Roost removal redirects flight to a safe building, then to the edge if all cover is lost', () => {
  const g = setup('pnw'), w = g.world, wl = g.wildlife, def = g.catalog.animal.bat;
  w.tree.fill(0); w.feature.fill(0); w.struct.fill(-1); w.fire.fill(0);
  const a = wl.spawn(def, 4, 30, { silent: true });
  Object.assign(a, { x: 4.5, y: 30.5, state: 'idle' });
  w.feature[w.idx(6, 30)] = F.SNAG;
  w.struct[w.idx(8, 30)] = w.structures.push({ type: 'barn' }) - 1;
  g.nightOut = 0;
  wl.update(0.1); assert.equal(a.tx, 6.5);
  w.feature.fill(0);
  wl.update(0.1); assert.equal(a.tx, 8.5);
  for (let n = 0; n < 30; n++) wl.update(0.1);
  assert.equal(a.x, 8.5); assert.ok(roostingNow(a, def, 0));
  w.struct.fill(-1);
  wl.update(0.1); assert.ok(a.x < 8.5 && a.x > 8 && !roostingNow(a, def, 0));
  for (let n = 0; n < 50; n++) wl.update(0.1);
  assert.equal(a.x, 0.5); assert.ok(roostingNow(a, def, 0));
  wl.load(wl.serialize());
  const loaded = wl.ids.get(a.id);
  wl.update(0.1);
  assert.equal(loaded.x, 0.5); assert.ok(roostingNow(loaded, def, 0));
  g.nightOut = undefined; wl.update(0.1);
  assert.ok(!loaded.dayRoost && !loaded.leaving);
});
console.log(`${checks} rhythm checks passed.`);
