// Primates cross open ground between sparse trees (decision 0041, idea batch flight-acorns s2).
// Simulation: among lone trees a troop no longer sits in its start tree for good, and in
// continuous canopy it never comes down (tools/primate-gap-probe.mjs). Drawing: a walker monkey on
// the ground lets go of the wood (never held up there walking on the spot), climbs down and up at
// its climbing pace (no drop), steps in time with the ground it covers (no foot slide), turns
// without snapping, and stays with its simulated self. The motion sweep counts a crossing primate
// as a ground walker (ground-obstacles.js groundWalker: a.gapTo), so its trunk and struct counts cover it.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { run } from './primate-gap-probe.mjs';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { mulberry32 } = await import('../js/rng.js');
const { canopyFixture } = await import('./canopy-support-fixture.mjs');
const { Flora } = await import('../js/render3d/flora.js');
const { Actors } = await import('../js/render3d/actors.js');
const { ANIMAL } = await import('../js/data/animals.js');
const { PLANT } = await import('../js/data/plants.js');

// --- the simulation: 40 days, two seeds
for (const sp of ['howler', 'capuchin', 'langur', 'orangutan']) for (const seed of [1, 2]) {
  const sparse = run(sp, 'sparse', 40, seed), dense = run(sp, 'dense', 40, seed);
  assert.ok(sparse.trees >= 2 && sparse.homeShare < 0.7, `${sp} seed ${seed}: among lone trees the troop must move on from its start tree (median ${sparse.trees} trees, ${(sparse.homeShare * 100).toFixed(0)}% in the first)`);
  if (sp !== 'orangutan') assert.equal(dense.downs, 0, `${sp} seed ${seed}: in continuous canopy a monkey never comes down`);
  console.log(`PASS ${sp} seed ${seed}: lone trees ${sparse.trees} trees, ${(sparse.homeShare * 100).toFixed(0)}% in the first, ${sparse.downs} crossings; continuous canopy ${dense.downs} crossings`);
}
{ // (siamangs keep to the crowns: crossesGround false)
  const s = run('siamang', 'sparse', 20, 1);
  assert.equal(s.downs, 0, 'siamangs never cross the ground');
}

// --- the drawing: monkeys among lone trees through game.update and Actors.update, at normal speed
// and at 3x (where the drawn body may trail more: 0041)
function drawn(sp, map, tree, speed, seconds) {
  Math.random = mulberry32(7);
  const { game } = canopyFixture(map, sp), w = game.world;
  game.wildRng?.setState?.(12345);
  game.wildlife.agents = []; w.tree.fill(0);
  for (let x = 0; x < 24; x += 3) for (let z = 20; z < 45; z += 3) w.setPlant(w.idx(x, z), PLANT[tree], .9);
  game.refreshEnvironment(); game.wildlife.computeSuitability();
  const troop = [0, 1, 2, 3].map(n => { const a = game.wildlife.spawn(ANIMAL[sp], 0, 32, { silent: true, age: 1200 }); a.x = .3 + n * .12; a.y = 32.4; return a; });
  const scene = new THREE.Scene(), flora = new Flora(scene); flora.rebuild(game, true);
  const camera = new THREE.PerspectiveCamera(50, 1.6, .1, 500); camera.position.set(12, 14, 50); camera.lookAt(12, 0, 32); camera.updateMatrixWorld();
  const actors = new Actors(scene, flora), right = new THREE.Vector3(1, 0, 0);
  let time = 1; actors.update(game, right, time, camera, 600); game.speed = speed;
  const prev = new Map(), out = { ground: 0, held: 0, yaw: 0, lag: 0, phase: 0, dist: 0, drop: 0 };
  for (let f = 0; f < seconds * 30; f++) {
    game.update(1 / 30); time += 1 / 30; actors.update(game, right, time, camera, 600);
    for (const a of troop) {
      const st = actors.pose.get(a.id), q = prev.get(a.id);
      if (!st) continue;
      const p = { x: st.x, y: st.y, z: st.z, yaw: st.yaw + (st.branchYaw || 0), bp: st.branchPhase || 0, ground: a.move === 'ground', branch: !!st.branch, sx: a.x, sy: a.y };
      prev.set(a.id, p);
      if (!q || !(p.ground || q.ground)) continue;
      let dy = p.yaw - q.yaw; dy = Math.abs(Math.atan2(Math.sin(dy), Math.cos(dy)));
      out.yaw = Math.max(out.yaw, dy);
      out.drop = Math.max(out.drop, Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z));
      if (!p.ground || !q.ground) continue;
      out.ground++;
      if (p.branch) out.held++;
      out.lag = Math.max(out.lag, Math.hypot(p.x - p.sx, p.z - p.sy));
      if (!p.branch && !q.branch && p.y < 0.05) { out.phase += Math.abs(p.bp - q.bp); out.dist += Math.hypot(p.x - q.x, p.z - q.z); }
    }
  }
  const stride = out.dist / Math.max(1e-9, out.phase / (Math.PI * 2)); // tiles per leg cycle
  const name = `${sp} at speed ${speed}`, lagMax = speed > 1 ? 2.5 : 1;
  assert.ok(out.ground > 100, `${name}: the troop must cross the ground in the test (${out.ground} frames)`);
  assert.equal(out.held, 0, `${name}: a monkey on the ground is not drawn holding on up in the tree`);
  assert.ok(out.yaw < 0.55, `${name}: turns at most about 30° a frame (it snapped up to 69° before) at the trunks and on the ground (${(out.yaw * 57.3).toFixed(0)}°)`);
  assert.ok(out.drop < 0.12, `${name}: climbs down and up at a climbing pace, not a drop (${out.drop.toFixed(2)} tiles in a frame)`);
  assert.ok(out.lag < lagMax, `${name}: the drawn body stays with the simulation on the ground (${out.lag.toFixed(2)} tiles)`);
  // (the walk carries a walker about 0.27 × 1.8 body lengths a leg cycle: actors-climb.js; in
  // fast-forward its legs keep real time as on the wood, 0041, so this holds at normal speed only)
  if (speed === 1) assert.ok(stride > 0.08 && stride < 0.2, `${name}: steps in time with the ground it covers (${stride.toFixed(3)} tiles a leg cycle)`);
  console.log(`PASS drawing, ${name}: ${out.ground} ground frames, never held on the wood, turn ≤ ${(out.yaw * 57.3).toFixed(0)}°/frame, step ≤ ${out.drop.toFixed(2)} tiles/frame, lag ≤ ${out.lag.toFixed(2)}, ${stride.toFixed(3)} tiles a leg cycle`);
}
drawn('howler', 'amazon', 'fig', 1, 200);
drawn('capuchin', 'chinandega', 'guanacaste', 1, 200);
drawn('howler', 'amazon', 'fig', 2, 100);
process.exit(0);
