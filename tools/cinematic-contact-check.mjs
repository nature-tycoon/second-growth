// A real plant pool, a folded bank and a moving grazer. No WebGL or world tick.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { BORDER, LEVEL } from '../js/config.js';
import { World } from '../js/world.js';
import { mapCatalog } from '../js/biome.js';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { Cinematic } = await import('../js/render3d/cinematic.js');
const { Flora } = await import('../js/render3d/flora.js');
const { Actors } = await import('../js/render3d/actors.js');
const { surfaceHeight } = await import('../js/render3d/riverbanks.js');

const w = new World(40, 40, mapCatalog('pnw')), scene = new THREE.Scene();
const flora = new Flora(scene, { incremental: false }), actors = new Actors(scene, flora);
const terrain = {
  vhDrawn: w.vh, hv: 1, TW: w.VW - 1, waterNear: new Uint8Array((w.VW - 1) * (w.VH - 1)),
  shoreVertices: new Float32Array(w.vh.length * 2), banks: { stonesAt() {} },
};
const r = {
  scene, world: w, terrain, flora, actors, target: new THREE.Vector3(10.5, 0, 10.5),
  gl: { debug: {} }, sun: new THREE.DirectionalLight(), tod: { el: 45 }, zoom: 2,
};
const c = new Cinematic(r), draw = () => c.prepare({ catalog: w.catalog }, {}, 0);
r.sun.castShadow = true;
c.configure({}, true);
w.setVert(11, 10, 1);
const ground = (x, z) => w.heightAt(x, z) * LEVEL;
flora.contactShadow(ground, 10.5, 10.5, .45);
flora.contactShadow(ground, 9.5, 10.5, .45);
flora.contactShadow(ground, 22, 22, .45);
const plants = flora.pools.get('contact');
plants.end();
const source = [...plants.subs.values()][0].m[0].slice();
draw();
const pack = c.contacts;
assert.equal(pack.count, 2, 'the adjacent chunk counts, a distant plant does not');
assert.equal(pack.mesh.castShadow, false);
assert.ok(pack.mesh.material.customProgramCacheKey().includes('mistFade'));
assert.equal(pack.mesh.material.depthWrite, false);
assert.ok(pack.last[2] < .45 && pack.last[3] < .45, 'tighter, softer than the original plant disc');
for (let k = 0; k < pack.disc.count; k++) {
  const x = pack.pos.getX(k), z = pack.pos.getZ(k);
  const h = surfaceHeight((vx, vz) => w.vert(vx, vz) * LEVEL, x, z);
  assert.ok(Math.abs(pack.pos.getY(k) - h - .001) < 1e-5, 'each vertex follows the visible bank');
}
const version = pack.pos.version;
draw();
assert.equal(pack.pos.version, version, 'held shot reuses the batch');
assert.deepEqual([...plants.subs.values()][0].m[0], source);
r.sun.castShadow = false;
draw();
assert.equal(pack.count, 0, 'no duplicate when the plant fallback is visible');
r.sun.castShadow = true;
draw();

// A change of the water alone must invalidate cached dry contacts.
terrain.waterNear[(10 + BORDER) * terrain.TW + 10 + BORDER] = 1;
for (let x = 10; x <= 11; x++) for (let z = 10; z <= 11; z++) terrain.shoreVertices.set([.35, 1], w.vi(x, z) * 2);
terrain.waterAt = () => .35;
draw();
assert.equal(pack.count, 1);
w.flood[w.idx(9, 10)] = 1;
draw();
assert.equal(pack.count, 0, 'no contacts in flooded ground');
w.flood.fill(0); terrain.waterNear.fill(0); w.vh.fill(0); terrain.hv++;
plants.begin();
flora.contactShadow(ground, 9.94, 10.5, .45);
plants.end(); draw();
let bankVertex = 0;
while (bankVertex < pack.disc.count && (pack.pos.getX(bankVertex) <= 10 || !pack.col.getW(bankVertex))) bankVertex++;
assert.ok(pack.pos.getX(bankVertex) > 10 && pack.col.getW(bankVertex) > 0);
terrain.waterNear[(10 + BORDER) * terrain.TW + 10 + BORDER] = 1;
terrain.waterAt = () => .35;
draw();
assert.equal(pack.count, 1);
assert.equal(pack.col.getW(bankVertex), 0, 'a rising bank sheet hides the wet rim even with the centre still dry');
terrain.waterNear.fill(0);
plants.begin(); plants.end();
terrain.banks.stonesAt = (x, z) => x === 10 && z === 10
  ? [{ x:10.4, z:10.5, size:.08, wet:false }, { x:10.6, z:10.5, size:.08, wet:true }] : null;
draw();
assert.equal(pack.count, 1, 'removed plants gone, one dry stone');
terrain.banks.stonesAt = () => null;

const fauna = actors.fauna, def = w.catalog.animal.elk, body = fauna.pool(def);
function stand(phase, gait, slot = 0, height = 0, pixels = 300, graze = 0) {
  fauna.begin(pixels);
  fauna.add(def, 10.5, height, 10.5, 0, .6 / body.motion.len, phase, gait, slot, graze);
  fauna.end(); draw();
}
stand(0, 0);
assert.equal(pack.count, 4);
const still = pack.last.slice(0, 16);
body.closeUp(); stand(0, 0);
assert.deepEqual(pack.last.slice(0, 16), still, 'no jump when the close model arrives');
stand(.3, .55);
assert.equal(pack.count, 4);
for (let k = 0; k < 4; k++) {
  const dx = pack.last[k * 4] - still[k * 4];
  assert.ok(k === 0 || k === 3 ? dx > .01 : dx < -.01, 'contacts ride the alternating leg swing');
}
stand(0, 0, 0, 0, 300, 4);
assert.equal(pack.count, 4);
assert.ok(Math.abs(pack.last[1] - 10.5) > Math.abs(still[1] - 10.5), 'the grazing forefoot splays');
assert.equal(pack.last[9], still[9], 'the grazing hind foot stays planted');
stand(0, 0, -1); assert.equal(pack.count, 0, 'leap');
stand(0, 0, 0, .2); assert.equal(pack.count, 0, 'clear of the ground');
stand(0, 0, 0, -.03); assert.equal(pack.count, 4, 'embedded feet are planted');
stand(0, 0, 0, 0, 90); assert.equal(pack.count, 0, 'distant model');
for (const neighbors of [12, 11, 12]) {
  fauna.begin(207);
  for (let i = 0; i < neighbors; i++) fauna.add(def, 12 + i % 4, 0, 9 + Math.floor(i / 4), 0, .6 / body.motion.len, 0, 0, 0, 0);
  fauna.add(def, 10.5, 0, 10.5, 0, .6 / body.motion.len, 0, 0, 0, 0, 0, 0, null, true);
  fauna.end(); draw();
  assert.equal(pack.count, 48);
  assert.deepEqual(pack.last.slice(0, 16), still, 'the tracked elk retains four contacts in a crowd');
}
for (let i = 0; i < 450; i++) flora.contactShadow(ground, 10.5, 10.5, .4);
plants.end();
stand(0, 0);
assert.ok(pack.count < 450 && pack.count * pack.step <= pack.mesh.geometry.index.count);
assert.deepEqual(pack.last.slice((pack.count - 4) * 4, pack.count * 4), still, 'reserve space for feet even in dense woods');
r.zoom = .5; draw();
assert.equal(pack.mesh.visible, false);
c.configure({}, false);
assert.ok(!pack.mesh.parent && !c.contacts);
r.zoom = 2; draw();
assert.ok(!c.contacts, 'no work at reduced detail');
c.configure({}, true);
c.prepare({ catalog: mapCatalog('reef') }, {}, 0);
assert.ok(!c.contacts, 'no terrestrial treatment on a reef');
draw();
assert.notEqual(c.contacts, pack);
const newer = c.contacts;
c.dispose();
assert.ok(!newer.mesh.parent);
console.log('PASS Cinematic contacts follow real ground, water, planted feet, distance, switching and reset');
