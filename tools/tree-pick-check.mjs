// node tools/tree-pick-check.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { Input } from '../js/input.js';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { Flora } = await import('../js/render3d/flora.js');
const { Renderer } = await import('../js/render3d/scene.js');
const { canopyFixture } = await import('./canopy-support-fixture.mjs');

const { game, a } = canopyFixture('pnw', 'squirrel', 0.12);
const w = game.world, young = w.idx(40, 32), mature = w.idx(41, 32);
w.treeG[mature] = 1;
const flora = new Flora(new THREE.Scene());
flora.setZoom(2); flora.rebuild(game, true);
const r = Object.assign(Object.create(Renderer.prototype), {
  flora, world: w, vw: 812, vh: 375, zoom: 2, az: 0,
  target: new THREE.Vector3(40, 1, 32), frame: { x: .5, y: .5 }, v3: new THREE.Vector3(),
  camera: new THREE.OrthographicCamera(-1, 1, 1, -1, -300, 300), fitShadow() {}, pickAgent: () => null
});
let picked;
const input = Object.assign(Object.create(Input.prototype), { game, r, ui: {
  state: {}, inspectTile(i) { picked = i; }, inspectAgent(agent) { picked = agent; }, followAnimal() {}
} });
for (const i of [young, mature]) {
  const site = flora.treeSites.get(i);
  assert.ok(site?.crown, 'the drawn fir has a selectable site even at 12% growth');
  // Project the centre of a real crown triangle high enough to miss the root tile.
  const geo = site.crown.geo, pos = geo.attributes.position;
  const [x,y,z,sx,sy,sz,turn,ex,ez] = site.transform;
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(ex,turn,ez)), new THREE.Vector3(sx,sy,sz));
  let point = new THREE.Vector3(0, -Infinity, 0);
  for (let k = 0; k < (geo.index?.count ?? pos.count); k += 3) {
    const p = new THREE.Vector3();
    for (let j = k; j < k + 3; j++) p.add(new THREE.Vector3().fromBufferAttribute(pos, geo.index?.getX(j) ?? j));
    p.multiplyScalar(1 / 3).applyMatrix4(matrix);
    if (p.y > point.y) point = p;
  }
  r.target.copy(point);
  for (const az of [0, Math.PI]) {
    r.az = az; r.updateCamera();
    input.mouse = r.project(point.x, point.y, point.z);
    const t = input.pick(input.mouse.x, input.mouse.y);
    assert.notEqual(w.idx(t.x, t.y), i, 'the brush still addresses the ground behind the tree');
    input.inspectAt(t);
    assert.equal(picked, i, 'inspecting the crown opens its actual root tile');
    assert.ok(!site.matrix, 'picking must not prepare branches for climbing');
    r.pickAgent = () => a;
    input.inspectAt(t); assert.equal(picked, a, 'animal has priority');
    r.pickAgent = () => null;
    const id = w.tree[i]; w.tree[i] = 0;
    input.inspectAt(t); assert.equal(picked, w.idx(t.x, t.y), 'no plant record means ground inspection');
    w.tree[i] = id;
  }
}
console.log('PASS young and mature tree crowns, both camera directions, ground, animal priority and stale sites');
