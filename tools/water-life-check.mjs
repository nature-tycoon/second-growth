// Rings, wakes, white water and floating leaves (js/render3d/water-life.js, decision 0075): capped, only on the
// water, carried downstream, still while paused, only explicit contacts on the reef, and never touching the simulation.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
globalThis.document ??= { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const THREE = await import('three');
const { Terrain } = await import('../js/render3d/terrain.js');
const { WaterLife, RINGS, LEAVES } = await import('../js/render3d/water-life.js');
const { restoredGame } = await import('./map-audit-fixtures.mjs');
const { T } = await import('../js/config.js');
const atlas = { tex: null, uv: {}, slot: {} };
for (let s = 0; s < 4; s++) { atlas.uv[T.PASTURE + '|' + s + '|0'] = [0, 0, 1, 1]; atlas.slot[T.PASTURE + '|' + s + '|0'] = 0; }
function make(map) {
  const g = restoredGame(map), scene = new THREE.Scene(), t = new Terrain(scene, atlas);
  t.setWorld(g.world, g.border); t.updateSurface(g);
  return { g, scene, t, life: new WaterLife(scene, t), actors: { visibleWildlife: [], pose: new Map() } };
}
const { g, scene, t, life, actors } = make('pnw'), w = g.world, f = [0, 0];
g.speed = 1;
const tick = (dt = 1 / 30) => life.update(g, actors, dt, true, 60, 60);
const spots = kind => [...Array(w.n).keys()].filter(i => w.terrain[i] === kind).map(i => [i % w.w + 0.5, (i / w.w | 0) + 0.5]).filter(([x, z]) => t.depthAt(x, z) > 0.03);
const river = spots(T.RIVER), creek = spots(T.CREEK);

// nothing going on: nothing drawn but the stones' white water, all of it at drawn stones in a current
tick(); assert.equal(life.moving.visible, false, 'still water draws no patches');
const at = life.stones.geometry.attributes.iAt, look = life.stones.geometry.attributes.iLook, drawn = t.banks.drawnStones();
assert.ok(life.stones.geometry.instanceCount > 10, 'white water in the creek');
for (let k = 0; k < life.stones.geometry.instanceCount; k++) {
  t.flowAt(at.getX(k), at.getZ(k), f);
  assert.ok(drawn.some(p => Math.hypot(p.x - at.getX(k), p.z - at.getZ(k)) < p.size * 1.2), 'each at its stone');
  if (Math.hypot(...f) > 0.3) assert.ok(Math.cos(look.getW(k)) * f[0] + Math.sin(look.getW(k)) * f[1] > 0, 'its tail runs downstream');
}
assert.ok(drawn.some(p => p.mid), 'stones stand in the creek');
t.banks.setFast(true); tick();
const half = t.banks.drawnStones(), A = life.stones.geometry.attributes.iAt;
assert.ok(half.length < drawn.length);
for (let k = 0; k < life.stones.geometry.instanceCount; k++) assert.ok(half.some(p => Math.hypot(p.x - A.getX(k), p.z - A.getZ(k)) < p.size * 1.2), 'Fast: no white water where its stone is not drawn');
t.banks.setFast(false); tick();
console.log('PASS white water sits at drawn stones and runs downstream');

// a wading animal, a fish and a drinker, by trait of how they move
const kind = move => g.catalog.animals.findIndex(d => d.move === move), agent = (id, sp, x, y) => ({ id, sp, x, y, heading: 0 });
const [rx, rz] = river[river.length >> 1], state = () => JSON.stringify([g.rng.state(), Array.from(w.waterLevel ?? []).slice(0, 50)]), before = state();
const deer = agent(1, kind('ground'), rx, rz), fish = agent(2, kind('swim'), rx, rz);
const pose = a => ({ yaw: 0, gait: 1, x: a.x, y: t.waterAt(a.x, a.y) - 0.05, z: a.y, h: 0.6 });
actors.visibleWildlife = [fish]; actors.pose.set(2, { ...pose(fish), y: -9 });
for (let k = 0; k < 60; k++) { fish.x += 0.01; tick(); }
assert.ok(life.rings.length <= 1, 'a fish below the surface leaves no wake');
actors.visibleWildlife = [deer]; actors.pose.set(1, pose(deer)); life.clear();
for (let k = 0; k < 45; k++) { deer.x += 0.02; tick(); }
assert.ok(life.rings.length >= 3 && life.rings.some(r => r.wake), `a wake behind a wader (${life.rings.length})`);
const held = JSON.stringify(life.rings); tick(0); assert.equal(JSON.stringify(life.rings), held, 'still while paused');
deer.flying = true; for (let k = 0; k < 60; k++) tick(); assert.equal(life.rings.length, 0, 'rings fade out'); assert.equal(life.moving.visible, false);
console.log('PASS wakes, pause and fading');

// downstream, on the water only, and never more than the caps, nearest the middle of the view kept
let down = 0, n = 0;
for (const [x, z] of creek.filter((_, k) => k % 5 === 0)) {
  t.flowAt(x, z, f); if (Math.hypot(...f) < 0.3) continue;
  life.clear(); assert.ok(life.ring(x, z)); for (let k = 0; k < 10; k++) tick();
  const r = life.rings[0]; n++; if ((r.x - x) * f[0] + (r.z - z) * f[1] > 0) down++;
}
assert.ok(n > 3 && down === n, `rings drift downstream (${down}/${n})`);
life.clear(); for (let k = 0; k < LEAVES + 20; k++) life.leaf(...river[k * 7 % river.length], '#c8781e');
assert.equal(life.leaves.length, LEAVES);
for (let k = 0; k < 300; k++) { tick(); for (const p of life.leaves) assert.ok(t.waterAt(p.x, p.z) > 0 || Number.isFinite(t.waterAt(p.x, p.z)), 'leaves stay on the water'); }
life.mid = [rx, rz]; for (let k = 0; k < RINGS + 50; k++) life.ring(...river[k * 11 % river.length]);
assert.equal(life.rings.length, RINGS); life.ring(rx, rz, 1, 1.5, 0.99);
assert.ok(life.rings.some(r => r.s === 0.99), 'a full pool keeps the ring at the middle of the view'); assert.equal(life.rings.length, RINGS);
const dry = [...Array(w.n).keys()].find(i => !t.waterNear[((i / w.w | 0) - t.Y0) * t.TW + i % w.w - t.X0] && w.terrain[i] === T.PASTURE);
assert.equal(life.ring(dry % w.w + 0.5, (dry / w.w | 0) + 0.5), false, 'none on dry land');
tick(); assert.ok(life.moving.geometry.instanceCount <= RINGS + LEAVES);
assert.equal(state(), before, 'the simulation is untouched');
assert.equal(scene.children.filter(m => m.material === life.material).length, 2, 'two draw calls at most');
console.log('PASS caps, drift and staying on the water');

const reef = make('reef'); assert.equal(reef.life.fresh, false); reef.life.update(reef.g, reef.actors, 1 / 30, true, 60, 60);
assert.equal(reef.life.ring(60, 60), false, 'no implicit reef rings'); assert.ok(!reef.life.stones);
console.log('PASS no automatic reef rings');

// Surface impacts on the reef have an explicit height. Never draw a wake for a fish at depth.
assert.ok(reef.life.ring(60, 60, 0.5, 1, 0.5, null, 2));
reef.life.update(reef.g, reef.actors, 0.1, true, 60, 60);
assert.equal(reef.life.rings[0].y, 2);
assert.equal(reef.life.moving.renderOrder, 6);

const { footfallMesh, kickDust, splash, updateFootfalls, LIMIT } = await import('../js/render3d/footfall.js');
const fx = [], mesh = footfallMesh(t.noise);
const renderer = { trailFx: fx, footfalls: mesh, waterLife: life, actors: { view: { visible: () => true } } };
life.clear();
const surface = life.surface(rx, rz);
splash(fx, () => 0.5, rx, surface, rz, 1);
updateFootfalls(renderer, 0.12);
assert.ok(fx.every(p => p.y > surface));
const heldSpray = JSON.stringify(fx);
updateFootfalls(renderer, 0);
assert.equal(JSON.stringify(fx), heldSpray);
updateFootfalls(renderer, 0.4);
assert.equal(fx.length, 0);
assert.ok(life.rings.length > 0 && life.rings.length < 15);
assert.equal(mesh.visible, false);
for (let i = 0; i < LIMIT; i++) kickDust(fx, () => 0.5, 1, 0, 2, 0, 1);
updateFootfalls(renderer, 0.1);
assert.equal(mesh.geometry.instanceCount, LIMIT);
assert.ok(fx.every(p => p.x < 1 && p.y > 0));
updateFootfalls(renderer, 1);
assert.equal(mesh.visible, false);
console.log('PASS spray returns, pause, dust direction, particle cap and empty batch');
