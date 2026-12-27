// node tools/bird-hover-check.mjs
// A hummingbird at a flower (actors-hover.js): it hangs with its bill level and in a bloom the game drew, its
// wings beat on a clock that never stands still, runs backwards or skips a stroke at any frame rate or game speed, and no other
// bird carries any of it.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { Flora } = await import('../js/render3d/flora.js');
const { Actors } = await import('../js/render3d/actors.js');
const { billAt } = await import('../js/render3d/animals/sculpted-bird.js');
const { Game } = await import('../js/game.js');
const { T, DAYS_PER_MONTH } = await import('../js/config.js');
const { mulberry32 } = await import('../js/rng.js');
let checks = 0; const check = (name, fn) => { fn(); checks++; console.log(`PASS ${name}`); };
Math.random = mulberry32(1987);
const right = new THREE.Vector3(1, 0, 0), KEY = 'hummingbird';

const { classifyAndResources } = await import('../js/sim/environment.js');
const { forceSimRandom, forcedSimRandom } = await import('../js/sim/sim-random.js');
function garden(plant, month, map = 'pnw', key = KEY, runSeed) {
  const g = new Game(); g.newGame(1987, 'free', 'standard', map, runSeed); g.speed = 1; g.day = DAYS_PER_MONTH * month + 3;
  const w = g.world, wl = g.wildlife;
  for (const prop of ['ground', 'shrub', 'tree', 'feature']) w[prop].fill(0);
  for (const prop of ['ground', 'shrub', 'tree']) g.border[prop].fill(0);
  w.vh.fill(0); w.struct.fill(-1); w.terrain.fill(T.SOIL); w.fire.fill(0);
  wl.agents = []; wl.flyovers = []; wl.passageWait = 1e6; g.visitors.agents = []; g.residents = []; wl.recount();
  const i = w.idx(40, 30); w.setPlant(i, g.catalog.plant[plant], 1);
  const flora = new Flora(new THREE.Scene()); flora.rebuild(g, true);
  const actors = new Actors(new THREE.Scene(), flora), def = g.catalog.animal[key], a = wl.spawn(def, 40, 30, { silent: true, age: 3000 });
  Object.assign(a, { x: 40.5, y: 30.5, state: 'forage', flying: true, alt: 1, wait: 99, path: null, forage: { i, food: 'nectar', left: 99 } });
  let time = 0;
  const step = (dt, paused) => { if (!paused) a.phase = (a.phase || 0) + dt * 9; time += dt; actors.update(g, right, time); };
  return { g, a, i, flora, actors, def, step, st: () => actors.pose.get(a.id) };
}

const { Fauna } = await import('../js/render3d/animals/animal-pools.js');
const birds = new Game(); birds.newGame(1987, 'free', 'standard', 'pnw');
const fauna = new Fauna(new THREE.Scene()), rig = fauna.motion(birds.catalog.animal[KEY]).birdSkin.rig;
const drawnPools = t => [...t.actors.fauna.species.values()].flatMap(p => [p, p.far, p.close]).filter(p => p?.count);

for (const [plant, month] of [['salmonberry', 1], ['camas', 1]]) check(`${plant}: hangs upright with its bill level and in a drawn bloom`, () => {
  const t = garden(plant, month), blooms = t.flora.blooms.get(t.i);
  assert.ok(blooms?.length, 'the flowers drawn on the tile are kept');
  for (let f = 0; f < 90; f++) t.step(1 / 60);
  let best = Infinity, level = 0, far = 0;
  for (let f = 0; f < 240; f++) {
    t.step(1 / 60);
    const pools = drawnPools(t); assert.equal(pools.length, 1, 'drawn once');
    const p = pools[0], m = new THREE.Matrix4(); p.mesh.getMatrixAt(0, m);
    assert.ok(p.anim.getY(0) < -0.99 && p.anim.getY(0) >= -1, `settled in its hover (${p.anim.getY(0).toFixed(3)})`);
    const tip = new THREE.Vector3(); billAt(rig, 1, tip, 0, 0, 0, 1);
    tip.z = 0; tip.applyMatrix4(m);
    const pitch = Math.asin(new THREE.Vector3(1, 0, 0).transformDirection(m).y); level = Math.max(level, Math.abs(pitch - rig.hover.pitch));
    const d = Math.min(...blooms.map(b => Math.hypot(b[0] - tip.x, b[1] - tip.y, b[2] - tip.z))); best = Math.min(best, d); far = Math.max(far, d);
  }
  assert.ok(best < 0.012, `its bill reaches a bloom (nearest ${best.toFixed(3)} tiles)`);
  assert.ok(far < 0.6, `and it stays by the plant between blooms (${far.toFixed(2)})`);
  assert.ok(level < 0.12, `the body hangs at the pitch its head is turned back by, so the bill is level (off by ${level.toFixed(3)})`);
});

check('the wings beat fast and forwards at every frame rate and game speed, and hold still while paused', () => {
  const h = rig.hover;
  assert.ok(h.most < Math.PI, 'under half a beat a frame, or it would seem to run backwards');
  for (const speed of [1, 2, 3, 4]) for (const fps of [20, 30, 60, 120]) {
    const t = garden('salmonberry', 1); t.g.speed = speed; for (let f = 0; f < 5; f++) t.step(1 / fps);
    for (let f = 0; f < 30; f++) {
      const was = t.st().wing; t.step(1 / fps); const turned = (((t.st().wing - was) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * rig.flap;
      assert.ok(turned > 0.9 && turned <= h.most + 1e-6, `speed ${speed}, ${fps} a second: ${turned.toFixed(2)} radians a frame`);
    }
  }
  const t = garden('salmonberry', 1); for (let f = 0; f < 30; f++) t.step(1 / 60);
  for (let f = 0; f < 12; f++) t.step(1 / 60, true);
  const was = t.st().wing; for (let f = 0; f < 10; f++) t.step(1 / 60, true); assert.equal(t.st().wing, was, 'still while paused');
});

check('over a tile with no flower drawn it goes to the nearest on the tiles around, or hangs low where there is none', () => {
  for (const near of [true, false]) {
    const t = garden('salmonberry', 1), j = t.i + 1, blooms = t.flora.blooms.get(t.i); t.a.forage.i = j; t.a.x = 41.2; if (!near) t.flora.blooms.clear();
    for (let f = 0; f < 110; f++) t.step(1 / 60);
    let best = Infinity; const m = new THREE.Matrix4(), tip = new THREE.Vector3();
    for (let f = 0; f < 90; f++) { t.step(1 / 60); drawnPools(t)[0].mesh.getMatrixAt(0, m); billAt(rig, 1, tip, 0, 0, 0, 1); tip.z = 0; tip.applyMatrix4(m); best = Math.min(best, near ? Math.min(...blooms.map(b => Math.hypot(b[0] - tip.x, b[1] - tip.y, b[2] - tip.z))) : Math.hypot(41.2 - tip.x, 30.5 - tip.z)); }
    assert.ok(best < 0.02, `${near ? 'at the neighbour\'s flower' : 'over its own spot'} (${best.toFixed(3)})`);
  }
});

check('leaving the flower it goes back to level flight; no other sculpted bird carries the hover', () => {
  const t = garden('salmonberry', 1); for (let f = 0; f < 90; f++) t.step(1 / 60);
  Object.assign(t.a, { state: 'fly', forage: null, tx: 50.5, ty: 30.5 });
  for (let f = 0; f < 90; f++) { t.a.x += 4 / 60; t.step(1 / 60); }
  const p = drawnPools(t)[0];
  assert.ok(p.anim.getY(0) > -0.02, `level again (${p.anim.getY(0).toFixed(3)})`);
  const has = birds.catalog.animals.filter(d => d && fauna.motion(d).birdSkin?.rig.hover).map(d => d.key);
  assert.deepEqual(has, [KEY]);
});
for (const [map, key, plant, month] of [
  ['pnw', KEY, 'salmonberry', 1], ['pnw', KEY, 'fireweed', 5], ['atlanta', KEY, 'coneflower', 3],
  ['chinandega', KEY, 'salvia', 5], ['amazon', 'hermit', 'heliconia', 0],
  ['amazon', 'hermit', 'ipe', 5],
]) check(`${map}: seeks ${plant}, sips on the wing and stops when nectar runs out`, () => {
  const t = garden(plant, month, map, key), { g, a, i, flora } = t, wl = g.wildlife, w = g.world;
  classifyAndResources(w, month);
  const blooms = flora.blooms.get(i);
  assert.ok(blooms?.length, `${plant} has drawn flowers`);
  Object.assign(a, { x: 35.5, state: 'idle', flying: false, alt: 0, wait: 0, forage: null });
  wl.update(0.05);
  assert.equal(a.forageGoal, i);
  for (let f = 0; f < 200 && a.state === 'fly'; f++) { wl.update(0.05); t.step(0.05, true); }
  assert.equal(a.forage?.food, 'nectar');
  assert.ok(a.flying);
  const m = new THREE.Matrix4(), tip = new THREE.Vector3();
  let best = Infinity;
  for (let f = 0; f < 25; f++) {
    wl.update(0.05); t.step(0.05, true);
    const p = drawnPools(t)[0]; p.mesh.getMatrixAt(0, m);
    assert.equal(p.anim.getW(0), 0, 'no extra head nod in the shader');
    if (p.motion.birdSkin) billAt(p.motion.birdSkin.rig, 1, tip, 0, 0, 0, 1);
    else tip.fromArray(p.motion.hover.tip);
    tip.z = 0; tip.applyMatrix4(m);
    for (const b of blooms) best = Math.min(best, Math.hypot(b[0] - tip.x, b[1] - tip.y, b[2] - tip.z));
  }
  assert.ok(best < 0.015, `${plant} bill distance ${best}`);
  w.nectar[i] = 0; wl.update(0.05);
  assert.equal(a.forage, null);
});
check('continues to a second flower after a meal, skipping a burning tile', () => {
  const { g, a, i } = garden('salmonberry', 1), w = g.world;
  w.nectar.fill(0); w.nectar[i] = w.nectar[i + 1] = w.nectar[i + 2] = 1;
  w.fire[i + 1] = 1;
  a.forage.left = 0.01;
  const prev = forcedSimRandom();
  try {
    forceSimRandom(() => 0.3);
    g.wildlife.fireCheck = 10;
    for (let n = 0; n < 6; n++) g.wildlife.update(0.05);
    assert.equal(a.forageGoal, i + 2);
  } finally { forceSimRandom(prev); }
});
check('a hummingbird works several plants and still perches between meals', () => {
  const { g, a, def } = garden('salmonberry', 1, 'pnw', KEY, 7), w = g.world, wl = g.wildlife;
  for (let x = 39; x <= 43; x += 2) for (let y = 28; y <= 32; y += 2)
    w.setPlant(w.idx(x, y), g.catalog.plant.salmonberry, 1);
  w.setPlant(w.idx(41, 32), g.catalog.plant.maple, 1);
  classifyAndResources(w, 1);
  for (let i = 0; i < w.n; i++) wl.suit[a.sp][i] = def.suit(w, i);
  Object.assign(a, { x: 34.5, state: 'idle', flying: false, alt: 0, wait: 0, forage: null });
  const visited = new Set();
  let perched = false;
  for (let f = 0; f < 2400; f++) {
    wl.update(0.05);
    if (a.forage?.food === 'nectar') visited.add(a.forage.i);
    if (visited.size && a.bird?.kind === 'perch') perched = true;
  }
  assert.ok(visited.size >= 3 && perched, `${visited.size} flowering tiles visited, perched ${perched}`);
});
console.log(`${checks} checks passed`);
