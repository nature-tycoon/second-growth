// node tools/woodpecker-trunk-check.mjs
// Woodpeckers work tree trunks (decision 0030): Cole asked to see the pileated woodpecker peck
// trees on the Atlanta and PNW maps. They cling upright to the bark of a big tree, low on it and
// under its crown (heights read through treeLevel, decision 0024), facing it, head hammering,
// and the drum recording comes from one that is on a trunk.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { Flora } = await import('../js/render3d/flora.js');
const { Actors } = await import('../js/render3d/actors.js');
import { Game } from '../js/game.js';
import { T, LEVEL } from '../js/config.js';
import { birdProfile, birdChoose } from '../js/sim/bird-behavior.js';
import { treeTrunk } from '../js/sim/ground-obstacles.js';
import { mulberry32 } from '../js/rng.js';
import { forceSimRandom, forcedSimRandom } from '../js/sim/sim-random.js';
let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log(`PASS ${name}`); };
Math.random = mulberry32(1987);
function grove(map, treeKey) {
  const g = new Game(); g.newGame(1987, 'free', 'standard', map); g.speed = 0;
  const w = g.world, wl = g.wildlife;
  for (const prop of ['ground', 'shrub', 'tree', 'feature']) w[prop].fill(0);
  for (const prop of ['ground', 'shrub', 'tree']) g.border[prop].fill(0);
  w.vh.fill(0); w.struct.fill(-1); w.terrain.fill(T.SOIL); w.fire.fill(0);
  wl.agents = []; wl.flyovers = []; wl.passageWait = 1e6; g.visitors.agents = []; g.residents = []; wl.recount();
  const tree = g.catalog.plants.find(p => p?.key === treeKey);
  for (let y = 28; y < 36; y += 2) for (let x = 36; x < 46; x += 2) w.setPlant(w.idx(x, y), tree, 1);
  wl.suit.forEach(s => s.fill(1));
  return g;
}
for (const [map, tree] of [['pnw', 'fir'], ['atlanta', 'whiteoak']]) {
  check(`${map}: a pileated woodpecker spends much of its time working trunks in a stand of big trees`, () => {
    // (three seeded runs together: one run's share swings 0 to 90% with the random draws, as a bird
    // that happens to fly out of the small grove wanders a while; over 20 seeds it averages about 60%)
    let on = 0, hole = 0, n = 0, rose = false;
    const before = forcedSimRandom();
    for (const seed of [11, 12, 13]) {
      forceSimRandom(mulberry32(seed));
      try {
        const g = grove(map, tree), wl = g.wildlife, W = g.catalog.animal.woodpecker;
        assert.equal(birdProfile(W, g.catalog).trunk, true);
        const a = wl.spawn(W, 40, 30, { silent: true }); Object.assign(a, { x: 40.5, y: 30.5, wait: 0 });
        let last = null;
        for (let k = 0; k < 1600; k++) {
          wl.update(0.05);
          if (a.bird?.kind === 'nest' && a.bird.cling && !a.bird.inside) hole++; // (on 1 March, its nest month, digging its nest hole is trunk work too: sim/bird-nests.js)
          else if (a.bird?.kind === 'trunk') { on++; if (last === a.bird && a.bird.h > (a.bird.h0 ??= a.bird.h) + 0.01) rose = true; last = a.bird; }
          n++;
        }
      } finally { forceSimRandom(before); }
    }
    assert.ok((on + hole) / n > 0.25, `on a trunk ${Math.round(100 * (on + hole) / n)}% of the time (${Math.round(100 * hole / n)}% at its nest hole)`);
    assert.ok(on / n > 0.05, `foraging on a trunk only ${Math.round(100 * on / n)}% of the time (the rest at its nest hole)`);
    assert.ok(rose, 'it hitches up the trunk as it works');
  });
  check(`${map}: drawn upright on the bark, under the crown, facing the trunk`, () => {
    const g = grove(map, tree), wl = g.wildlife, w = g.world, W = g.catalog.animal.woodpecker;
    g.day = 25; // (drawn in late April: on 1 March the white oaks are still bare, 0051)
    const scene = new THREE.Scene(), flora = new Flora(scene); flora.rebuild(g, true);
    const actors = new Actors(scene, flora), right = new THREE.Vector3(1, 0, 0);
    const i = w.idx(40, 30), t = treeTrunk(w, 40, 30), site = flora.treeSites.get(i);
    const a = wl.spawn(W, 40, 30, { silent: true });
    for (const [h, side] of [[0.1, 0], [0.3, 2], [0.42, 4]]) {
      Object.assign(a, { x: 40.5, y: 30.5, state: 'bird', flying: false, alt: 0, wait: 99, bird: { kind: 'trunk', t: 99, h, side }, heading: Math.atan2(-Math.sin(side), -Math.cos(side)) });
      for (let f = 0; f < 90; f++) actors.update(g, right, f / 30 + h);
      const st = actors.pose.get(a.id), pool = actors.fauna.pool(W), grip = actors.fauna.motion(W).birdSkin?.rig.cling;
      // (a sculpted climber hangs off its own feet, so its model's origin lies inside the trunk: measure its body, then its feet and tail on the drawn bark)
      const at = grip ? st.center : st, d = Math.hypot(at.x - t[0], at.z - t[1]);
      const ground = w.heightAt(t[0], t[1]) * LEVEL;
      site.crown.geo.computeBoundingBox();
      const crownLow = site.transform[1] + site.crown.geo.boundingBox.min.y * site.transform[4];
      assert.ok(d > t[2] * 0.5 && d < t[2] + 0.12, `${map} h ${h}: against the bark (${d.toFixed(3)} from the middle, trunk ${t[2].toFixed(3)})`);
      assert.ok(st.y > ground + 0.1 && st.y < crownLow, `${map} h ${h}: on the trunk under the crown (${(st.y - ground).toFixed(2)} up, crown from ${(crownLow - ground).toFixed(2)})`);
      assert.ok(st.pitch > 1, 'upright');
      const facing = [Math.cos(st.yaw), -Math.sin(st.yaw)], toTrunk = [(t[0] - at.x) / d, (t[1] - at.z) / d];
      assert.ok(facing[0] * toTrunk[0] + facing[1] * toTrunk[1] > 0.9, 'facing the trunk');
      if (map === 'pnw') assert.ok(grip, 'the PNW bird has a clinging pose of its own');
      if (!grip) continue;
      const drawn = [pool, pool.far, pool.close].filter(q => q?.count); assert.equal(drawn.length, 1, 'drawn once');
      const hold = -drawn[0].anim.getY(0) % 2, m = new THREE.Matrix4(), sink = new THREE.Raycaster(); drawn[0].mesh.getMatrixAt(0, m);
      assert.ok(hold > 0.99 && drawn[0].anim.getZ(0) < 0.05, `${map} h ${h}: settled in its cling (${hold.toFixed(3)})`);
      const bark = new THREE.Mesh(site.geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), [tx, ty, tz, sx, sy, sz, turn, lx = 0, lz = 0] = site.transform;
      bark.position.set(tx, ty, tz); bark.rotation.set(lx, turn, lz); bark.scale.set(sx, sy, sz); bark.updateMatrixWorld();
      const into = [Math.cos(grip.pitch), -Math.sin(grip.pitch)], up = [Math.sin(grip.pitch), Math.cos(grip.pitch)], inward = new THREE.Vector3(facing[0], 0, facing[1]);
      for (const [part, along] of [['feet', grip.foot[0]], ['tail', -grip.brace]]) {
        const p = new THREE.Vector3(into[0] * grip.bark + up[0] * along, into[1] * grip.bark + up[1] * along, 0).applyMatrix4(m);
        sink.set(p.clone().addScaledVector(inward, -0.3), inward); const hit = sink.intersectObject(bark)[0];
        assert.ok(hit && Math.abs(hit.distance - 0.3) < 0.02, `${map} h ${h}: ${part} on the bark (${hit ? (hit.distance - 0.3).toFixed(3) : 'no bark there'})`);
        assert.ok(p.y > ground, `${map} h ${h}: ${part} above the ground (${(p.y - ground).toFixed(3)})`);
      }
    }
    const peck = new Set(); for (let f = 0; f < 60; f++) { actors.update(g, right, 10 + f / 60); peck.add(Math.round(actors.pose.get(a.id).graze * 10)); }
    assert.ok(peck.size > 1, 'the head moves as it pecks');
  });
}
check('pnw: a sculpted climber stays below a fork, and comes down to its hold with its wings out', () => {
  const g = grove('pnw', 'maple'), wl = g.wildlife, w = g.world, W = g.catalog.animal.woodpecker; g.day = 25;
  const flora = new Flora(new THREE.Scene()); flora.rebuild(g, true); const actors = new Actors(new THREE.Scene(), flora), right = new THREE.Vector3(1, 0, 0);
  const i = w.idx(40, 30), a = wl.spawn(W, 40, 30, { silent: true }), grip = actors.fauna.motion(W).birdSkin.rig.cling;
  for (const side of [0, 1, 2, 3, 4, 5]) {
    Object.assign(a, { x: 40.5, y: 30.5, state: 'bird', flying: false, alt: 0, wait: 99, bird: { kind: 'trunk', t: 99, h: 0.42, side } });
    for (let f = 0; f < 90; f++) actors.update(g, right, side * 10 + f / 30);
    const st = actors.pose.get(a.id), t = treeTrunk(w, 40, 30);
    assert.ok(st.bark.site === flora.treeSites.get(i) && st.bark.r > 0 && st.bark.r < t[2] * 1.3, `side ${side}: holds the trunk itself, not the air beside a limb (${st.bark.r.toFixed(3)} from the middle, trunk ${t[2].toFixed(3)})`);
    assert.ok(st.bark.lean > -0.06, `side ${side}: the bark it holds does not lean out over it (${st.bark.lean.toFixed(3)})`);
    assert.ok(st.bark.hold <= st.bark.y && Math.abs(st.bark.shown - st.bark.hold) < 0.01, `side ${side}: settled at its hold`);
  }
  // resting in the tree, it stays holding the trunk, its bill still
  a.bird = { kind: 'perch', t: 99 }; for (let f = 0; f < 90; f++) actors.update(g, right, 70 + f / 30);
  const rest = actors.pose.get(a.id);
  assert.ok(rest.cling > 0.97 && rest.pitch > 1 && rest.graze < 0.05, `at rest it clings quietly (hold ${rest.cling.toFixed(2)}, pitch ${rest.pitch.toFixed(2)}, bill ${rest.graze.toFixed(2)})`);
  // left to itself, it never hangs in its cling (wings shut, feet out) well above the place it is coming to, and it does settle
  const before = forcedSimRandom(); let high = 0, settled = 0, sinking = 0, longest = 0;
  forceSimRandom(mulberry32(5));
  try {
    const free = wl.spawn(W, 38, 30, { silent: true }); wl.agents = [free]; // (a fresh bird: the staged one is already holding on)
    for (let f = 0; f < 60 * 60; f++) {
      wl.update(1 / 60); actors.update(g, right, 100 + f / 60);
      const st = actors.pose.get(free.id); if (!st || free.bird?.kind !== 'trunk') continue;
      if (st.birdY - st.restY > 0.12 && st.cling > 0.6) high++;
      if (st.cling > 0.97) settled++;
      sinking = st.sinking ? sinking + 1 : 0; longest = Math.max(longest, sinking);
    }
  } finally { forceSimRandom(before); }
  assert.ok(settled > 300, `it settles on trunks (${settled} frames)`);
  assert.equal(high, 0, 'never clinging in the air above its hold');
  assert.ok(longest < 60 * 4, `it comes down in good time (${(longest / 60).toFixed(1)} s)`);
});
console.log(`${checks} woodpecker trunk checks passed.`);
