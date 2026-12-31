// No missing tiles, duplicate triangles or stale bounds when the camera,
// projection or a single land height changes.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const T = await import('three');
const { groundView } = await import('../js/render3d/ground-view.js');
const w = 35, h = 27, g = new T.BufferGeometry(), pos = new Float32Array(w*h*18);
g.setAttribute('position', new T.BufferAttribute(pos, 3));
const view = groundView(g, w, h, -3, -4);
view.edited(0, 0, w-1, h-1);
function check(camera) {
  camera.updateMatrixWorld();
  view.select(null, null, camera);
  const version = g.index.version;
  view.select(null, null, camera);
  assert.equal(g.index.version, version);
  const seen = new Set();
  for (let i=0; i<g.drawRange.count; i+=6) {
    const k = g.index.array[i];
    assert.ok(k%6 === 0 && k < w*h*6 && !seen.has(k));
    seen.add(k);
    for (let j=1; j<6; j++) assert.equal(g.index.array[i+j], k+j);
  }
  const f = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (let i=0; i<w*h; i++) {
    const x = i%w-3, z = Math.floor(i/w)-4, y = pos[i*18+1];
    const box = new T.Box3(new T.Vector3(x, Math.min(y,0), z), new T.Vector3(x+1, Math.max(y,0), z+1));
    if (f.intersectsBox(box)) assert.ok(seen.has(i*6), 'missing tile '+i);
  }
  return seen.size;
}
const camera = new T.OrthographicCamera(-3,3,2,-2,.1,100);
camera.position.set(10,10,40); camera.lookAt(10,10,0);
assert.equal(check(camera),0);
pos[(8*w+15)*18+1] = 12;
view.edited(15,8,15,8);
assert.equal(check(camera),64);
pos.fill(0);
view.edited(15,8,15,8);
assert.equal(check(camera),0);
for (const c of [camera, new T.PerspectiveCamera(55,2,.1,100)]) {
  for (let i=0; i<40; i++) {
    c.position.set(14+20*Math.sin(i),1+i/3,10+20*Math.cos(i));
    c.lookAt(14,0,10);
    assert.ok(check(c)>0);
  }
}
console.log('PASS ground selection across edits and 80 camera positions');
