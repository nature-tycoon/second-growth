// node tools/bird-behavior-check.mjs
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { buildSpecies } = await import('../js/render3d/fauna.js');
const { Actors } = await import('../js/render3d/actors.js');
const { footfallMesh } = await import('../js/render3d/footfall.js');
const { Renderer } = await import('../js/render3d/scene.js');
import { Game } from '../js/game.js';
import { ANIMALS, ANIMAL, animalDef } from '../js/data/animals.js';
import { PASSAGE_SPECIES } from '../js/data/bird-passage.js';
import { passageChoices, spawnPassage, updatePassage } from '../js/sim/bird-passage.js';
import { birdChoose, birdArrive, birdUpdate, birdAlarm, isBird, carryCatch, liftable, soar, gulps } from '../js/sim/bird-behavior.js';
const { FeatherRings, RINGS, PER, LIFE } = await import('../js/render3d/feather-rings.js');
import { trait } from '../js/data/animal-kinds.js';
import { longFlight, flyLeg, flightBout, onWater } from '../js/sim/bird-flight.js';
import { T, F, isWater } from '../js/config.js';
import { mulberry32 } from '../js/rng.js';
import { startFeed } from '../js/sim/animal-life.js';
Math.random = mulberry32(20261010);
let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('PASS ' + name); };
function setup(map = 'pnw') {
  const g = new Game(); g.newGame(1987, 'free', 'challenging', map);
  const wl = g.wildlife, w = g.world;
  wl.agents = []; wl.flyovers = []; wl.passageWait = 1e6; wl.recount();
  g.visitors.agents = []; g.residents = [];
  w.vh.fill(0); w.terrain.fill(T.SOIL); w.tree.fill(0); w.shrub.fill(0); w.feature.fill(0); w.fire.fill(0); w.struct.fill(-1); w.distWater.fill(20);
  wl.suit.forEach(s => s.fill(1)); return g;
}
function spawn(g, key, x = 40.5, y = 30.5) {
  const a = g.wildlife.spawn(ANIMAL[key], Math.floor(x), Math.floor(y), { silent: true });
  Object.assign(a, { x, y, state: 'idle', flying: false, alt: 0, wait: 99 }); return a;
}
function fixed(value, fn) { const before = forcedSimRandom(); forceSimRandom(() => value); try { return fn(); } finally { forceSimRandom(before); } }
const idx = (g, a) => g.world.idx(Math.floor(a.x), Math.floor(a.y));
check('A bathing bird renders splash rings without crashing the frame, including a removed water tile', () => {
  const g = setup(), w = g.world, a = spawn(g, 'robin');
  const water = w.idx(41, 30); w.terrain[water] = T.POND;
  w.waterManaged?.fill(0);
  a.bird = { kind: 'bathe', water: [41.5, 30.5] };
  const r = { world: w, zoom: 1, trailRng: () => 0,
    actors: { visibleWildlife: [a], pose: new Map([[a.id, { gait: 0, y: 0, yaw: 0 }]]), view: { visible: () => true } },
    project: (x, y, z) => ({ x: x - z, y }),
  };
  const rings = [];
  r.terrain = { tiles: { wet: { value: 0 } } };
  r.waterLife = { ring(x, z) { rings.push([x, z]); return true; }, surface: () => 0.3 };
  r.footfalls = footfallMesh(null);
  Renderer.prototype.updateTrails.call(r, g, .1);
  assert.deepEqual(rings, [a.bird.water]);
  assert.ok(r.trailFx.length > 0 && r.trailFx.every(p => p.k === 'drop' && p.y > 0.3));
  assert.equal(r.footfalls.geometry.instanceCount, r.trailFx.length);
  r.trailFx = []; g.speed = 0;
  Renderer.prototype.updateTrails.call(r, g, .1); assert.equal(r.trailFx.length, 0);
  g.speed = 1; w.terrain[water] = T.SOIL;
  Renderer.prototype.updateTrails.call(r, g, .1); assert.equal(r.trailFx.length, 0);
});
check('Every map and season uses real flyable species; reef passage is seabirds', () => {
  for (const map of ['pnw', 'atlanta', 'amazon', 'serengeti', 'chinandega', 'sumatra', 'reef']) {
    const g = setup(map);
    for (const day of [0, 30, 60, 90]) {
      g.day = day; const choices = passageChoices(g); assert.ok(choices.length, `${map}/${g.season}`);
      for (const d of choices) { assert.equal(d.move, 'fly'); assert.ok(d.sci && d.sprite.kind); if (map === 'reef') assert.equal(d.group, 'Seabirds'); }
    }
  }
});
check('Flyovers do not alter residents, discovery, capacity, serialization, or the ecology RNG', () => {
  const g = setup(), wl = g.wildlife, saved = JSON.stringify(wl.serialize().state), rng = g.rng;
  g.rng = () => { throw new Error('Passage touched ecology RNG'); };
  const a = spawnPassage(wl, PASSAGE_SPECIES.canada_goose)[0];
  assert.equal(wl.agents.length, 0); assert.equal(wl.viewAgents.length, wl.flyovers.length);
  assert.equal(wl.findAgent(a.id), a); assert.equal(wl.hasAgent(a), true);
  assert.equal(JSON.stringify(wl.serialize().state), saved); assert.equal(wl.serialize().agents.length, 0);
  updatePassage(wl, 0.1); g.rng = rng;
  const data = wl.serialize(); wl.load(data); assert.equal(wl.flyovers.length, 0);
});
check('Goose V formation holds its spacing as the whole flock moves', () => {
  const g = setup(), wl = g.wildlife;
  const flock = spawnPassage(wl, PASSAGE_SPECIES.canada_goose, { angle: 0, n: 7, speed: 8 });
  const offsets = flock.map(a => [a.x - flock[0].x, a.y - flock[0].y]);
  assert.equal(offsets[0][1], 0); assert.ok(Math.abs(offsets[1][1] - 0.7) < 1e-8); assert.ok(Math.abs(offsets[2][1] + 0.7) < 1e-8);
  const x = flock[0].x; updatePassage(wl, 0.5); assert.equal(flock[0].x, x + 4);
  flock.forEach((a, k) => { assert.ok(Math.abs(a.x - flock[0].x - offsets[k][0]) < 1e-8); assert.ok(Math.abs(a.y - flock[0].y - offsets[k][1]) < 1e-8); });
});
check('Passage respects pause, crosses the map, expires selection, and limits total birds', () => {
  const g = setup(), wl = g.wildlife;
  spawnPassage(wl, PASSAGE_SPECIES.barn_swallow, { n: 40, angle: 0 }); assert.equal(wl.flyovers.length, 28);
  const a = wl.flyovers[0], x = a.x, phase = a.phase; g.selectedAgent = a;
  wl.update(0); assert.equal(a.x, x); assert.equal(a.phase, phase);
  for (let k = 0; k < 600 && wl.flyovers.length; k++) wl.update(0.05);
  assert.equal(wl.flyovers.length, 0); assert.equal(g.selectedAgent, null);
});
check('Snow suppresses new flocks; simulation spawns them without an effects renderer', () => {
  const g = setup(), wl = g.wildlife;
  g.weather = 'snow'; wl.passageWait = 0; wl.update(0.05); assert.equal(wl.flyovers.length, 0);
  g.weather = 'clear'; wl.passageWait = 0; wl.update(0.05); assert.ok(wl.flyovers.length > 0);
});
check('A ground-feeding bird hops along a safe path then stops to peck', () => {
  const g = setup(), wl = g.wildlife, a = spawn(g, 'robin');
  assert.equal(fixed(0.5, () => birdChoose(wl, a, ANIMAL.robin)), true);
  assert.equal(a.state, 'walk'); assert.equal(a.birdGround, true); assert.equal(a.flying, false);
  for (const j of a.path) assert.equal(g.world.terrain[j], T.SOIL);
  for (let k = 0; k < 150 && a.state === 'walk'; k++) wl.update(0.05);
  assert.equal(a.state, 'bird'); assert.equal(a.bird.kind, 'forage');
  const actors = new Actors(new THREE.Scene()); actors.update(g, new THREE.Vector3(1, 0, 0), 1);
  assert.ok(actors.pose.get(a.id).y < 0.2);
});
check('Perch and preen routines stay on a tree, and react to its removal', () => {
  const g = setup(), wl = g.wildlife, a = spawn(g, 'robin'), i = idx(g, a);
  g.world.tree[i] = 1; g.world.treeG[i] = 1;
  fixed(0.8, () => birdChoose(wl, a, ANIMAL.robin)); assert.equal(a.bird.kind, 'perch');
  // Having sat in this tree, it moves on to another a few trees away rather than settling in again.
  const far = g.world.idx(44, 30); g.world.tree[far] = 1; g.world.treeG[far] = 1;
  fixed(0.8, () => birdChoose(wl, a, ANIMAL.robin));
  assert.equal(a.state, 'fly'); assert.equal(a.birdGoal.kind, 'perch'); assert.equal(a.birdGoal.i, far);
  Object.assign(a, { state: 'idle', flying: false, birdGoal: null, perchedAt: null });
  const random = forcedSimRandom(); let calls = 0; forceSimRandom(() => calls++ ? 0.2 : 0.8);
  try { birdChoose(wl, a, ANIMAL.robin); } finally { forceSimRandom(random); }
  assert.equal(a.bird.kind, 'preen');
  const actors = new Actors(new THREE.Scene()); actors.update(g, new THREE.Vector3(1, 0, 0), 1);
  assert.ok(actors.pose.get(a.id).y > 0.4);
  g.world.tree[i] = 0; birdUpdate(wl, a, ANIMAL.robin, 0.05); assert.equal(a.state, 'idle');
});
check('Fruit birds fly to a fruiting crown in season, take a short meal there, then move on', () => {
  for (const [map, key] of [['amazon', 'toucan'], ['amazon', 'macaw'], ['sumatra', 'hornbill'], ['sumatra', 'bulbul']]) {
    const g = setup(map), wl = g.wildlife, w = g.world, D = g.catalog.animal[key];
    assert.ok(trait(D, 'eatsFruit'), `${key} eats fruit`);
    const tree = g.catalog.plants.find(p => p && p.layer === 2 && p.look.fruit?.length && p.look.fruit.length < 12);
    const at = w.idx(44, 30); w.tree[at] = tree.id; w.treeG[at] = 1;
    const a = spawn(g, key); a.hunger = 0;
    g.day = [...Array(12).keys()].find(m => !tree.look.fruit.includes(m)) * 10; // (out of season: no fruit, so it goes about its other routines)
    fixed(0.3, () => birdChoose(wl, a, D)); assert.notEqual(a.birdGoal?.kind, 'fruit', `${key}: no fruit out of season`);
    Object.assign(a, { x: 40.5, y: 30.5, state: 'idle', flying: false, bird: null, birdGoal: null });
    g.day = tree.look.fruit[0] * 10;
    fixed(0.3, () => birdChoose(wl, a, D));
    assert.equal(a.state, 'fly'); assert.equal(a.birdGoal?.kind, 'fruit', `${key} heads for the ${tree.key}`); assert.equal(a.birdGoal.i, at);
    Object.assign(a, { x: 44.5, y: 30.5 }); birdArrive(wl, a);
    assert.equal(a.bird?.kind, 'fruit'); assert.ok(a.bird.t >= 1 && a.bird.t <= 5, `a short meal (${a.bird.t})`);
    const actors = new Actors(new THREE.Scene()); actors.update(g, new THREE.Vector3(1, 0, 0), 1);
    assert.ok(actors.pose.get(a.id).y > 0.4, `${key} eats up in the crown`);
    let n = 0; while (a.state === 'bird' && n++ < 200) birdUpdate(wl, a, D, 0.05);
    assert.equal(a.state, 'idle'); assert.ok(a.fruitFed > a.age, 'full for a while after');
    fixed(0.3, () => birdChoose(wl, a, D)); assert.notEqual(a.bird?.kind, 'fruit'); assert.notEqual(a.birdGoal?.kind, 'fruit', 'moves on');
    // the crown it was eating in burns: it leaves at once
    Object.assign(a, { fruitFed: 0, ateFruitAt: null, state: 'idle' }); fixed(0.3, () => birdChoose(wl, a, D)); assert.equal(a.bird?.kind, 'fruit');
    w.fire[at] = 1; birdUpdate(wl, a, D, 0.05); assert.equal(a.state, 'idle');
  }
});
check('Nest visits remember a nest box and stop when it is removed; saves retain resident routines', () => {
  const g = setup('atlanta'), wl = g.wildlife, a = spawn(g, 'chickadee'), i = idx(g, a);
  g.day = ANIMAL.chickadee.breed[0] * 10; g.world.feature[i] = F.NESTBOX;
  fixed(0.05, () => birdChoose(wl, a, ANIMAL.chickadee)); assert.equal(a.bird.kind, 'nest'); assert.equal(a.nestSite, i);
  wl.load(wl.serialize()); const restored = wl.agents[0]; assert.equal(restored.bird.kind, 'nest'); assert.equal(restored.nestSite, i);
  g.world.feature[i] = 0; wl.update(0.05); assert.equal(restored.state, 'idle');
});
check('Bathing flies to a real bank before settling, faces water, and survives water removal', () => {
  const g = setup(), wl = g.wildlife, a = spawn(g, 'robin'), w = g.world;
  const bank = w.idx(40, 30); w.terrain[w.idx(41, 30)] = T.POND; w.distWater[bank] = 1;
  const old = [a.x, a.y]; fixed(0.2, () => birdChoose(wl, a, ANIMAL.robin));
  assert.deepEqual([a.x, a.y], old); assert.equal(a.birdGoal?.kind, 'bathe');
  for (let k = 0; k < 100 && a.state === 'fly'; k++) wl.update(0.05);
  assert.equal(a.bird.kind, 'bathe'); assert.ok(a.bird.water[0] > a.x); assert.equal(w.terrain[idx(g, a)], T.SOIL);
  w.terrain[w.idx(41, 30)] = T.SOIL; w.distWater[bank] = 20; birdUpdate(wl, a, ANIMAL.robin, 0.05); assert.equal(a.state, 'idle');
});
check('A nearby predator flushes the feeding group, clearing their activities', () => {
  const g = setup(), wl = g.wildlife;
  const key = 'robin';
  const a = spawn(g, key), b = spawn(g, key, 41, 30.5); spawn(g, 'hawk', 38, 30.5);
  for (const o of [a, b]) { o.state = 'bird'; o.bird = { kind: 'forage', t: 5 }; o.birdGround = true; }
  assert.equal(birdAlarm(wl, a, ANIMAL[key]), true);
  for (const o of [a, b]) { assert.equal(o.state, 'fly'); assert.equal(o.flying, true); assert.equal(o.bird, null); }
});
check('A social takeoff recruits neighbors, while butterflies and bats keep their own behavior', () => {
  const g = setup(), wl = g.wildlife, a = spawn(g, 'robin'), b = spawn(g, 'robin', 41.5, 30.5);
  fixed(0.95, () => birdChoose(wl, a, ANIMAL.robin)); assert.equal(a.state, 'fly'); assert.equal(b.state, 'fly');
  assert.equal(isBird(ANIMALS.find(d => d.sprite.kind === 'butterfly')), false); assert.equal(isBird(ANIMAL.bat), false);
});
check('Actual flyover models render and can be picked at their visible bodies', () => {
  const g = setup(), wl = g.wildlife, actors = new Actors(new THREE.Scene());
  const a = spawnPassage(wl, PASSAGE_SPECIES.canada_goose, { n: 1 })[0]; a.x = 40; a.y = 30;
  for (let k = 0; k < 20; k++) actors.update(g, new THREE.Vector3(1, 0, 0), k / 60);
  const pose = actors.pose.get(a.id); assert.ok(pose?.visible); assert.equal(pose.y, a.flightY); assert.equal(animalDef(a).key, 'canada_goose');
  const r = { actors, project: (x, y, z) => ({ x: x * 10, y: z * 10 - y }) };
  const screen = r.project(pose.center.x, pose.center.y, pose.center.z);
  assert.equal(Renderer.prototype.pickAgent.call(r, g, screen.x, screen.y), a);
});
check('Every added passage species builds finite articulated geometry', () => {
  for (const def of Object.values(PASSAGE_SPECIES)) {
    const { geo, motion } = buildSpecies(def);
    for (const name of ['position', 'normal', 'aExt']) assert.ok([...geo.attributes[name].array].every(Number.isFinite), `${def.key}/${name}`);
    assert.equal(motion.bird, 1); assert.ok(motion.wingSpan > 0); geo.dispose();
  }
});
check('Large ground foragers stride and hummingbirds skip ground pecking', () => {
  let g = setup('serengeti'), a = spawn(g, 'secretary');
  fixed(0.5, () => birdChoose(g.wildlife, a, ANIMAL.secretary)); assert.equal(a.birdGround, true);
  g = setup(); a = spawn(g, 'hummingbird');
  assert.equal(fixed(0.5, () => birdChoose(g.wildlife, a, ANIMAL.hummingbird)), false); assert.equal(a.birdGround, undefined);
});
check('Fire and departure interrupt held bird routines immediately', () => {
  const g = setup(), wl = g.wildlife, a = spawn(g, 'robin');
  a.state = 'bird'; a.bird = { kind: 'forage', t: 5 }; a.birdGround = true;
  g.world.fire[idx(g, a)] = 1; wl.update(0.05);
  assert.equal(a.state, 'fly'); assert.equal(a.fromFire, true); assert.equal(a.bird, null);
  g.world.fire.fill(0); a.state = 'bird'; a.bird = { kind: 'perch', t: 5 };
  wl.leave(a); assert.equal(a.state, 'leave'); assert.equal(a.bird, null);
});
check('Vultures glide on spread wings between wingbeats', () => {
  const g = setup('chinandega'), wl = g.wildlife;
  const a = spawnPassage(wl, PASSAGE_SPECIES.black_vulture, { n: 1 })[0];
  a.passage.phase = 0; a.phase = 0.25;
  for (let k = 0; k < 20; k++) updatePassage(wl, 0.05);
  assert.equal(a.soaring, true); assert.ok(Math.abs(a.phase) < 0.001);
});
check('A fed hawk circles over open ground on still wings, then glides down to a perch', () => {
  for (const map of ['pnw', 'atlanta']) {
    const g = setup(map), wl = g.wildlife, w = g.world, a = spawn(g, 'hawk');
    assert.equal(ANIMAL.hawk.soar, true);
    a.hunger = 0;
    assert.equal(fixed(0.1, () => birdChoose(wl, a, ANIMAL.hawk)), true);
    const b = a.bird; assert.equal(b?.kind, 'soar'); assert.equal(a.flying, true);
    let swept = 0, last = Math.atan2(a.y - b.cy, a.x - b.cx), off = 0, still = 0, n = 0, maxAlt = 0;
    for (let k = 0; k < 400 && a.bird === b; k++) {
      a.hunger = 0; wl.update(0.05);
      if (a.bird !== b) break;
      const ang = Math.atan2(a.y - b.cy, a.x - b.cx); let d = ang - last; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; swept += d; last = ang;
      if (k > 80) { off = Math.max(off, Math.abs(Math.hypot(a.x - b.cx, a.y - b.cy) - b.r)); n++; if (Math.abs(Math.sin(a.phase * Math.PI * 1.6)) < 0.05) still++; }
      maxAlt = Math.max(maxAlt, a.alt);
    }
    assert.ok(Math.abs(swept) > 2 * Math.PI, `${map}: circled ${swept.toFixed(2)} rad`);
    assert.ok(off < 0.6, `${map}: held its circle (off by ${off.toFixed(2)})`);
    assert.ok(maxAlt > 1.3, `${map}: soars above ordinary flight (${maxAlt.toFixed(2)})`);
    assert.ok(still / n > 0.6, `${map}: wings mostly held out (${(still / n).toFixed(2)})`);
    // the soar ends; on its next flight it sinks back to ordinary height without a jump
    a.bird.t = 0; wl.update(0.05); assert.notEqual(a.bird?.kind, 'soar');
    w.tree.fill(0); w.tree[w.idx(48, 30)] = 1; w.treeG[w.idx(48, 30)] = 1;
    let prev = a.alt;
    for (let k = 0; k < 200 && a.state === 'fly'; k++) { wl.update(0.05); assert.ok(Math.abs(a.alt - prev) < 0.16, `${map}: altitude jumped ${prev} -> ${a.alt}`); prev = a.alt; }
  }
});
check('Soaring birds face along their circle, also at watch pace, never tail first', () => {
  // (at watch pace a step is tiny: chasing a point one step ahead, under the 0.02 tiles stepToward
  // needs to turn, the heading froze while the bird went on round, and a red-tail flew backwards)
  for (const [map, key] of [['pnw', 'hawk'], ['serengeti', 'vulture']]) {
    const g = setup(map), wl = g.wildlife, def = g.catalog.animal[key], a = spawn(g, key);
    a.hunger = 0; assert.equal(soar(wl, a, def), true);
    for (const dt of [0.05, 0.002]) {
      let worst = 0, n = 0;
      for (let k = 0; k < 3000 && a.bird?.kind === 'soar'; k++) {
        const x = a.x, y = a.y; a.hunger = 0; a.bird.t = 99; wl.update(dt);
        const d = Math.hypot(a.x - x, a.y - y); if (d < 1e-6) continue;
        let off = Math.atan2(a.y - y, a.x - x) - a.heading; off -= Math.round(off / (2 * Math.PI)) * 2 * Math.PI;
        if (k > 20) { worst = Math.max(worst, Math.abs(off)); n++; }
      }
      assert.ok(n > 100, `${map} ${key}: soared (${n} steps at ${dt})`);
      assert.ok(worst < 0.6, `${map} ${key}: heading within ${worst.toFixed(2)} rad of its flight at ${dt} a step`);
    }
  }
});
check('A hungry soaring hawk hunts from its circle, and moves on soon if nothing shows', () => {
  const g = setup(), wl = g.wildlife, a = spawn(g, 'hawk');
  a.hunger = 0; fixed(0.1, () => birdChoose(wl, a, ANIMAL.hawk));
  assert.equal(a.bird?.kind, 'soar');
  a.hunger = 8; birdUpdate(wl, a, ANIMAL.hawk, 0.05);
  assert.equal(a.bird?.kind, 'soar'); assert.ok(a.bird.t <= 14, 'a hungry hawk soars on only a few wide circles more');
  const vole = spawn(g, 'vole', a.x + 3, a.y); vole.state = 'idle';
  for (let k = 0; k < 10 && a.state === 'bird'; k++) birdUpdate(wl, a, ANIMAL.hawk, 0.05);
  assert.equal(a.state, 'hunt'); assert.equal(a.target, vole.id);
});
// What each raptor and owl can lift as an adult: anything else is eaten where it fell
// (or, for a fish, dragged to the bank). The young of any prey are always light enough.
const CARRY = {
  pnw: { hawk: [['vole', 'gartersnake'], ['rabbit']], owl: [['vole', 'squirrel', 'rabbit'], []], eagle: [['cutthroat'], ['coho']] },
  atlanta: { owl: [['chipmunk', 'toad', 'peeper'], []], hawk: [['chipmunk', 'toad', 'anole'], ['ratsnake']] },
  amazon: { harpy: [['sloth', 'howler', 'spider'], []] },
  chinandega: { guaco: [[], ['boa', 'iguana']] },
  sumatra: { barnowl: [['woodrat'], []], serpenteagle: [['flyingfrog'], ['python', 'monitor']] },
};
function catchPrey(g, hunter, key, x, y, juvenile = false) {
  const wl = g.wildlife, b = spawn(g, key, x, y); b.juvenile = juvenile;
  hunter.x = b.x; hunter.y = b.y; hunter.state = 'idle'; hunter.flying = true; hunter.alt = 0.4;
  wl.remove(b, 'predation');
  return carryCatch(wl, hunter, g.catalog.animals[hunter.sp], b);
}
check('Raptors and owls carry off only what they can lift; the young of any prey they always can', () => {
  for (const [map, table] of Object.entries(CARRY)) {
    const g = setup(map);
    for (const [key, [carried, heavy]] of Object.entries(table)) {
      const def = g.catalog.animal[key];
      assert.deepEqual([...def.carries].sort(), [...carried].sort(), `${map} ${key}`);
      for (const p of carried) assert.equal(liftable(def, g.catalog.animal[p], {}), true, `${map} ${key} lifts ${p}`);
      for (const p of heavy) {
        assert.equal(liftable(def, g.catalog.animal[p], {}), false, `${map} ${key} can't lift an adult ${p}`);
        assert.equal(liftable(def, g.catalog.animal[p], { juvenile: true }), true, `${map} ${key} lifts a young ${p}`);
      }
    }
  }
});
check('With no carries list, a talon bird goes by weight: a peregrine carries a woodpigeon off, eats a mallard where it fell or drags it from the water, and its hunger runs on through the meal', () => {
  const g = setup('weald'), wl = g.wildlife, w = g.world, P = g.catalog.animal;
  assert.equal(liftable(P.peregrine, P.woodpigeon, {}), true); assert.equal(liftable(P.peregrine, P.mallard, {}), false);
  assert.equal(liftable(P.buzzard, P.rabbit, {}), false); assert.equal(liftable(P.buzzard, P.vole, {}), true); assert.equal(liftable(P.barnowl, P.vole, {}), true);
  const tree = w.idx(46, 30); w.tree[tree] = 1; w.treeG[tree] = 1;
  const f1 = spawn(g, 'peregrine'); assert.ok(catchPrey(g, f1, 'woodpigeon', 40.5, 30.5)); assert.equal(f1.state, 'carry'); assert.equal(f1.carry.phase, 'mantle');
  const f2 = spawn(g, 'peregrine'); assert.ok(catchPrey(g, f2, 'mallard', 40.5, 34.5));
  assert.equal(f2.state, 'feed'); assert.equal(f2.prey?.sp, P.mallard.index); assert.ok(f2.feedT >= 2, 'a long meal where it fell');
  assert.equal(f2.prey.hungerRuns, true);
  f2.hunger = 5; f2.feedT = 0.01; wl.update(0.05); assert.equal(f2.state, 'idle'); assert.equal(f2.hunger, 4, 'hunger runs on through the meal, less the old meal');
  w.terrain[w.idx(30, 40)] = T.POND;
  const f3 = spawn(g, 'peregrine'); assert.ok(catchPrey(g, f3, 'mallard', 30.5, 40.5)); assert.equal(f3.state, 'carry'); assert.equal(f3.carry.low, true, 'dragged low from the water');
  const b = spawn(g, 'buzzard'); assert.ok(catchPrey(g, b, 'rabbit', 40.5, 20.5)); assert.equal(b.state, 'feed');
});
check('An owl swallows light prey whole in a short meal and tears bigger prey; hawks never gulp; a finished meal on the ground leaves a fading ring of feathers or fur, a perch a few below it, a gulp none', () => {
  const g = setup('weald'), wl = g.wildlife, P = g.catalog.animal;
  assert.equal(gulps(P.tawnyowl, P.vole), true); assert.equal(gulps(P.barnowl, P.vole), true); assert.equal(gulps(P.tawnyowl, P.dormouse), true);
  assert.equal(gulps(P.buzzard, P.vole), false, 'a hawk plucks and tears'); assert.equal(gulps(P.peregrine, P.woodpigeon), false);
  const o = spawn(g, 'tawnyowl'); assert.ok(catchPrey(g, o, 'vole', 40.5, 30.5));
  assert.equal(o.state, 'feed'); assert.equal(o.prey.gulp, true); assert.ok(o.feedT <= 3 && o.prey.T === o.feedT, 'a short meal, its length kept for the drawing');
  { const g2 = setup('weald'); g2.wildlife.load(JSON.parse(JSON.stringify(wl.serialize()))); const o2 = g2.wildlife.agents.find(x => x.id === o.id); assert.equal(o2.prey.gulp, true); assert.equal(o2.prey.T, o.prey.T, 'a gulp survives a save'); }
  // the rings (drawing only): a buzzard eats a rabbit on the ground, then leaves
  const R = new FeatherRings(new THREE.Scene()), pose = new Map(), b = spawn(g, 'buzzard');
  assert.ok(catchPrey(g, b, 'rabbit', 44.5, 24.5)); assert.equal(b.state, 'feed');
  const owl2 = spawn(g, 'tawnyowl'); assert.ok(catchPrey(g, owl2, 'vole', 36.5, 24.5));
  pose.set(b.id, { y: g.world.heightAt(b.x, b.y) * 0.5 }); // (standing on the ground)
  for (let k = 0; k < 6; k++) R.update(g, pose, 100, false);
  assert.equal(R.rings.length, 0, 'none while it eats');
  b.state = 'idle'; b.prey = null; owl2.state = 'idle'; owl2.prey = null;
  for (let k = 0; k < 6; k++) R.update(g, pose, 100, false);
  assert.equal(R.rings.length, 1, 'one ring, and none for the owl\'s gulp'); assert.equal(R.rings[0].fur, true); assert.equal(R.rings[0].perched, false);
  const full = R.mesh.count; assert.ok(R.mesh.visible && full >= 6, 'drawn near'); R.update(g, pose, 10, false); assert.equal(R.mesh.visible, false, 'hidden zoomed out');
  const day0 = g.day; g.day = day0 + 2; R.update(g, pose, 100, false); const mid = R.mesh.count;
  g.day = day0 + LIFE[1]; R.update(g, pose, 100, false);
  assert.equal(R.rings.length, 0, 'gone within five days'); assert.equal(R.mesh.visible, false); g.day = day0;
  // a peregrine on a perch with a woodpigeon drops a few feathers below it
  const f = spawn(g, 'peregrine'); assert.ok(catchPrey(g, f, 'woodpigeon', 40.5, 34.5));
  f.state = 'feed'; f.feedAt = [f.x, f.y]; f.perchedAt = Math.floor(f.y) * 1e4 + Math.floor(f.x); pose.set(f.id, { y: g.world.heightAt(f.x, f.y) * 0.5 + 1 });
  for (let k = 0; k < 6; k++) R.update(g, pose, 100, false);
  f.state = 'idle'; f.prey = null; for (let k = 0; k < 6; k++) R.update(g, pose, 100, false);
  assert.equal(R.rings.length, 1); assert.equal(R.rings[0].perched, true); assert.ok(R.rings[0].flecks.length <= 5 && R.rings[0].fur === false);
  // capped
  for (let k = 0; k < RINGS + 5; k++) R.drop(g, { sp: P.woodpigeon.index, sp0: P.peregrine.index, x: 30.5 + k % 10, z: 20.5, perched: false });
  assert.equal(R.rings.length, RINGS); R.update(g, pose, 100, false); assert.ok(R.mesh.count <= RINGS * PER);
  assert.ok(mid > 0 && mid <= full, 'thinning out flecks by flecks');
  const pnw = setup('pnw'), Q = pnw.catalog.animal;
  assert.equal(gulps(Q.owl, Q.vole), true); assert.equal(gulps(Q.owl, Q.rabbit), false, 'an owl tears a rabbit'); assert.equal(gulps(Q.owl, Q.squirrel), false, 'and a squirrel');
});
check('A hawk mantles over a vole, carries it to a tree, eats it there, and saves mid-flight', () => {
  const g = setup(), wl = g.wildlife, w = g.world, a = spawn(g, 'hawk');
  const tree = w.idx(46, 30); w.tree[tree] = 1; w.treeG[tree] = 1;
  assert.equal(catchPrey(g, a, 'vole', 40.5, 30.5), true);
  assert.equal(a.state, 'carry'); assert.equal(a.carry.phase, 'mantle'); assert.equal(a.prey.sp, ANIMAL.vole.index);
  let k = 0, prev = a.alt, saved = false;
  for (; k < 600 && a.state === 'carry'; k++) {
    wl.update(0.05);
    assert.ok(Math.abs(a.alt - prev) < 0.16, `altitude jumped ${prev} -> ${a.alt}`); prev = a.alt;
    if (!saved && a.carry?.phase === 'lift' && a.x > 42) {
      saved = true;
      const g2 = setup(); g2.wildlife.load(JSON.parse(JSON.stringify(wl.serialize())));
      const b = g2.wildlife.agents.find(o => o.id === a.id);
      assert.equal(b.state, 'carry'); assert.equal(b.prey.sp, a.prey.sp); assert.deepEqual(b.carry, a.carry);
    }
  }
  assert.ok(saved, 'was carried through the air');
  assert.equal(a.state, 'feed'); assert.equal(idx(g, a), tree); assert.ok(a.prey); assert.ok(a.feedT > 2);
  // drawn: the hawk and the vole in its feet
  const actors = new Actors(new THREE.Scene()); actors.update(g, new THREE.Vector3(1, 0, 0), 1);
  const vole = actors.fauna.species.get(actors.fauna.modelKey(ANIMAL.vole)), hawk = actors.fauna.species.get(actors.fauna.modelKey(ANIMAL.hawk));
  assert.ok(hawk && hawk.count + (hawk.far?.count || 0) === 1, 'the hawk is drawn');
  assert.ok(vole && vole.count + (vole.far?.count || 0) === 1, 'the vole is drawn under the hawk');
  for (k = 0; k < 400 && a.state === 'feed'; k++) wl.update(0.05);
  assert.notEqual(a.state, 'feed'); assert.equal(a.prey, null);
});
check('A hawk perched beside a vole drops onto it and mantles on the ground, never plucking it from treetop height', () => {
  for (const [key, from] of [['hawk', 'perch'], ['owl', 'perch'], ['hawk', 'air']]) {
    const g = setup(), wl = g.wildlife, w = g.world, a = spawn(g, key, 40.9, 30.5);
    const tree = w.idx(40, 30); w.tree[tree] = 1; w.treeG[tree] = 1;
    if (from === 'air') { a.flying = true; a.alt = 1; }
    a.hunger = 20; a.huntTime = 0;
    const vole = spawn(g, 'vole', 40.5, 30.5); vole.wait = 99;
    // the depth of the dive at the moment the hunt ends (endHunt resets it to 0)
    let v = 0, atEnd = null;
    Object.defineProperty(a, 'stoop', { get: () => v, set: x => { if (x === 0 && a.state !== 'hunt') atEnd = v; v = x; }, configurable: true, enumerable: true });
    assert.equal(wl.startHunt(a, ANIMAL[key], ['vole'], 7), true);
    let caught = false;
    g.rng = () => 0; // (the catch roll succeeds; the dive is what is being checked)
    for (let k = 0; k < 200 && !caught; k++) { wl.update(0.05); caught = !wl.agents.includes(vole); if (!caught && a.state !== 'hunt') break; }
    assert.ok(caught, `${key} from ${from}: caught the vole`);
    assert.ok(atEnd >= 1, `${key} from ${from}: dived all the way down first (${atEnd})`);
    assert.ok(a.state === 'feed' || a.carry?.phase === 'mantle', `${key} from ${from}: mantles or eats on the ground (${a.state} ${a.carry?.phase})`);
    if (a.state === 'carry') assert.ok(a.alt <= 0.15, 'rises from the ground, not from the crown');
  }
});
check('A hawk eats a rabbit where it fell; an owl swallows small prey quickly', () => {
  const g = setup(), a = spawn(g, 'hawk');
  const tree = g.world.idx(46, 30); g.world.tree[tree] = 1; g.world.treeG[tree] = 1;
  assert.equal(catchPrey(g, a, 'rabbit', 40.5, 30.5), true);
  assert.equal(a.state, 'feed'); assert.equal(a.flying, false); assert.equal(a.prey.sp, ANIMAL.rabbit.index);
  const o = spawn(g, 'owl', 40.5, 34.5);
  catchPrey(g, o, 'vole', 40.5, 34.5); assert.equal(o.state, 'carry');
  for (let k = 0; k < 600 && o.state === 'carry'; k++) g.wildlife.update(0.05);
  assert.equal(o.state, 'feed'); assert.ok(o.feedT <= 3, 'an owl swallows a vole whole');
});
check('A bald eagle carries a trout to a tree and drags a heavy coho low to the bank', () => {
  const g = setup(), wl = g.wildlife, w = g.world;
  for (let y = 0; y < w.h; y++) for (let x = 36; x < 46; x++) w.terrain[w.idx(x, y)] = T.RIVER;
  const tree = w.idx(48, 30); w.tree[tree] = 1; w.treeG[tree] = 1;
  const e = spawn(g, 'eagle', 40.5, 30.5);
  assert.equal(catchPrey(g, e, 'cutthroat', 40.5, 30.5), true);
  assert.equal(e.carry.phase, 'lift'); assert.equal(e.carry.low, false);
  for (let k = 0; k < 600 && e.state === 'carry'; k++) wl.update(0.05);
  assert.equal(e.state, 'feed'); assert.equal(idx(g, e), tree);
  const f = spawn(g, 'eagle', 40.5, 20.5);
  assert.equal(catchPrey(g, f, 'coho', 40.5, 20.5), true);
  assert.equal(f.carry.low, true);
  let high = 0;
  for (let k = 0; k < 600 && f.state === 'carry'; k++) { wl.update(0.05); if (k > 20) high = Math.max(high, f.alt); }
  assert.equal(f.state, 'feed'); assert.ok(!isWater(w.terrain[idx(g, f)]), 'ate it on the bank'); assert.ok(high <= 0.4, `skimmed low (${high})`);
});
check('A hungry vulture soars, then spirals down over a carcass and lands to feed', () => {
  const g = setup('serengeti'), wl = g.wildlife, V = g.catalog.animal.vulture;
  const v = wl.spawn(V, 30, 30, { silent: true }); Object.assign(v, { x: 30.5, y: 30.5, hunger: 10, wait: 0 });
  assert.equal(birdChoose(wl, v, V), true); assert.equal(v.bird.kind, 'soar', 'a hungry vulture with nothing to eat searches from the soar');
  const lion = wl.spawn(g.catalog.animal.lion, 45, 30, { silent: true }), prey = wl.spawn(g.catalog.animal.zebra, 45, 30, { silent: true });
  Object.assign(lion, { x: 45.5, y: 30.5, hunger: 0 }); Object.assign(prey, { x: 45.5, y: 30.5 });
  wl.remove(prey, 'predation'); startFeed(wl, lion, g.catalog.animal.lion, prey); lion.wait = 100;
  const c = wl.carcasses[0], meals = c.meals;
  let turned = 0, ang = null, top = 0, low = 9;
  for (let k = 0; k < 900 && v.state !== 'feed'; k++) {
    wl.update(0.05);
    if (v.bird?.carcass === c.id) {
      if (ang != null) { const d = v.bird.ang - ang; turned += Math.abs(d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI); } ang = v.bird.ang;
      top = Math.max(top, v.alt); low = Math.min(low, v.alt);
      assert.ok(Math.hypot(v.x - c.x, v.y - c.y) < 3, 'circles over the carcass');
      assert.equal(c.meals, meals, 'circling claims no meal');
    }
  }
  assert.ok(turned > Math.PI * 2, `at least a full turn on the way down (${(turned / 6.28).toFixed(2)})`);
  assert.ok(top >= 1 && low <= 0.3, `comes down from flight height (${top.toFixed(2)} to ${low.toFixed(2)})`);
  assert.equal(v.state, 'feed'); assert.equal(v.carcass, c.id); assert.equal(c.meals, meals - 1);
  { const d = Math.hypot(v.x - c.x, v.y - c.y); assert.ok(d > 0.25 && d < 0.6, `landed beside the carcass, not off from it (${d.toFixed(2)})`); }
});
check('A hungry vulture on a perch sets off for a carcass at once, not at the end of its rest', () => {
  const g = setup('serengeti'), wl = g.wildlife, w = g.world, V = g.catalog.animal.vulture;
  const tree = w.idx(30, 30); w.tree[tree] = 1; w.treeG[tree] = 1;
  const v = wl.spawn(V, 30, 30, { silent: true }); Object.assign(v, { x: 30.5, y: 30.5, hunger: 10, wait: 0 });
  v.state = 'bird'; v.bird = { kind: 'perch', t: 12 };
  const lion = wl.spawn(g.catalog.animal.lion, 55, 30, { silent: true }), prey = wl.spawn(g.catalog.animal.zebra, 55, 30, { silent: true });
  Object.assign(lion, { x: 55.5, y: 30.5, hunger: 0 }); Object.assign(prey, { x: 55.5, y: 30.5 });
  wl.remove(prey, 'predation'); startFeed(wl, lion, g.catalog.animal.lion, prey); lion.wait = 100;
  for (let k = 0; k < 40 && v.state === 'bird'; k++) wl.update(0.05);
  assert.equal(v.state, 'fly', 'off within two sim-days'); assert.equal(v.goal?.carcass, wl.carcasses[0].id);
});
check('A vulture feeds down on the ground at the carcass, never from a tree beside it', () => {
  // Cole saw vultures eating a carcass from a tree: one perched within 1.4 tiles fed where it sat,
  // and one that landed on a tree tile was drawn in the crown while it ate.
  const g = setup('serengeti'), wl = g.wildlife, w = g.world, V = g.catalog.animal.vulture;
  for (const [x, y] of [[30, 30], [31, 30]]) { const i = w.idx(x, y); w.tree[i] = 1; w.treeG[i] = 1; }
  const lion = wl.spawn(g.catalog.animal.lion, 31, 30, { silent: true }), prey = wl.spawn(g.catalog.animal.zebra, 31, 30, { silent: true });
  Object.assign(lion, { x: 31.5, y: 30.5, hunger: 0 }); Object.assign(prey, { x: 31.5, y: 30.5 });
  wl.remove(prey, 'predation'); startFeed(wl, lion, g.catalog.animal.lion, prey); lion.wait = 100;
  const c = wl.carcasses[0];
  const v = wl.spawn(V, 30, 30, { silent: true }); Object.assign(v, { x: 30.5, y: 30.5, hunger: 10, wait: 0 });
  v.state = 'bird'; v.bird = { kind: 'perch', t: 0.01 };
  for (let k = 0; k < 900 && v.state !== 'feed'; k++) {
    wl.update(0.05);
    assert.ok(v.state !== 'feed' || v.birdGround, 'never feeds while up in the tree');
  }
  assert.equal(v.state, 'feed'); assert.equal(v.carcass, c.id);
  assert.equal(v.birdGround, true, 'eats on the ground, even on a tile with a tree'); assert.equal(v.flying, false);
  assert.ok(Math.hypot(v.x - c.x, v.y - c.y) < 1.2, 'beside the body');
  for (let k = 0; k < 200 && v.state === 'feed'; k++) wl.update(0.05);
  assert.notEqual(v.state, 'feed'); assert.equal(v.birdGround, false, 'off the ground again after the meal');
});
check('A long flight flies every leg without landing between, even in big steps, and a duck comes down on water', () => {
  const g = setup(), w = g.world, wl = g.wildlife;
  for (let y = 10; y < 50; y++) for (let x = 38; x < 52; x++) w.terrain[w.idx(x, y)] = T.POND;
  const a = spawn(g, 'mallard', 20.5, 30.5), def = ANIMAL.mallard;
  assert.equal(flightBout(def), 'waterfowl'); assert.equal(flightBout(ANIMAL.owl), 'still'); assert.equal(flightBout(ANIMAL.robin), 'perch');
  let ok = false;
  for (let k = 0; k < 200 && !ok; k++) ok = longFlight(wl, a, def, onWater(w));
  assert.ok(ok && a.bout?.legs.length > 3, 'a long flight with a circle of legs');
  const legs = a.bout.legs, snap = a.bout;
  let landed = 0, steps = 0, leg = 0;
  for (; steps < 4000 && a.state === 'fly'; steps++) { wl.update(steps % 2 ? 0.3 : 0.05); if (a.bout) leg = Math.max(leg, a.bout.k); }
  assert.equal(a.state === 'fly', false, 'it lands in the end');
  assert.ok(leg >= legs.length - 2, `flew through its legs (${leg} of ${legs.length})`);
  assert.ok(Math.hypot(a.x - legs.at(-1)[0], a.y - legs.at(-1)[1]) < 0.6, 'landed at the end, not on a waypoint');
  assert.ok(isWater(w.terrain[idx(g, a)]), 'on the water');
  assert.equal(snap.k, 0, 'the saved bout was never changed in place (undo snapshots share it)');
  a.bout = { legs: [[1, 1], [2, 2]], k: 0 }; a.tx = 5; a.ty = 5; flyLeg(a);
  assert.equal(a.bout, null, 'a bird sent elsewhere has left its long flight');
});
check('A drifting soar keeps its circle inside the map and near where it began, and a long flight survives a save', () => {
  const g = setup(), wl = g.wildlife, w = g.world, a = spawn(g, 'hawk', 4.5, 4.5);
  a.hunger = 0; assert.equal(soar(wl, a, ANIMAL.hawk), true);
  const b = a.bird, ox = b.cx, oy = b.cy; b.t = 1e6; b.vx = -0.5; b.vy = -0.5;
  for (let k = 0; k < 4000; k++) { a.hunger = 0; birdUpdate(wl, a, ANIMAL.hawk, 0.05); }
  assert.ok(b.cx >= b.r + 1 - 1e-9 && b.cy >= b.r + 1 - 1e-9 && b.cx <= w.w - b.r - 1 && b.cy <= w.h - b.r - 1, 'inside the map');
  assert.ok(Math.hypot(b.cx - ox, b.cy - oy) < 13, 'within SOAR_RANGE of its start');
  const d = spawn(g, 'mallard', 20.5, 30.5);
  for (let y = 10; y < 50; y++) for (let x = 38; x < 52; x++) w.terrain[w.idx(x, y)] = T.POND;
  let ok = false; for (let k = 0; k < 200 && !ok; k++) ok = longFlight(wl, d, ANIMAL.mallard, onWater(w));
  assert.ok(ok);
  for (let k = 0; k < 20; k++) wl.update(0.05);
  const saved = JSON.parse(JSON.stringify(wl.serialize())); wl.load(saved);
  const e = wl.agents.find(o => o.id === d.id);
  assert.ok(e.bout && e.state === 'fly', 'still on its long flight after loading');
  for (let k = 0; k < 4000 && e.state === 'fly'; k++) wl.update(0.05);
  assert.ok(isWater(w.terrain[idx(g, e)]), 'and comes down on the water');
});
console.log(`${checks} bird behavior checks passed.`);
